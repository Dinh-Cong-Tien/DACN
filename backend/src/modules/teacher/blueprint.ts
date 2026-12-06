/**
 * Tạo đề theo ma trận (blueprint): mỗi dòng = một Part + số câu + mức độ khó → chọn câu từ ngân hàng.
 *
 * - Độ khó theo tham số IRT b của câu (nhóm câu chung đoạn văn / audio: trung bình b của nhóm):
 *     EASY b < -0.5 · MEDIUM -0.5 ≤ b ≤ 0.5 · HARD b > 0.5 · MIXED = 30% dễ / 40% vừa / 30% khó
 * - Nhóm câu chung đoạn (Part 3, 4, 6, 7, VSTEP Nghe / Đọc) luôn lấy trọn nhóm, đúng thứ tự trong đoạn.
 * - Thiếu câu ở mức yêu cầu → lấy bù từ mức gần nhất (vừa → dễ/khó), ghi số thiếu nếu ngân hàng không đủ.
 * - KHÔNG BAO GIỜ vượt số câu yêu cầu: nhóm không vừa chỗ trống thì bỏ qua; còn thiếu → lấp vừa khít (subset-sum) bằng nhóm khác /
 *   đổi một nhóm đã chọn / chọn lại cả dòng. Không khít được (vd nhóm 3 câu mà xin 7) → lấy mức gần nhất bên dưới, báo short + reason.
 * - "Câu lớp đã làm" (seen) xếp sau câu mới — chỉ dùng khi câu mới không đủ.
 * Hàm thuần, rng truyền vào để kiểm thử được.
 */
export type Level = 'EASY' | 'MEDIUM' | 'HARD' | 'MIXED';
export interface PoolQuestion {
  id: string;
  part: string;
  passageId: string | null;
  orderInPassage: number | null;
  b: number;
  seen?: boolean;
}
export interface BlueprintItem {
  part: string;
  count: number;
  level: Level;
}
export interface BlueprintRow {
  part: string;
  requested: number;
  picked: number;
  easy: number;
  medium: number;
  hard: number;
  seen: number;
  avgB: number | null;
  /** số câu còn thiếu so với yêu cầu */
  short: number;
  /** POOL = ngân hàng không đủ câu · GROUP_SIZE = đủ câu nhưng nhóm câu theo đoạn không ghép vừa số yêu cầu */
  reason?: 'POOL' | 'GROUP_SIZE';
}

const bucketOf = (b: number): 'EASY' | 'MEDIUM' | 'HARD' => (b < -0.5 ? 'EASY' : b > 0.5 ? 'HARD' : 'MEDIUM');
const MIX = { EASY: 0.3, MEDIUM: 0.4, HARD: 0.3 };
/** thứ tự lấy bù khi thiếu ở mức yêu cầu */
const FALLBACK: Record<'EASY' | 'MEDIUM' | 'HARD', ('EASY' | 'MEDIUM' | 'HARD')[]> = { EASY: ['EASY', 'MEDIUM', 'HARD'], MEDIUM: ['MEDIUM', 'EASY', 'HARD'], HARD: ['HARD', 'MEDIUM', 'EASY'] };

type Group = { ids: string[]; b: number; bucket: 'EASY' | 'MEDIUM' | 'HARD'; seen: boolean; size: number };

/** Số câu mỗi mức cho một dòng ma trận; tổng đúng bằng count */
export function levelTargets(count: number, level: Level) {
  if (level !== 'MIXED') return { EASY: 0, MEDIUM: 0, HARD: 0, [level]: count } as Record<'EASY' | 'MEDIUM' | 'HARD', number>;
  const easy = Math.round(count * MIX.EASY);
  const hard = Math.round(count * MIX.HARD);
  return { EASY: easy, MEDIUM: count - easy - hard, HARD: hard };
}

/** Tập con nhóm có tổng size đúng bằng need (ưu tiên nhóm đứng trước trong cands); null nếu không có */
export function exactFill<G extends { size: number }>(cands: G[], need: number): G[] | null {
  if (need < 0) return null;
  if (need === 0) return [];
  const reach: boolean[] = Array(need + 1).fill(false);
  const from: ({ i: number; prev: number } | null)[] = Array(need + 1).fill(null);
  reach[0] = true;
  cands.forEach((g, i) => {
    for (let t = need; t >= g.size; t--)
      if (!reach[t] && reach[t - g.size]) {
        reach[t] = true;
        from[t] = { i, prev: t - g.size };
      }
  });
  if (!reach[need]) return null;
  const out: G[] = [];
  for (let t = need; t > 0; t = from[t]!.prev) out.push(cands[from[t]!.i]);
  return out;
}

const LV = ['EASY', 'MEDIUM', 'HARD'] as const;

export function pickByBlueprint(pool: PoolQuestion[], items: BlueprintItem[], rng: () => number = Math.random) {
  const used = new Set<string>();
  const ids: string[] = [];
  const rows: BlueprintRow[] = [];
  for (const it of items) {
    // gom nhóm theo đoạn
    const map = new Map<string, PoolQuestion[]>();
    for (const q of pool) if (q.part === it.part && !used.has(q.id)) map.set(q.passageId ?? q.id, [...(map.get(q.passageId ?? q.id) ?? []), q]);
    const groups: Group[] = [...map.values()].map((qs) => {
      const sorted = [...qs].sort((a, b) => (a.orderInPassage ?? 0) - (b.orderInPassage ?? 0));
      const b = qs.reduce((a, q) => a + q.b, 0) / qs.length;
      return { ids: sorted.map((q) => q.id), b, bucket: bucketOf(b), seen: qs.some((q) => q.seen), size: qs.length };
    });
    // xáo ngẫu nhiên, câu chưa làm lên trước
    for (let i = groups.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [groups[i], groups[j]] = [groups[j], groups[i]];
    }
    groups.sort((a, b) => Number(a.seen) - Number(b.seen));

    const target = levelTargets(it.count, it.level);
    const chosen = new Set<Group>();
    let left = it.count;
    const take = (g: Group, lv: (typeof LV)[number]) => {
      chosen.add(g);
      left -= g.size;
      target[lv] -= g.size;
    };
    // vòng 1: đúng mức — nhóm phải vừa chỗ trống của mức và của tổng
    for (const lv of LV)
      for (const g of groups) {
        if (target[lv] <= 0 || left <= 0) break;
        if (g.bucket === lv && !chosen.has(g) && g.size <= target[lv] && g.size <= left) take(g, lv);
      }
    // vòng 2: bù theo mức gần nhất, vẫn không vượt tổng
    for (const lv of LV)
      for (const alt of FALLBACK[lv])
        for (const g of groups) {
          if (target[lv] <= 0 || left <= 0) break;
          if (g.bucket === alt && !chosen.has(g) && g.size <= left) take(g, lv);
        }
    // vòng 3: còn thiếu → lấp vừa khít (chưa làm trước, mức còn thiếu trước)
    if (left > 0) {
      const pref = (gs: Group[]) => [...gs].sort((a, b) => Number(a.seen) - Number(b.seen) || Number(target[a.bucket] <= 0) - Number(target[b.bucket] <= 0));
      const rest = pref(groups.filter((g) => !chosen.has(g)));
      let fill = exactFill(rest, left);
      if (!fill)
        for (const c of [...chosen].sort((a, b) => a.size - b.size)) {
          const f = exactFill(rest, left + c.size);
          if (f) {
            chosen.delete(c);
            left += c.size;
            fill = f;
            break;
          }
        }
      if (!fill) {
        const whole = exactFill(pref(groups), it.count);
        if (whole) {
          chosen.clear();
          left = it.count;
          fill = whole;
        }
      }
      fill?.forEach((g) => {
        chosen.add(g);
        left -= g.size;
      });
    }
    // giữ thứ tự xuất hiện tự nhiên: theo độ khó tăng dần trong Part
    const list = [...chosen].sort((a, b) => a.b - b.b);
    list.forEach((g) => g.ids.forEach((id) => (used.add(id), ids.push(id))));
    const all = list.flatMap((g) => g.ids.map(() => g));
    const poolTotal = groups.reduce((a, g) => a + g.size, 0);
    rows.push({
      part: it.part,
      requested: it.count,
      picked: all.length,
      easy: all.filter((g) => g.bucket === 'EASY').length,
      medium: all.filter((g) => g.bucket === 'MEDIUM').length,
      hard: all.filter((g) => g.bucket === 'HARD').length,
      seen: all.filter((g) => g.seen).length,
      avgB: all.length ? Math.round((all.reduce((a, g) => a + g.b, 0) / all.length) * 100) / 100 : null,
      short: it.count - all.length,
      ...(all.length < it.count ? { reason: poolTotal < it.count ? ('POOL' as const) : ('GROUP_SIZE' as const) } : {}),
    });
  }
  return { ids, rows };
}
