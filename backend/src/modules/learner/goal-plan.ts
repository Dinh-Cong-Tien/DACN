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
  /** phút học thật từ ngày đặt mục tiêu tới HẾT HÔM QUA */
  doneMinutes: number;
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
  const requiredMinutes = Math.round(studyHoursNeeded(i.exam, i.start, i.target) * 60);
  const totalStudyDays = Math.max(1, countStudyDays(i.startDate, i.targetDate, i.studyDays));
  const studyDaysLeft = countStudyDays(i.today, i.targetDate, i.studyDays);
  const source: GoalPlan['source'] = i.measured !== null ? 'SCORE' : 'TIME';
  const current = i.measured ?? i.start;
  const remainingMinutes = source === 'SCORE' ? Math.round(studyHoursNeeded(i.exam, current, i.target) * 60) : Math.max(0, requiredMinutes - i.doneMinutes);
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
    reachableScore = scoreAfterHours(i.exam, current, (cap * studyDaysLeft) / 60);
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
