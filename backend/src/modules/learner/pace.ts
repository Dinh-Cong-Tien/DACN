/**
 * Tiến độ tới mục tiêu (hàm thuần — dễ kiểm thử).
 *
 * Đầu vào: mục tiêu (TOEIC điểm / VSTEP bậc), điểm hiện tại (đề full ≤ 30 ngày, không có thì điểm dự đoán),
 * lịch sử điểm đề full (để tính xu hướng), số ngày còn lại, thời lượng học mỗi tuần.
 *
 * - Xu hướng: hồi quy tuyến tính điểm đề full theo thời gian (điểm/tuần) — cần ≥ 2 đề cách nhau ≥ 7 ngày.
 * - Không có xu hướng → ước theo số giờ học: TOEIC ≈ 1 điểm / giờ học (ETS: 100–200 giờ cho +100–150 điểm),
 *   VSTEP ≈ 0,5 điểm / 50 giờ. Luôn ghi rõ là "ước tính".
 * - Trạng thái: REACHED (đã đạt) · ON_TRACK (dự phóng ≥ mục tiêu) · BEHIND (thiếu ≤ 50% khoảng cách) · AT_RISK (thiếu hơn)
 *   · NO_DATA (chưa có điểm) · NO_DATE (chưa đặt ngày thi — chỉ hiện khoảng cách).
 */
export type PaceStatus = 'NO_GOAL' | 'NO_DATA' | 'NO_DATE' | 'REACHED' | 'ON_TRACK' | 'BEHIND' | 'AT_RISK';
export type PaceExam = 'TOEIC' | 'VSTEP';

export interface PaceInput {
  exam: PaceExam;
  target: number | null;
  current: number | null;
  history: { date: string; score: number }[];
  daysLeft: number | null;
  weeklyMinutes: number;
}

export interface Pace {
  status: PaceStatus;
  gap: number | null;
  weeksLeft: number | null;
  /** điểm cần tăng mỗi tuần để kịp */
  needPerWeek: number | null;
  /** điểm/tuần: từ lịch sử đề full (source = HISTORY) hoặc ước theo giờ học (source = HOURS) */
  ratePerWeek: number | null;
  rateSource: 'HISTORY' | 'HOURS' | null;
  projected: number | null;
  /** phút/ngày (7 ngày) cần để kịp theo tốc độ ước tính — null khi đã đạt / không có ngày thi */
  minutesPerDayNeeded: number | null;
}

export const VSTEP_MIN: Record<string, number> = { B1: 4, B2: 6, C1: 8.5 };
/** điểm tăng mỗi giờ học (ước tính) */
const PER_HOUR: Record<PaceExam, number> = { TOEIC: 1, VSTEP: 0.01 };
const MAX: Record<PaceExam, number> = { TOEIC: 990, VSTEP: 10 };
const round = (exam: PaceExam, x: number) => (exam === 'TOEIC' ? Math.round(x / 5) * 5 : Math.round(x * 2) / 2);

/** Hệ số góc (điểm/tuần) của hồi quy tuyến tính; null nếu < 2 điểm hoặc trải < 7 ngày */
export function trendPerWeek(history: { date: string; score: number }[]): number | null {
  if (history.length < 2) return null;
  const xs = history.map((h) => Date.parse(`${h.date.slice(0, 10)}T00:00:00Z`) / (7 * 86400_000));
  if ((Math.max(...xs) - Math.min(...xs)) * 7 < 7) return null;
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = history.reduce((a, h) => a + h.score, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const sxy = xs.reduce((a, x, i) => a + (x - mx) * (history[i].score - my), 0);
  return sxx ? sxy / sxx : null;
}

export function computePace(i: PaceInput): Pace {
  const empty: Pace = { status: 'NO_GOAL', gap: null, weeksLeft: null, needPerWeek: null, ratePerWeek: null, rateSource: null, projected: null, minutesPerDayNeeded: null };
  if (i.target === null) return empty;
  if (i.current === null) return { ...empty, status: 'NO_DATA' };
  const gap = Math.max(0, i.target - i.current);
  if (gap === 0) return { ...empty, status: 'REACHED', gap: 0 };

  const hist = trendPerWeek(i.history);
  // xu hướng âm / bằng 0 vẫn giữ (học viên đang đi xuống là thông tin quan trọng); ước theo giờ chỉ khi không có lịch sử
  const hoursRate = (i.weeklyMinutes / 60) * PER_HOUR[i.exam];
  const ratePerWeek = hist ?? (i.weeklyMinutes > 0 ? hoursRate : null);
  const rateSource = hist !== null ? 'HISTORY' : ratePerWeek !== null ? 'HOURS' : null;
  if (i.daysLeft === null) return { ...empty, status: 'NO_DATE', gap, ratePerWeek, rateSource };

  const weeksLeft = Math.max(i.daysLeft, 1) / 7;
  const needPerWeek = gap / weeksLeft;
  const projected = ratePerWeek === null ? null : Math.min(MAX[i.exam], round(i.exam, i.current + ratePerWeek * weeksLeft));
  const status: PaceStatus = projected === null ? 'AT_RISK' : projected >= i.target ? 'ON_TRACK' : projected >= i.target - gap * 0.5 ? 'BEHIND' : 'AT_RISK';
  // số giờ cần = gap / điểm mỗi giờ → chia đều cho số ngày còn lại
  const minutesPerDayNeeded = Math.ceil(((gap / PER_HOUR[i.exam]) * 60) / Math.max(i.daysLeft, 1) / 5) * 5;
  return { status, gap, weeksLeft: Math.round(weeksLeft * 10) / 10, needPerWeek: Math.round(needPerWeek * 10) / 10, ratePerWeek: ratePerWeek === null ? null : Math.round(ratePerWeek * 10) / 10, rateSource, projected, minutesPerDayNeeded };
}

/** Chọn nhiệm vụ trong ngân sách phút: luôn giữ `keep` nhiệm vụ đầu, thêm tiếp khi tổng ≤ budget × 1,2 */
export function fitBudget<T extends { minutes: number; optional?: boolean }>(tasks: T[], budget: number, keep = 2): T[] {
  const out: T[] = [];
  let used = 0;
  for (const t of tasks) {
    if (out.length < keep && !t.optional) {
      out.push(t);
      used += t.minutes;
    } else if (t.optional || used + t.minutes <= budget * 1.2) {
      out.push(t);
      if (!t.optional) used += t.minutes;
    }
  }
  return out;
}

/** Một ngày trong cửa sổ cân đối: có trong lịch học không + số phút đã học thật */
export interface BudgetDay {
  date: string;
  planned: boolean;
  minutes: number;
}
export interface AdaptiveBudget {
  /** phút/ngày theo mục tiêu ban đầu */
  base: number;
  /** phút mục tiêu HÔM NAY sau khi bù / giảm */
  minutes: number;
  /** minutes − base (dương = học bù, âm = được giảm) */
  delta: number;
  /** tổng (kế hoạch − đã học) trong cửa sổ: dương = còn thiếu, âm = học dư */
  balance: number;
  reason: string | null;
}

/** Bù/giảm tối đa 50% mục tiêu mỗi ngày — tránh dồn cả tuần vào một buổi */
export const BUDGET_CAP = 0.5;
/** chia phần chênh cho 2 buổi học kế tiếp */
export const BUDGET_SPREAD = 2;
const r5 = (x: number) => Math.round(x / 5) * 5;

/**
 * Kế hoạch tự cân đối (cửa sổ trượt 7 ngày, chỉ tính từ khi đặt mục tiêu):
 *   balance = Σ (phút kế hoạch − phút học thật); ngày nghỉ kế hoạch = 0 nên học ngày nghỉ được tính là học dư.
 *   Hôm nay (ngày học) = base + balance / 2 buổi, giới hạn ±50% base, làm tròn 5 phút, tối thiểu 10 phút.
 * Học thiếu → các buổi sau tăng dần tới khi bù đủ; học dư → được giảm. Chênh quá 7 ngày thì bỏ (không nợ mãi).
 * Ngày nghỉ: không đổi mục tiêu, chỉ gợi ý học bù nếu đang thiếu.
 */
export function adaptiveBudget(base: number, past: BudgetDay[], todayPlanned: boolean): AdaptiveBudget {
  const balance = past.reduce((a, d) => a + (d.planned ? base : 0) - d.minutes, 0);
  if (!todayPlanned)
    return { base, minutes: base, delta: 0, balance, reason: balance >= 10 ? `Hôm nay là ngày nghỉ — 7 ngày qua bạn còn thiếu ${balance} phút, học thêm hôm nay sẽ giảm tải cho các buổi tới.` : null };
  const cap = Math.max(5, r5(base * BUDGET_CAP));
  const delta = Math.abs(balance) < 5 ? 0 : Math.max(-cap, Math.min(cap, r5(balance / BUDGET_SPREAD)));
  const minutes = Math.max(10, base + delta);
  const real = minutes - base;
  const reason =
    real > 0
      ? `Bù ${real} phút: 7 ngày qua bạn học thiếu ${balance} phút so với kế hoạch ${base} phút/buổi — phần thiếu được chia dần cho các buổi tới.`
      : real < 0
        ? `Giảm ${-real} phút: 7 ngày qua bạn học vượt ${-balance} phút so với kế hoạch — hôm nay nhẹ hơn mà vẫn đúng tiến độ.`
        : null;
  return { base, minutes, delta: real, balance, reason };
}
