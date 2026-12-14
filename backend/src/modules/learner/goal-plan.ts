/**
 * Kế hoạch về đích (hàm thuần — dễ kiểm thử): học bao nhiêu phút HÔM NAY để kịp đạt điểm mục tiêu đúng ngày thi.
 *
 * 1. Khối lượng cần học = số giờ để đi từ trình độ xuất phát → mục tiêu (studyHoursNeeded, bảng giờ theo dải điểm:
 *    điểm càng cao, mỗi điểm càng tốn giờ — TOEIC trung bình ~1 giờ/điểm theo khuyến nghị ETS, VSTEP ~50 giờ / 0,5 điểm).
 * 2. Còn lại = (a) theo điểm THẬT khi đã có đề full sau ngày đặt mục tiêu: giờ cần từ điểm đó → mục tiêu
 *             (b) chưa có điểm thật: khối lượng − số phút đã học thật kể từ ngày đặt mục tiêu.
 * 3. Phút hôm nay = còn lại ÷ số buổi học còn lại tới trước ngày thi (theo lịch học trong tuần),
 *    giới hạn [50% mục tiêu ban đầu, 2× mục tiêu ban đầu] để không quá tải / không bỏ bê thói quen.
 *    → học thiếu hôm nay thì mỗi buổi sau tự tăng; học vượt thì tự giảm; điểm thi thử tăng nhanh hơn dự kiến thì giảm.
 * 4. Vượt trần → AT_RISK + đề xuất: ngày thi khả thi với lịch hiện tại, hoặc mức điểm đạt được nếu giữ ngày thi.
 */
export type PlanExam = 'TOEIC' | 'VSTEP';
export type GoalPlanStatus = 'REACHED' | 'AHEAD' | 'ON_TRACK' | 'CATCH_UP' | 'AT_RISK' | 'PASSED';

/** [từ, tới, giờ cho mỗi 1 điểm] — TOEIC 10–990, VSTEP 0–10 */
const BANDS: Record<PlanExam, [number, number, number][]> = {
  // 30 / 40 / 55 / 80 giờ cho mỗi 50 điểm
  TOEIC: [[0, 400, 0.6], [400, 600, 0.8], [600, 800, 1.1], [800, 1000, 1.6]],
  // 40 / 50 / 70 / 100 giờ cho mỗi 0,5 điểm
  VSTEP: [[0, 4, 80], [4, 6, 100], [6, 8.5, 140], [8.5, 11, 200]],
};

/** Số giờ học ước tính để đi từ điểm `from` lên `to` */
export function studyHoursNeeded(exam: PlanExam, from: number, to: number): number {
  if (to <= from) return 0;
  let h = 0;
  for (const [a, b, r] of BANDS[exam]) {
    const lo = Math.max(a, from), hi = Math.min(b, to);
    if (hi > lo) h += (hi - lo) * r;
  }
  return Math.round(h * 10) / 10;
}

/** Điểm đạt được sau `hours` giờ học từ điểm `from` (nghịch đảo studyHoursNeeded) */
export function scoreAfterHours(exam: PlanExam, from: number, hours: number): number {
  let x = from, left = hours;
  for (const [a, b, r] of BANDS[exam]) {
    if (x >= b || left <= 0) continue;
    const lo = Math.max(a, x);
    const step = Math.min(b - lo, left / r);
    x = lo + step;
    left -= step * r;
  }
  const max = exam === 'TOEIC' ? 990 : 10;
  return Math.min(max, exam === 'TOEIC' ? Math.floor(x / 5) * 5 : Math.floor(x * 2) / 2);
}

const DAY = 86400_000;
const dow = (ymd: string) => ((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const addYmd = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Số ngày học (theo lịch T2=1 … CN=7) trong [from, to) */
export function countStudyDays(from: string, to: string, studyDays: number[]): number {
  if (to <= from) return 0;
  const set = new Set(studyDays.length ? studyDays : [1, 2, 3, 4, 5, 6, 7]);
  const n = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
  const weeks = Math.floor(n / 7);
  let c = weeks * set.size;
  for (let k = weeks * 7; k < n; k++) if (set.has(dow(addYmd(from, k)))) c++;
  return c;
}

/** Ngày thứ `n` (n ≥ 1) là ngày học, tính từ `from` (gồm cả `from`) */
export function nthStudyDate(from: string, n: number, studyDays: number[]): string {
  const set = new Set(studyDays.length ? studyDays : [1, 2, 3, 4, 5, 6, 7]);
  const perWeek = set.size;
  let d = from, left = n;
  const full = Math.max(0, Math.floor((left - 1) / perWeek));
  d = addYmd(d, full * 7);
  left -= full * perWeek;
  for (;;) {
    if (set.has(dow(d)) && --left === 0) return d;
    d = addYmd(d, 1);
  }
}

export interface GoalPlanInput {
  exam: PlanExam;
  /** phút/ngày học viên chọn lúc đặt mục tiêu */
  base: number;
  /** điểm xuất phát lúc đặt mục tiêu */
  start: number;
  /** điểm đề full THẬT sau ngày đặt mục tiêu (null = chưa có) */
  measured: number | null;
  target: number;
  studyDays: number[];
  /** YYYY-MM-DD giờ VN */
  startDate: string;
  today: string;
  targetDate: string;
  /** phút học HIỆU QUẢ từ ngày đặt mục tiêu tới HẾT HÔM QUA */
  doneMinutes: number;
  /** hệ số tốc độ học cá nhân (learningEfficiency) — mặc định 1 */
  efficiency?: number;
}

export interface GoalPlan {
  status: GoalPlanStatus;
  /** phút cần học hôm nay (đã giới hạn trần / sàn) */
  minutes: number;
  floor: number;
  cap: number;
  /** tổng phút cần từ điểm xuất phát → mục tiêu */
  requiredMinutes: number;
  doneMinutes: number;
  remainingMinutes: number;
  /** số buổi học còn lại (gồm hôm nay nếu là ngày học), tới trước ngày thi */
  studyDaysLeft: number;
  totalStudyDays: number;
  /** phút/buổi cần để về đích đúng hạn (chưa giới hạn) */
  neededPerDay: number;
  /** phút/buổi lý tưởng tính lúc đặt mục tiêu */
  plannedPerDay: number;
  /** % khối lượng đã xong / % thời gian đã trôi qua */
  progressPct: number;
  expectedPct: number;
  source: 'SCORE' | 'TIME';
  current: number;
  /** AT_RISK: ngày thi khả thi nếu học đúng `base` phút/buổi; điểm đạt được nếu giữ ngày thi và học ở mức trần */
  suggestDate: string | null;
  reachableScore: number | null;
}

const r5up = (x: number) => Math.ceil(x / 5) * 5;
const r5 = (x: number) => Math.round(x / 5) * 5;

export function goalPlan(i: GoalPlanInput): GoalPlan {
  const eff = i.efficiency && i.efficiency > 0 ? i.efficiency : 1;
  const requiredMinutes = Math.round((studyHoursNeeded(i.exam, i.start, i.target) * 60) / eff);
  const totalStudyDays = Math.max(1, countStudyDays(i.startDate, i.targetDate, i.studyDays));
  const studyDaysLeft = countStudyDays(i.today, i.targetDate, i.studyDays);
  const source: GoalPlan['source'] = i.measured !== null ? 'SCORE' : 'TIME';
  const current = i.measured ?? i.start;
  const remainingMinutes = source === 'SCORE' ? Math.round((studyHoursNeeded(i.exam, current, i.target) * 60) / eff) : Math.max(0, Math.round(requiredMinutes - i.doneMinutes));
  const floor = Math.max(10, r5(i.base * 0.5));
  const cap = Math.min(240, Math.max(60, r5(i.base * 2)));
  const neededPerDay = studyDaysLeft ? Math.ceil(remainingMinutes / studyDaysLeft) : remainingMinutes;
  const plannedPerDay = Math.ceil(requiredMinutes / totalStudyDays);
  const elapsed = Math.max(0, totalStudyDays - studyDaysLeft);
  const progressPct = requiredMinutes ? Math.min(100, Math.round(((requiredMinutes - remainingMinutes) / requiredMinutes) * 100)) : 100;
  const expectedPct = Math.min(100, Math.round((elapsed / totalStudyDays) * 100));

  let status: GoalPlanStatus;
  if (remainingMinutes === 0 || (i.measured !== null && i.measured >= i.target)) status = 'REACHED';
  else if (studyDaysLeft === 0) status = 'PASSED';
  else if (neededPerDay > cap) status = 'AT_RISK';
  else if (neededPerDay > i.base * 1.1) status = 'CATCH_UP';
  else if (neededPerDay < i.base * 0.9) status = 'AHEAD';
  else status = 'ON_TRACK';

  const minutes = status === 'REACHED' || status === 'PASSED' ? i.base : Math.min(cap, Math.max(floor, r5up(neededPerDay)));
  let suggestDate: string | null = null;
  let reachableScore: number | null = null;
  if (status === 'AT_RISK') {
    suggestDate = nthStudyDate(i.today, Math.ceil(remainingMinutes / Math.max(10, i.base)), i.studyDays);
    reachableScore = scoreAfterHours(i.exam, current, ((cap * studyDaysLeft) / 60) * eff);
  }
  return { status, minutes, floor, cap, requiredMinutes, doneMinutes: i.doneMinutes, remainingMinutes, studyDaysLeft, totalStudyDays, neededPerDay, plannedPerDay, progressPct, expectedPct, source, current, suggestDate, reachableScore };
}

const fmtDate = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`;
const hrs = (m: number) => (m >= 600 ? `${Math.round(m / 60)} giờ` : `${Math.round(m / 6) / 10} giờ`);

/** Câu giải thích cho học viên (hiện trên Kế hoạch hôm nay) */
export function goalPlanReason(p: GoalPlan, i: Pick<GoalPlanInput, 'exam' | 'base' | 'target' | 'targetDate'>, restDay: boolean): string {
  const tgt = i.exam === 'TOEIC' ? `TOEIC ${i.target}` : `VSTEP ${i.target}`;
  const by = `trước ngày thi ${fmtDate(i.targetDate)}`;
  const left = `còn ${hrs(p.remainingMinutes)} học / ${p.studyDaysLeft} buổi`;
  const src = p.source === 'SCORE' ? ` (tính từ điểm thi thử gần nhất ${p.current})` : '';
  switch (p.status) {
    case 'REACHED':
      return `Bạn đã đạt mục tiêu ${tgt} — giữ ${i.base} phút/ngày để duy trì phong độ tới ngày thi.`;
    case 'PASSED':
      return `Đã qua ngày thi dự kiến — cập nhật ngày thi mới trong Mục tiêu để hệ thống lập lại kế hoạch.`;
    case 'AT_RISK':
      return `Để đạt ${tgt} ${by} cần ${p.neededPerDay} phút/buổi${src} — vượt mức tối đa ${p.cap} phút. Với ${i.base} phút/buổi bạn sẽ đạt vào khoảng ${fmtDate(p.suggestDate!)}; giữ ngày thi thì mục tiêu khả thi khoảng ${p.reachableScore}. Hôm nay học ${p.minutes} phút.`;
    default: {
      if (restDay)
        return `Hôm nay là ngày nghỉ theo lịch. Các buổi tới cần khoảng ${p.neededPerDay} phút/buổi để đạt ${tgt} ${by} — ${left}${src}; học thêm hôm nay sẽ giảm tải cho các buổi sau.`;
      const head = '';
      const verb = p.status === 'CATCH_UP' ? `Cần bù: ${p.minutes} phút hôm nay` : p.status === 'AHEAD' ? `Bạn đang vượt tiến độ: chỉ cần ${p.minutes} phút hôm nay` : `Đúng tiến độ: ${p.minutes} phút hôm nay`;
      return `${head}${verb} để đạt ${tgt} ${by} — ${left}${src}. Đã hoàn thành ${p.progressPct}% khối lượng, thời gian đã qua ${p.expectedPct}%.`;
    }
  }
}

/** Trình độ lưu ở mục tiêu (TOEIC "550" · VSTEP "B1" hoặc "5.5") → điểm số */
export function levelToScore(exam: PlanExam, level: string | null | undefined): number | null {
  if (!level) return null;
  const n = Number(level);
  if (Number.isFinite(n)) return n;
  if (exam === 'VSTEP') return ({ A1: 1.5, A2: 3, B1: 4, B2: 6, C1: 8.5, C2: 9.5 } as Record<string, number>)[level.toUpperCase()] ?? null;
  return null;
}

// ============================================================================================================
// (3) Phút HIỆU QUẢ — mỗi phút học có trọng số theo loại hoạt động
// ============================================================================================================
/** Trọng số chất lượng: luyện đề / làm bài (truy xuất chủ động) > nghe chép chính tả > bài giảng, dịch > lật thẻ > khác */
export const QUALITY_WEIGHT: Record<string, number> = { EXAM: 1, PRACTICE: 1, PLACEMENT: 1, DICTATION: 0.9, LESSON: 0.8, TRANSLATION: 0.8, CARDS: 0.7, OTHER: 0.5 };
/** Ngày trước khi có study_seconds: chỉ có tổng phút → trọng số trung bình */
export const LEGACY_WEIGHT = 0.9;

/** Phút hiệu quả của 1 ngày (làm tròn 0,1) */
export function effectiveMinutes(row: { minutes: number; studySeconds?: unknown }): number {
  const src = (row.studySeconds ?? {}) as Record<string, number>;
  const keys = Object.keys(src);
  if (!keys.length) return Math.round(row.minutes * LEGACY_WEIGHT * 10) / 10;
  const m = keys.reduce((a, k) => a + (Number(src[k]) || 0) / 60 * (QUALITY_WEIGHT[k] ?? QUALITY_WEIGHT.OTHER), 0);
  return Math.round(m * 10) / 10;
}

/** Tổng phút thật (không trọng số) của 1 ngày — dùng hiển thị; thẻ ôn có giây ước tính nên có thể > minutes */
export function rawMinutes(row: { minutes: number; studySeconds?: unknown }): number {
  const src = (row.studySeconds ?? {}) as Record<string, number>;
  const sec = Object.values(src).reduce((a, v) => a + (Number(v) || 0), 0);
  return Math.max(row.minutes, Math.round(sec / 60));
}

// ============================================================================================================
// (1) TỐC ĐỘ HỌC CÁ NHÂN — điểm tăng thật so với số giờ học hiệu quả thật
// ============================================================================================================
export interface Efficiency {
  /** hệ số nhân tốc độ: 1 = trung bình; 1,3 = học nhanh hơn 30% → cần ít giờ hơn */
  factor: number;
  /** 0–1: độ tin cậy (đủ đề full + đủ giờ học) — hệ số co về 1 khi ít dữ liệu */
  confidence: number;
  /** điểm/giờ đo được và điểm/giờ của bảng chuẩn ở cùng dải điểm */
  measuredPerHour: number | null;
  expectedPerHour: number | null;
  tests: number;
  hours: number;
  basis: 'DEFAULT' | 'MEASURED';
}
const DEFAULT_EFF: Efficiency = { factor: 1, confidence: 0, measuredPerHour: null, expectedPerHour: null, tests: 0, hours: 0, basis: 'DEFAULT' };
/** cần ít nhất 2 đề cách ≥ 14 ngày, giữa 2 đề học ≥ 10 giờ hiệu quả; tin cậy đầy đủ khi ≥ 30 giờ và ≥ 3 đề */
export const EFF_MIN_DAYS = 14;
export const EFF_MIN_HOURS = 10;

/**
 * Hồi quy điểm đề full theo SỐ GIỜ HỌC TÍCH LUỸ (không theo ngày — nghỉ 2 tuần không làm "tốc độ" giảm).
 * Hệ số = độ dốc đo được ÷ độ dốc bảng chuẩn tại điểm giữa; co về 1 theo độ tin cậy; giới hạn [0,5; 2].
 * Điểm đi xuống / đứng yên → hệ số < 1 (cần nhiều giờ hơn), không về 0 (một đề tệ không làm kế hoạch vô hạn).
 */
export function learningEfficiency(exam: PlanExam, tests: { date: string; score: number; cumHours: number }[]): Efficiency {
  const t = [...tests].sort((a, b) => a.date.localeCompare(b.date));
  if (t.length < 2) return { ...DEFAULT_EFF, tests: t.length };
  const spanDays = (Date.parse(t.at(-1)!.date) - Date.parse(t[0].date)) / DAY;
  const hours = t.at(-1)!.cumHours - t[0].cumHours;
  if (spanDays < EFF_MIN_DAYS || hours < EFF_MIN_HOURS) return { ...DEFAULT_EFF, tests: t.length, hours: Math.round(hours * 10) / 10 };
  const n = t.length;
  const mx = t.reduce((a, x) => a + x.cumHours, 0) / n;
  const my = t.reduce((a, x) => a + x.score, 0) / n;
  const sxx = t.reduce((a, x) => a + (x.cumHours - mx) ** 2, 0);
  const slope = sxx ? t.reduce((a, x) => a + (x.cumHours - mx) * (x.score - my), 0) / sxx : 0;
  // độ dốc chuẩn tại điểm giữa = 1 / (giờ cho mỗi điểm)
  const mid = Math.min(Math.max(my, 0), exam === 'TOEIC' ? 989 : 9.9);
  const band = BANDS[exam].find(([a, b]) => mid >= a && mid < b) ?? BANDS[exam].at(-1)!;
  const expected = 1 / band[2];
  const raw = Math.max(0.5, Math.min(2, slope / expected));
  const confidence = Math.min(1, hours / 30) * Math.min(1, (n - 1) / 2);
  const factor = Math.round(Math.max(0.5, Math.min(2, 1 + confidence * (raw - 1))) * 100) / 100;
  return { factor, confidence: Math.round(confidence * 100) / 100, measuredPerHour: Math.round(slope * 100) / 100, expectedPerHour: Math.round(expected * 100) / 100, tests: n, hours: Math.round(hours * 10) / 10, basis: 'MEASURED' };
}

// ============================================================================================================
// (2) CHIA PHÚT THEO KỸ NĂNG
// ============================================================================================================
export type SkillKey = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING' | 'VOCAB';
export const SKILL_LABEL: Record<SkillKey, string> = { LISTENING: 'Nghe', READING: 'Đọc & ngữ pháp', WRITING: 'Viết', SPEAKING: 'Nói', VOCAB: 'Từ vựng & ôn tập' };
export interface SkillShare {
  skill: SkillKey;
  label: string;
  minutes: number;
  /** % đúng hiện tại (null = chưa có dữ liệu) và % cần để đạt mục tiêu */
  pct: number | null;
  needPct: number | null;
  source: 'DATA' | 'SELF' | 'NONE';
  reason: string;
}

/** % đúng cần ở mỗi kỹ năng để đạt mục tiêu (xấp xỉ bảng quy đổi: Nghe dễ đạt điểm hơn Đọc ở cùng % đúng) */
export function neededPct(exam: PlanExam, target: number, skill: SkillKey): number {
  if (exam === 'TOEIC') {
    const base = (target / 990) * 100;
    return Math.round(Math.min(97, skill === 'LISTENING' ? base - 3 : base + 3));
  }
  return Math.round(Math.min(95, (target / 10) * 100 + 5));
}

/**
 * Chia phút hôm nay:
 *  - Từ vựng & ôn tập: thẻ đến hạn (tối đa 30% ngân sách) + nền 10% (học từ mới), tối thiểu 5 phút
 *  - Còn lại chia cho kỹ năng thi theo KHOẢNG CÁCH tới % cần (yếu nhiều → nhiều phút), mỗi kỹ năng ≥ 10% để giữ phong độ
 *  - % hiện tại: dữ liệu 30 ngày (≥ 10 câu) → tự đánh giá → trung tính 50%
 * Làm tròn 5 phút, tổng đúng bằng ngân sách.
 */
export function splitSkills(i: { exam: PlanExam; minutes: number; target: number | null; data: Partial<Record<SkillKey, number>>; self: Partial<Record<SkillKey, number>>; reviewDueMinutes: number }): SkillShare[] {
  const skills: SkillKey[] = i.exam === 'TOEIC' ? ['LISTENING', 'READING'] : ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];
  const total = Math.max(10, i.minutes);
  const vocab0 = Math.min(Math.round(total * 0.4), Math.max(5, Math.round(Math.min(i.reviewDueMinutes, total * 0.3) + total * 0.1)));
  // phần kỹ năng thi là bội số 5 phút; phần lẻ dồn vào từ vựng & ôn tập
  const rest = Math.max(5 * (i.exam === 'TOEIC' ? 2 : 4), Math.round((total - vocab0) / 5) * 5);
  const rows = skills.map((s) => {
    const pct = i.data[s] ?? i.self[s] ?? null;
    const source: SkillShare['source'] = i.data[s] !== undefined ? 'DATA' : i.self[s] !== undefined ? 'SELF' : 'NONE';
    const need = i.target !== null ? neededPct(i.exam, i.target, s) : null;
    const gap = Math.max(0, (need ?? 75) - (pct ?? 50));
    return { s, pct, need, source, w: gap + 8 };
  });
  const W = rows.reduce((a, r) => a + r.w, 0);
  const minEach = Math.round(rest * 0.1);
  let shares = rows.map((r) => Math.max(minEach, (rest * r.w) / W));
  const k = rest / shares.reduce((a, b) => a + b, 0);
  shares = shares.map((x) => x * k);
  // làm tròn 5 phút, dồn phần dư vào kỹ năng yếu nhất
  const rounded = shares.map((x) => Math.max(5, Math.round(x / 5) * 5));
  const order = rows.map((r, idx) => ({ idx, w: r.w })).sort((a, b) => b.w - a.w);
  let diff = rest - rounded.reduce((a, b) => a + b, 0);
  for (let j = 0; diff !== 0 && j < 50; j++) {
    const idx = order[j % order.length].idx;
    const step = diff > 0 ? 5 : -5;
    if (rounded[idx] + step >= 5) { rounded[idx] += step; diff -= step; }
  }
  const out: SkillShare[] = rows.map((r, idx) => ({
    skill: r.s,
    label: SKILL_LABEL[r.s],
    minutes: rounded[idx],
    pct: r.pct === null ? null : Math.round(r.pct),
    needPct: r.need,
    source: r.source,
    reason:
      r.pct === null
        ? 'Chưa có dữ liệu — chia đều, hệ thống điều chỉnh khi bạn làm bài.'
        : r.need !== null && r.pct < r.need
          ? `Đang đúng ${Math.round(r.pct)}%${r.source === 'SELF' ? ' (tự đánh giá)' : ''}, cần ~${r.need}% để đạt mục tiêu — thiếu ${Math.round(r.need - r.pct)} điểm %.`
          : `Đang đúng ${Math.round(r.pct)}% — đã đạt mức cần, giữ phong độ.`,
  }));
  out.push({ skill: 'VOCAB', label: SKILL_LABEL.VOCAB, minutes: Math.max(0, total - rounded.reduce((a, b) => a + b, 0)), pct: null, needPct: null, source: 'NONE', reason: i.reviewDueMinutes > 0 ? `Ôn thẻ đến hạn (~${Math.round(i.reviewDueMinutes)} phút) + học từ mới.` : 'Học từ mới đều mỗi ngày — từ vựng là nền của mọi kỹ năng.' });
  return out;
}

// ============================================================================================================
// (4) MỐC KIỂM TRA ĐỊNH KỲ — đề full theo lịch, đủ điểm đo để tính lại kế hoạch + tốc độ cá nhân
// ============================================================================================================
export interface Checkpoint {
  /** ngày đến hạn đề kiểm tra tiếp theo (null = không còn mốc trước ngày thi) */
  next: string | null;
  intervalDays: number;
  /** số thứ tự mốc tiếp theo / tổng số mốc dự kiến */
  index: number;
  total: number;
  due: boolean;
  overdueDays: number;
  /** mốc cuối: ~7 ngày trước ngày thi (tổng duyệt) */
  final: boolean;
}

/**
 * Khoảng cách mốc = tổng thời gian ÷ 5, giới hạn 14–28 ngày. Mốc tiếp theo = đề full gần nhất (hoặc ngày bắt đầu) + khoảng;
 * không muộn hơn ngày thi − 7 (tổng duyệt). Còn < 10 ngày tới ngày thi và đã làm đề trong 7 ngày → hết mốc.
 */
export function nextCheckpoint(i: { startDate: string; targetDate: string; today: string; lastFull: string | null; fullsSinceStart: number }): Checkpoint {
  const total = Math.round((Date.parse(i.targetDate) - Date.parse(i.startDate)) / DAY);
  const interval = Math.max(14, Math.min(28, Math.round(total / 5)));
  const totalN = Math.max(1, Math.floor((total - 7) / interval) + 1);
  const anchor = i.lastFull && i.lastFull >= i.startDate ? i.lastFull : i.startDate;
  const finalDate = addYmd(i.targetDate, -7);
  let next: string | null = addYmd(anchor, interval);
  let final = false;
  if (next >= finalDate) {
    next = finalDate;
    final = true;
  }
  // đã làm đề trong 7 ngày trước mốc cuối → không cần thêm
  if (final && i.lastFull && i.lastFull >= addYmd(finalDate, -7)) next = null;
  if (next !== null && next < i.startDate) next = i.startDate;
  const overdue = next ? Math.round((Date.parse(i.today) - Date.parse(next)) / DAY) : 0;
  return { next, intervalDays: interval, index: Math.min(totalN, i.fullsSinceStart + 1), total: totalN, due: next !== null && i.today >= next, overdueDays: Math.max(0, overdue), final };
}

// ============================================================================================================
// (6) QUỸ ĐẠO KẾ HOẠCH / THỰC TẾ — dữ liệu biểu đồ
// ============================================================================================================
export interface TrajectoryPoint {
  date: string;
  /** giờ hiệu quả tích luỹ theo kế hoạch lý tưởng (chia đều các buổi học) */
  planned: number;
  /** giờ hiệu quả tích luỹ thật (chỉ tới hôm nay) */
  actual: number | null;
}

/** Điểm theo tuần (+ hôm nay + ngày thi) từ ngày đặt mục tiêu tới ngày thi */
export function trajectory(i: { startDate: string; targetDate: string; today: string; studyDays: number[]; requiredMinutes: number; daily: { date: string; eff: number }[] }): TrajectoryPoint[] {
  const totalStudy = Math.max(1, countStudyDays(i.startDate, i.targetDate, i.studyDays));
  const perDay = i.requiredMinutes / totalStudy;
  const byDate = new Map(i.daily.map((d) => [d.date, d.eff]));
  const out: TrajectoryPoint[] = [];
  const n = Math.round((Date.parse(i.targetDate) - Date.parse(i.startDate)) / DAY);
  const step = n > 180 ? 14 : 7;
  let cum = 0;
  for (let k = 0; k <= n; k++) {
    // giá trị tại đầu ngày d (chưa gồm ngày d) — cùng quy ước với kế hoạch (countStudyDays không gồm d)
    const d = addYmd(i.startDate, k);
    const isMark = k % step === 0 || d === i.today || k === n;
    if (isMark) {
      const planned = (perDay * countStudyDays(i.startDate, d, i.studyDays)) / 60;
      out.push({ date: d, planned: Math.round(planned * 10) / 10, actual: d <= i.today ? Math.round((cum / 60) * 10) / 10 : null });
    }
    if (d < i.today) cum += byDate.get(d) ?? 0;
  }
  return out;
}

// ============================================================================================================
// (7) Thẻ "Tiến độ tới mục tiêu" dùng CÙNG mô hình với kế hoạch về đích (trước đây pace.ts tính riêng 1 điểm/giờ → hai thẻ
// ra số khác nhau: vd "cần 120 phút/ngày" bên này, "181 phút/buổi" bên kia; "Chưa có điểm" dù kế hoạch đã có trình độ xuất phát)
// ============================================================================================================
export type PlanPaceStatus = 'REACHED' | 'ON_TRACK' | 'BEHIND' | 'AT_RISK';
export interface PlanPace {
  status: PlanPaceStatus;
  /** điểm hiện tại: đề full sau khi đặt mục tiêu (FULL) hoặc ước từ trình độ xuất phát + giờ học hiệu quả (ESTIMATED) */
  current: number;
  currentSource: 'FULL' | 'ESTIMATED';
  gap: number;
  weeksLeft: number;
  needPerWeek: number;
  ratePerWeek: number;
  rateSource: 'HISTORY' | 'HOURS';
  /** điểm dự kiến tới ngày thi nếu giữ nhịp `base` phút/buổi */
  projected: number;
  /** phút/BUỔI cần để kịp (= kế hoạch về đích) */
  minutesPerDayNeeded: number;
}
const roundScore = (exam: PlanExam, x: number) => (exam === 'TOEIC' ? Math.round(x / 5) * 5 : Math.round(x * 2) / 2);
const MAX_SCORE: Record<PlanExam, number> = { TOEIC: 990, VSTEP: 10 };
const PACE_OF: Record<GoalPlanStatus, PlanPaceStatus | null> = { REACHED: 'REACHED', AHEAD: 'ON_TRACK', ON_TRACK: 'ON_TRACK', CATCH_UP: 'BEHIND', AT_RISK: 'AT_RISK', PASSED: null };

/** null khi kế hoạch đã qua ngày thi (để thẻ Tiến độ dùng cách tính cũ) */
export function planPace(i: {
  exam: PlanExam;
  plan: GoalPlan;
  start: number;
  target: number;
  efficiency: number;
  base: number;
  studyDaysPerWeek: number;
  daysLeft: number;
  /** điểm/tuần theo các đề full (null = chưa đủ 2 đề cách ≥ 1 tuần) */
  historyTrend: number | null;
}): PlanPace | null {
  const status = PACE_OF[i.plan.status];
  if (!status) return null;
  const eff = i.efficiency > 0 ? i.efficiency : 1;
  const current =
    i.plan.source === 'SCORE' ? i.plan.current : Math.min(i.target, roundScore(i.exam, scoreAfterHours(i.exam, i.start, (i.plan.doneMinutes / 60) * eff)));
  const gap = Math.max(0, roundScore(i.exam, i.target - current));
  const weeksLeft = Math.max(i.daysLeft, 1) / 7;
  const hoursRate = scoreAfterHours(i.exam, current, ((i.base * i.studyDaysPerWeek) / 60) * eff) - current;
  const ratePerWeek = i.historyTrend ?? hoursRate;
  const projected =
    status === 'REACHED' ? current : Math.min(MAX_SCORE[i.exam], roundScore(i.exam, scoreAfterHours(i.exam, current, ((i.base * i.plan.studyDaysLeft) / 60) * eff)));
  return {
    status,
    current,
    currentSource: i.plan.source === 'SCORE' ? 'FULL' : 'ESTIMATED',
    gap,
    weeksLeft: Math.round(weeksLeft * 10) / 10,
    needPerWeek: Math.round((gap / weeksLeft) * 10) / 10,
    ratePerWeek: Math.round(ratePerWeek * 10) / 10,
    rateSource: i.historyTrend !== null ? 'HISTORY' : 'HOURS',
    projected,
    minutesPerDayNeeded: status === 'REACHED' ? 0 : i.plan.neededPerDay,
  };
}

/**
 * (8) Mốc kiểm tra (đề full ~120–160 phút liền) không ép vào ngày chỉ có 30–45 phút:
 *  - ngày nghỉ theo lịch → mời làm (tuỳ chọn) — ngày rảnh là lúc hợp nhất; phút làm đề trừ vào các buổi sau
 *  - ngày học không đủ ~75% thời lượng đề → linh hoạt: chọn 1 ngày rảnh trong CHECKPOINT_FLEX_DAYS ngày (tuỳ chọn)
 *  - đủ thời gian / đã quá hạn linh hoạt / mốc tổng duyệt cuối → bắt buộc
 */
export const CHECKPOINT_FLEX_DAYS = 3;
export type CheckpointMode = 'REQUIRED' | 'FLEX' | 'REST_INVITE';
export function checkpointMode(i: { cp: Checkpoint; restDay: boolean; minutesGoal: number; testMinutes: number }): CheckpointMode | null {
  if (!i.cp.due) return null;
  if (i.restDay) return 'REST_INVITE';
  if (i.cp.final || i.cp.overdueDays >= CHECKPOINT_FLEX_DAYS) return 'REQUIRED';
  return i.minutesGoal >= i.testMinutes * 0.75 ? 'REQUIRED' : 'FLEX';
}
