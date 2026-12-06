/**
 * Chế độ thi thật: chia đề thành các chặng theo kỹ năng, mỗi chặng có giờ riêng, hết giờ / bấm kết thúc thì khoá chặng.
 *   TOEIC L&R: Nghe (Part 1–4) 45 phút · Đọc (Part 5–7) 75 phút
 *   VSTEP:     Nghe 40 · Đọc 60 · Viết 60 · Nói 12 phút
 * Đề ngắn hơn chuẩn (mini test) → giờ từng chặng chia theo tỉ lệ chuẩn trên tổng thời gian của đề.
 * Đồng hồ chặng suy ra từ đồng hồ tổng (clock): chặng i chiếm [startSec, endSec) → chỉ cần lưu 1 con số để làm tiếp.
 * Hàm thuần — không phụ thuộc React.
 */
import { planStages, type ExamStageKey, type IMockTest } from '@toeic-vstep/shared';

export type StageKey = ExamStageKey;
export interface ExamStage {
  key: StageKey;
  label: string;
  /** chỉ số câu đầu / cuối (trong danh sách câu phẳng của đề) */
  startIndex: number;
  endIndex: number;
  questions: number;
  seconds: number;
  startSec: number;
  endSec: number;
  /** Nghe: không quay lại nhóm câu đã qua (audio chỉ phát 1 lần, như thi trên máy) */
  noBack: boolean;
  directions: string[];
}

const LABEL: Record<StageKey, string> = { LISTENING: 'Nghe', READING: 'Đọc', WRITING: 'Viết', SPEAKING: 'Nói' };
const DIRECTIONS: Record<StageKey, string[]> = {
  LISTENING: ['Mỗi đoạn audio chỉ phát một lần, không tua hay nghe lại.', 'Phát xong có vài giây để trả lời rồi tự chuyển nhóm câu tiếp theo.', 'Không quay lại được nhóm câu đã qua — chọn đáp án ngay khi nghe.'],
  READING: ['Làm theo thứ tự bất kỳ trong phần Đọc, đánh dấu câu cần xem lại.', 'Hết giờ phần này hệ thống tự chuyển sang phần tiếp theo.', 'Đã sang phần sau thì không quay lại được.'],
  WRITING: ['Có bộ đếm số từ; bài được lưu tự động.', 'Phân bổ thời gian hợp lý giữa các task (task sau thường nhiều điểm hơn).', 'Hết giờ phần này bài viết được nộp như hiện có.'],
  SPEAKING: ['Cần micro; cho phép trình duyệt ghi âm khi được hỏi.', 'Mỗi phần nói có thời gian chuẩn bị và thời gian nói riêng.', 'Bài ghi âm được lưu ngay sau khi dừng.'],
};

/** id section dạng `${testId}-PART_3` / `${testId}-VSTEP_READING` → kỹ năng */
export function stageKeyOf(section: { id: string; skillType?: string }): StageKey {
  const part = section.id.match(/(PART_\d|VSTEP_[A-Z]+)$/)?.[1] ?? '';
  if (/^PART_[1-4]$/.test(part)) return 'LISTENING';
  if (/^PART_[5-7]$/.test(part)) return 'READING';
  if (part.startsWith('VSTEP_')) return part.slice(6) as StageKey;
  const s = section.skillType ?? '';
  return s === 'LISTENING' || s === 'WRITING' || s === 'SPEAKING' ? s : 'READING';
}

export function buildStages(test: Pick<IMockTest, 'examType' | 'durationMinutes' | 'sections'>): ExamStage[] {
  // Cùng hàm chia chặng với máy chủ (planStages) → giờ từng chặng trên màn hình khớp đúng mốc máy chủ khoá câu
  const keys = test.sections.flatMap((s) => Array<StageKey>(s.questions.length).fill(stageKeyOf(s)));
  return planStages(test.examType === 'VSTEP' ? 'VSTEP' : 'TOEIC', Math.max(0, test.durationMinutes) * 60, keys).map((p) => ({
    ...p,
    label: LABEL[p.key],
    questions: p.endIndex - p.startIndex + 1,
    noBack: p.key === 'LISTENING',
    directions: DIRECTIONS[p.key],
  }));
}

/** Chặng đang diễn ra theo đồng hồ tổng (đã hết giờ chặng cuối → chặng cuối) */
export const stageAt = (stages: ExamStage[], clockSec: number) => {
  const i = stages.findIndex((s) => clockSec < s.endSec);
  return i < 0 ? stages.length - 1 : i;
};

/** Chặng chứa câu thứ `index` */
export const stageOfQuestion = (stages: ExamStage[], index: number) => stages.findIndex((s) => index >= s.startIndex && index <= s.endIndex);
