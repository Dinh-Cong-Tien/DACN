/**
 * Chọn câu cho phiên luyện theo Part (PART_SESSION) — thay cho chọn ngẫu nhiên.
 *  1. Năng lực θ của học viên ở Part đó: EAP (Rasch, cùng thang với questions.irt_b) trên các câu đã làm gần đây,
 *     prior = trình độ hiện có (đề full gần nhất / mục tiêu) → học viên mới vẫn có độ khó hợp lý ngay phiên đầu.
 *  2. Độ khó mục tiêu b* = θ − 0,85 → xác suất làm đúng ≈ 70% ("vùng khó vừa đủ": đủ thử thách mà không nản).
 *  3. Cơ cấu phiên: ~20% câu SAI ĐẾN HẠN ÔN (Sổ tay lỗi sai, cách lần sai/đúng gần nhất ≥ 20 giờ) + còn lại là câu CHƯA LÀM
 *     có độ khó gần b* (ưu tiên câu có lời giải); hết câu mới mới quay lại câu đã làm lâu nhất (câu từng sai trước).
 *  4. Câu cùng đoạn văn / đoạn hội thoại lấy trọn nhóm, đúng thứ tự; thứ tự phiên: dễ → khó, câu ôn chen đều.
 * Hàm thuần (nhận dữ liệu đã nạp) — test được; phần đọc DB ở attempts.ts.
 */
import { eap } from './irt';

export interface PoolQuestion {
  id: string;
  passageId: string | null;
  order: number;
  b: number;
  hasExplanation: boolean;
}
export interface SeenQuestion {
  /** ms epoch lần làm gần nhất */
  last: number;
  /** kết quả lần làm gần nhất */
  correct: boolean;
  /** từng làm sai ít nhất 1 lần */
  everWrong: boolean;
}
export interface PickInput {
  pool: PoolQuestion[];
  count: number;
  seen: Map<string, SeenQuestion>;
  /** câu trong Sổ tay lỗi sai đã đến hạn ôn */
  due: Set<string>;
  theta: number;
  now?: number;
  rand?: () => number;
  /** tỉ lệ câu ôn trong phiên (mặc định 0,2) */
  reviewShare?: number;
}
export type PickReason = 'NEW' | 'REVIEW' | 'REPEAT';
export interface PickResult {
  ids: string[];
  reasons: Record<string, PickReason>;
  target: number;
  counts: { NEW: number; REVIEW: number; REPEAT: number };
}

/** P(đúng) mục tiêu 70% → b* = θ − logit(0,7) */
export const TARGET_P = 0.7;
const LOGIT_TARGET = Math.log(TARGET_P / (1 - TARGET_P)); // ≈ 0,847
export const targetDifficulty = (theta: number) => round2(theta - LOGIT_TARGET);
/** câu đã làm trong vòng 7 ngày không lặp lại (trừ câu sai đến hạn ôn) */
const REPEAT_GAP_MS = 7 * 86400_000;

interface Unit {
  key: string;
  qs: PoolQuestion[];
  b: number;
  explained: number;
  state: 'DUE' | 'NEW' | 'SEEN';
  last: number;
  everWrong: boolean;
}

function units(pool: PoolQuestion[], seen: Map<string, SeenQuestion>, due: Set<string>): Unit[] {
  const by = new Map<string, PoolQuestion[]>();
  for (const q of pool) {
    const k = q.passageId ?? q.id;
    const g = by.get(k);
    if (g) g.push(q);
    else by.set(k, [q]);
  }
  return [...by.entries()].map(([key, qs]) => {
    qs.sort((a, b) => a.order - b.order);
    const s = qs.map((q) => seen.get(q.id)).filter((x): x is SeenQuestion => !!x);
    return {
      key,
      qs,
      b: qs.reduce((a, q) => a + q.b, 0) / qs.length,
      explained: qs.filter((q) => q.hasExplanation).length / qs.length,
      state: qs.some((q) => due.has(q.id)) ? 'DUE' : s.length ? 'SEEN' : 'NEW',
      last: s.reduce((a, x) => Math.max(a, x.last), 0),
      everWrong: s.some((x) => x.everWrong),
    };
  });
}

/** Lấy nhóm theo thứ tự ưu tiên tới khi đủ `need` câu; bỏ qua nhóm quá lớn so với chỗ còn lại (trừ khi chưa lấy được gì) */
function take(list: Unit[], need: number, chosen: Set<string>): Unit[] {
  const out: Unit[] = [];
  let n = 0;
  for (const u of list) {
    if (n >= need) break;
    if (chosen.has(u.key)) continue;
    const room = need - n;
    if (u.qs.length > room + 2 && n > 0) continue;
    out.push(u);
    chosen.add(u.key);
    n += u.qs.length;
  }
  // Còn thiếu vì các nhóm còn lại đều lớn (vd VSTEP Reading: đoạn 10 câu sau 1 đoạn 3 câu) → thêm nhóm (trong 5 nhóm ưu tiên đầu)
  // đưa tổng số câu gần `need` nhất, miễn là gần hơn hiện tại
  while (n < need) {
    const cands = list.filter((u) => !chosen.has(u.key)).slice(0, 5);
    const best = cands.reduce<Unit | null>((b, u) => (!b || Math.abs(n + u.qs.length - need) < Math.abs(n + b.qs.length - need) ? u : b), null);
    if (!best || Math.abs(n + best.qs.length - need) >= need - n) break;
    out.push(best);
    chosen.add(best.key);
    n += best.qs.length;
  }
  return out;
}

export function pickForPart(i: PickInput): PickResult {
  const now = i.now ?? Date.now();
  const rand = i.rand ?? Math.random;
  const target = targetDifficulty(i.theta);
  const all = units(i.pool, i.seen, i.due);
  const chosen = new Set<string>();
  const reasons: Record<string, PickReason> = {};
  const mark = (us: Unit[], r: PickReason) => us.forEach((u) => u.qs.forEach((q) => (reasons[q.id] = r)));
  const size = (us: Unit[]) => us.reduce((a, u) => a + u.qs.length, 0);

  // 1) câu sai đến hạn ôn: sai lâu nhất trước
  const reviewNeed = Math.min(Math.round(i.count * (i.reviewShare ?? 0.2)), i.count);
  // nhóm đoạn văn đến hạn ôn chỉ lấy CÁC CÂU ĐẾN HẠN (đoạn VSTEP 10 câu có 2 câu sai → ôn 2 câu, không chiếm cả phiên)
  const dueUnits = all
    .filter((u) => u.state === 'DUE')
    .map((u) => ({ ...u, qs: u.qs.filter((q) => i.due.has(q.id)) }))
    .sort((a, b) => a.last - b.last);
  const review = take(dueUnits, reviewNeed, chosen);
  mark(review, 'REVIEW');

  // 2) câu chưa làm gần độ khó mục tiêu (nhiễu nhỏ để 2 phiên liên tiếp không y hệt; ưu tiên câu có lời giải)
  const score = (u: Unit) => Math.abs(u.b - target) + rand() * 0.6 - u.explained * 0.3;
  const fresh = take(
    all
      .filter((u) => u.state === 'NEW')
      .map((u) => [score(u), u] as const)
      .sort((a, b) => a[0] - b[0])
      .map(([, u]) => u),
    i.count - size(review),
    chosen,
  );
  mark(fresh, 'NEW');

  // 3) hết câu mới: câu đã làm, không trong 7 ngày gần nhất trước (từng sai trước, làm lâu nhất trước), rồi tới phần còn lại
  let repeat: Unit[] = [];
  if (size(review) + size(fresh) < i.count) {
    const old = all
      .filter((u) => u.state !== 'NEW' && !chosen.has(u.key))
      .sort((a, b) => Number(now - b.last >= REPEAT_GAP_MS) - Number(now - a.last >= REPEAT_GAP_MS) || Number(b.everWrong) - Number(a.everWrong) || a.last - b.last);
    repeat = take(old, i.count - size(review) - size(fresh), chosen);
    mark(repeat, 'REPEAT');
  }

  // thứ tự: dễ → khó; câu ôn chen đều vào giữa
  const main = [...fresh, ...repeat].sort((a, b) => a.b - b.b);
  const ordered: Unit[] = [];
  const gap = review.length ? Math.max(1, Math.floor(main.length / (review.length + 1))) : Infinity;
  let r = 0;
  main.forEach((u, k) => {
    ordered.push(u);
    if (r < review.length && (k + 1) % gap === 0) ordered.push(review[r++]);
  });
  while (r < review.length) ordered.push(review[r++]);

  const ids = ordered.flatMap((u) => u.qs.map((q) => q.id));
  return {
    ids,
    reasons,
    target,
    counts: { NEW: size(fresh), REVIEW: size(review), REPEAT: size(repeat) },
  };
}

/** Năng lực θ ở 1 Part từ các câu đã làm (mới nhất trước, tối đa 80 câu) với prior từ trình độ chung */
export function estimateTheta(responses: { b: number; correct: boolean }[], priorTheta: number): { theta: number; se: number; n: number } {
  const rs = responses.slice(0, 80);
  const { theta, se } = eap(rs, { mean: priorTheta, sd: 1 });
  return { theta, se, n: rs.length };
}

/** Trình độ chung → θ prior (thang Rasch của ngân hàng: θ = 0 ≈ làm đúng ~50% đề điển hình) */
export function priorThetaFromScore(exam: 'TOEIC' | 'VSTEP', score: number | null): number {
  if (score === null || !Number.isFinite(score)) return 0;
  // TOEIC: % đúng ~ tuyến tính theo điểm; VSTEP (0–10): bậc 4 ≈ 40%, 6 ≈ 60%, 8,5 ≈ 85%
  const pct = exam === 'TOEIC' ? (score - 10) / 980 : score / 10;
  const p = Math.min(0.95, Math.max(0.08, pct));
  return round2(1.18 * Math.log(p / (1 - p)));
}

function round2(x: number) {
  return Math.round(x * 100) / 100;
}
