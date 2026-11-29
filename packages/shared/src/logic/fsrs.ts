/**
 * FSRS-5 (Free Spaced Repetition Scheduler) — lịch ôn ngắt quãng dựa trên mô hình trí nhớ 3 thành phần:
 *   - Stability S (ngày): sau S ngày, xác suất còn nhớ giảm xuống 90%
 *   - Difficulty D (1–10): độ khó riêng của thẻ, quyết định S tăng nhanh hay chậm
 *   - Retrievability R: xác suất còn nhớ tại thời điểm ôn, R(t, S) = (1 + FACTOR·t/S)^DECAY
 * Khoảng ôn tới = số ngày để R rơi xuống mức giữ nhớ mong muốn (mặc định 90%).
 * So với SM-2: khoảng ôn tính theo mức nhớ thật (ôn trễ mà vẫn nhớ → S tăng nhiều hơn), độ khó tự điều chỉnh,
 * quên không reset về 0 mà giảm S có kiểm soát → ít thẻ phải ôn mỗi ngày hơn ở cùng mức nhớ.
 *
 * Trọng số mặc định FSRS-5 (huấn luyện trên dữ liệu ôn tập lớn của cộng đồng). Hàm thuần, không phụ thuộc thời gian hệ thống
 * (truyền `now`) để kiểm thử được.
 */

export const FSRS_WEIGHTS = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621] as const;
const DECAY = -0.5;
const FACTOR = 19 / 81; // để R(S, S) = 0.9
const DAY = 86_400_000;

/** 1 Quên · 2 Khó · 3 Nhớ · 4 Dễ */
export type FsrsGrade = 1 | 2 | 3 | 4;
/** 0 mới · 1 đang học · 2 ôn · 3 học lại (sau khi quên) */
export type FsrsState = 0 | 1 | 2 | 3;

export interface FsrsCard {
  stability: number;
  difficulty: number;
  state: FsrsState;
  reps: number;
  lapses: number;
  lastReviewAt: Date | null;
}
export interface FsrsResult extends FsrsCard {
  intervalDays: number;
  due: Date;
  /** xác suất còn nhớ ngay trước lần ôn này (null với thẻ mới) */
  retrievability: number | null;
  /** trạng thái hiển thị cũ (giữ tương thích giao diện / thống kê) */
  status: 'LEARNING' | 'REVIEWING' | 'MASTERED';
}

export interface FsrsOptions {
  /** mức giữ nhớ mong muốn khi đến hạn (0.7–0.97), mặc định 0.9 */
  retention?: number;
  maxInterval?: number;
  w?: readonly number[];
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Chất lượng 0–5 kiểu SM-2 (giao diện cũ, trắc nghiệm) → điểm FSRS 1–4 */
export const gradeFromQuality = (q: number): FsrsGrade => (q < 3 ? 1 : q === 3 ? 2 : q === 4 ? 3 : 4);

export const retrievability = (elapsedDays: number, stability: number) => (stability > 0 ? Math.pow(1 + (FACTOR * Math.max(0, elapsedDays)) / stability, DECAY) : 0);

export const intervalFor = (stability: number, opts: FsrsOptions = {}) => {
  const r = opts.retention ?? 0.9;
  const raw = (stability / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
  return clamp(Math.round(raw), 1, opts.maxInterval ?? 36500);
};

const initStability = (g: FsrsGrade, w: readonly number[]) => Math.max(0.1, w[g - 1]);
const initDifficulty = (g: FsrsGrade, w: readonly number[]) => clamp(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10);

function nextDifficulty(d: number, g: FsrsGrade, w: readonly number[]) {
  const delta = -w[6] * (g - 3);
  const damped = d + (delta * (10 - d)) / 9; // càng gần 10 càng khó tăng thêm
  const reverted = w[7] * initDifficulty(4, w) + (1 - w[7]) * damped; // kéo nhẹ về mức trung bình
  return clamp(reverted, 1, 10);
}
function recallStability(d: number, s: number, r: number, g: FsrsGrade, w: readonly number[]) {
  const hard = g === 2 ? w[15] : 1;
  const easy = g === 4 ? w[16] : 1;
  return s * (Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hard * easy + 1);
}
function forgetStability(d: number, s: number, r: number, w: readonly number[]) {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
  return Math.min(sf, s);
}
/** Ôn lại trong cùng ngày (FSRS-5 short-term) */
const shortTermStability = (s: number, g: FsrsGrade, w: readonly number[]) => s * Math.exp(w[17] * (g - 3 + w[18]));

export const newFsrsCard = (): FsrsCard => ({ stability: 0, difficulty: 0, state: 0, reps: 0, lapses: 0, lastReviewAt: null });

/**
 * Thẻ đang dùng SM-2 → trạng thái FSRS tương đương (chuyển đổi một lần, không mất tiến độ):
 * S ≈ khoảng ôn hiện tại; D suy từ hệ số dễ (EF 2.5 ≈ D 5, EF 1.3 ≈ D 9).
 */
export function fromSm2(p: { intervalDays: number; easeFactor: number; repetitions: number; lapses: number; lastReviewAt?: Date | null }): FsrsCard {
  if (!p.repetitions && !p.intervalDays) return { ...newFsrsCard(), lapses: p.lapses };
  return {
    stability: Math.max(0.5, p.intervalDays),
    difficulty: clamp(5 + (2.5 - p.easeFactor) * 3.3, 1, 10),
    state: p.repetitions > 0 ? 2 : 1,
    reps: p.repetitions,
    lapses: p.lapses,
    lastReviewAt: p.lastReviewAt ?? null,
  };
}

/** Một lần ôn: trả về trạng thái mới + khoảng ôn + ngày đến hạn */
export function fsrsReview(card: FsrsCard, grade: FsrsGrade, now: Date = new Date(), opts: FsrsOptions = {}): FsrsResult {
  const w = opts.w ?? FSRS_WEIGHTS;
  let { stability: s, difficulty: d, state, lapses } = card;
  const elapsed = card.lastReviewAt ? (now.getTime() - card.lastReviewAt.getTime()) / DAY : 0;
  let r: number | null = null;

  if (state === 0 || s <= 0) {
    s = initStability(grade, w);
    d = initDifficulty(grade, w);
    state = grade === 1 ? 1 : 2;
  } else if (elapsed < 1) {
    // ôn lại trong ngày: chỉ chỉnh S nhẹ, chưa tính là một lần nhớ dài hạn
    r = retrievability(elapsed, s);
    s = shortTermStability(s, grade, w);
    d = nextDifficulty(d, grade, w);
    if (grade === 1) state = state === 2 ? 3 : state;
    else if (state !== 2) state = 2;
  } else {
    r = retrievability(elapsed, s);
    d = nextDifficulty(d, grade, w);
    if (grade === 1) {
      s = forgetStability(d, s, r, w);
      lapses += state === 2 ? 1 : 0;
      state = 3;
    } else {
      s = recallStability(d, s, r, grade, w);
      state = 2;
    }
  }
  s = clamp(s, 0.1, opts.maxInterval ?? 36500);
  // Quên / đang học lại → ôn lại ngày mai; còn lại theo S và mức giữ nhớ
  const intervalDays = grade === 1 ? 1 : intervalFor(s, opts);
  return {
    stability: Math.round(s * 1000) / 1000,
    difficulty: Math.round(d * 1000) / 1000,
    state: state as FsrsState,
    reps: card.reps + 1,
    lapses,
    lastReviewAt: now,
    intervalDays,
    due: new Date(now.getTime() + intervalDays * DAY),
    retrievability: r === null ? null : Math.round(r * 1000) / 1000,
    status: intervalDays >= 21 ? 'MASTERED' : state === 2 ? 'REVIEWING' : 'LEARNING',
  };
}

/** Khoảng ôn dự kiến cho cả 4 lựa chọn (hiện dưới nút Quên / Khó / Nhớ / Dễ) */
export function fsrsPreview(card: FsrsCard, now: Date = new Date(), opts: FsrsOptions = {}) {
  return ([1, 2, 3, 4] as FsrsGrade[]).map((g) => fsrsReview(card, g, now, opts).intervalDays) as [number, number, number, number];
}
