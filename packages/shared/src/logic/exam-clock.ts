/**
 * Đồng hồ thi do MÁY CHỦ quyết định (dùng chung backend + frontend — một nguồn sự thật).
 *
 * - Đề full có giờ: hạn nộp = startedAt + thời gian đề − shiftSec. Thời gian ra ngoài / tải lại trang VẪN tính
 *   (như phòng thi thật) — không còn "tạm dừng" bằng cách đóng tab.
 * - Chế độ thi thật (strict): đề chia chặng theo kỹ năng (planStages). Câu của chặng nào chỉ được ghi đáp án khi đồng hồ
 *   đang ở chặng đó (cộng EXAM_GRACE_SEC cho lần tự lưu cuối), và không ghi được câu trước `lockBefore`
 *   (đã bấm "Kết thúc phần" / phần Nghe đã qua nhóm câu).
 * - ExamState chỉ tăng (monotonic): client gửi lên bao nhiêu lần cũng không mở khoá lại được — chỉ có thể tự làm khó mình.
 * Hàm thuần — không phụ thuộc DB / React.
 */

export type ExamStageKey = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';

/** Thời gian chuẩn từng kỹ năng (phút): TOEIC L&R 45/75 · VSTEP 40/60/60/12 */
export const STAGE_STD_MIN: Record<'TOEIC' | 'VSTEP', Partial<Record<ExamStageKey, number>>> = {
  TOEIC: { LISTENING: 45, READING: 75 },
  VSTEP: { LISTENING: 40, READING: 60, WRITING: 60, SPEAKING: 12 },
};

/** Gia hạn cho lần tự lưu cuối (tự lưu 15 giây/lần + độ trễ mạng) */
export const EXAM_GRACE_SEC = 45;

export interface StagePlan {
  key: ExamStageKey;
  startIndex: number;
  endIndex: number;
  seconds: number;
  startSec: number;
  endSec: number;
}

export interface ExamState {
  /** Bật chế độ thi thật lúc bắt đầu lượt — client không tắt được */
  strict: boolean;
  /** Số giây đã "bỏ" khi bấm Kết thúc phần sớm (đồng hồ nhảy tới cuối chặng) */
  shiftSec: number;
  /** Câu có chỉ số < lockBefore không ghi đáp án được nữa */
  lockBefore: number;
  /** Nhóm audio (passage id) đã phát — tải lại trang không nghe lại được */
  played: string[];
}

export const EMPTY_EXAM_STATE: ExamState = { strict: false, shiftSec: 0, lockBefore: 0, played: [] };

/** Kỹ năng của một Part (enum DB `TOEIC_P3`, `VSTEP_L2`… hoặc id frontend `PART_3`, `VSTEP_LISTENING`…) */
export function stageKeyOfPart(part: string): ExamStageKey {
  if (/^(TOEIC_P|PART_)[1-4]$/.test(part)) return 'LISTENING';
  if (/^(TOEIC_P|PART_)[5-7]$/.test(part)) return 'READING';
  const m = part.match(/^VSTEP_(L|R|W|S)/);
  if (m) return ({ L: 'LISTENING', R: 'READING', W: 'WRITING', S: 'SPEAKING' } as const)[m[1] as 'L' | 'R' | 'W' | 'S'];
  return 'READING';
}

/**
 * Chia chặng theo dãy kỹ năng của từng câu (đúng thứ tự câu trong đề).
 * Đề ngắn hơn chuẩn → giờ từng chặng chia theo tỉ lệ chuẩn; phút chẵn, chặng cuối nhận phần dư (tổng = totalSec).
 */
export function planStages(exam: 'TOEIC' | 'VSTEP', totalSec: number, keys: ExamStageKey[]): StagePlan[] {
  const groups: { key: ExamStageKey; start: number; end: number }[] = [];
  keys.forEach((key, i) => {
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.end = i;
    else groups.push({ key, start: i, end: i });
  });
  const stdMin = groups.map((g) => STAGE_STD_MIN[exam][g.key] ?? 30);
  const stdTotal = stdMin.reduce((a, b) => a + b, 0);
  const total = totalSec > 0 ? totalSec : stdTotal * 60;
  let acc = 0;
  // đề đủ dài: làm tròn phút chẵn; đề rất ngắn (< 10 phút / chặng) chia theo giây — tránh chặng 0 giây / chặng cuối âm
  const byMinute = total >= groups.length * 600;
  return groups.map((g, i) => {
    const raw = (total * stdMin[i]) / stdTotal;
    const share = byMinute ? Math.round(raw / 60) * 60 : Math.round(raw);
    const seconds = i === groups.length - 1 ? Math.max(0, total - acc) : Math.max(0, Math.min(share, total - acc));
    const st: StagePlan = { key: g.key, startIndex: g.start, endIndex: g.end, seconds, startSec: acc, endSec: acc + seconds };
    acc += seconds;
    return st;
  });
}

/** Chặng đang diễn ra theo đồng hồ tổng (quá giờ chặng cuối → chặng cuối) */
export function stageIndexAt(stages: Pick<StagePlan, 'endSec'>[], clockSec: number) {
  const i = stages.findIndex((s) => clockSec < s.endSec);
  return i < 0 ? stages.length - 1 : i;
}

/** Gộp trạng thái client gửi lên vào trạng thái đã lưu — chỉ tăng, không giảm */
export function mergeExamState(prev: ExamState, incoming: Partial<ExamState> | undefined, limits: { maxShiftSec: number; questions: number }): ExamState {
  if (!incoming) return prev;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.floor(x) : 0);
  const played = new Set(prev.played);
  if (Array.isArray(incoming.played)) incoming.played.filter((x) => typeof x === 'string' && x.length <= 64).forEach((x) => played.add(x));
  return {
    strict: prev.strict,
    shiftSec: Math.min(limits.maxShiftSec, Math.max(prev.shiftSec, n(incoming.shiftSec))),
    lockBefore: Math.min(limits.questions, Math.max(prev.lockBefore, n(incoming.lockBefore))),
    played: [...played].slice(0, 500),
  };
}

/** Đồng hồ (giây) của lượt thi theo giờ máy chủ: thời gian thực đã trôi + phần đã bỏ khi kết thúc chặng sớm */
export const examClockSec = (startedAtMs: number, nowMs: number, shiftSec: number) => Math.max(0, Math.floor((nowMs - startedAtMs) / 1000)) + shiftSec;

/**
 * Câu thứ `index` còn ghi đáp án được không (đề có giờ).
 *  - hết giờ toàn bài (quá grace) → không
 *  - strict: phải trước lockBefore → không; câu thuộc chặng khác chặng hiện tại (xét cả mốc clock − grace) → không
 */
export function canWriteAnswer(o: { index: number; clockSec: number; limitSec: number; state: ExamState; stages: StagePlan[] }): boolean {
  if (o.clockSec > o.limitSec + EXAM_GRACE_SEC) return false;
  if (!o.state.strict || o.stages.length < 2) return true;
  if (o.index < o.state.lockBefore) return false;
  const st = o.stages.findIndex((s) => o.index >= s.startIndex && o.index <= s.endIndex);
  const now = stageIndexAt(o.stages, o.clockSec);
  const before = stageIndexAt(o.stages, Math.max(0, o.clockSec - EXAM_GRACE_SEC));
  return st === now || st === before;
}
