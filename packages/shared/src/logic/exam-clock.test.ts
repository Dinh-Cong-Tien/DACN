import { describe, expect, it } from 'vitest';
import { EMPTY_EXAM_STATE, EXAM_GRACE_SEC, canWriteAnswer, examClockSec, mergeExamState, planStages, stageIndexAt, stageKeyOfPart, type ExamStageKey } from './exam-clock';

const keys = (...g: [ExamStageKey, number][]) => g.flatMap(([k, n]) => Array<ExamStageKey>(n).fill(k));

describe('planStages — chia chặng thi thật', () => {
  it('TOEIC 120 phút: Nghe 45 / Đọc 75', () => {
    const st = planStages('TOEIC', 7200, keys(['LISTENING', 100], ['READING', 100]));
    expect(st.map((s) => [s.key, s.seconds / 60, s.startIndex, s.endIndex])).toEqual([
      ['LISTENING', 45, 0, 99],
      ['READING', 75, 100, 199],
    ]);
  });
  it('VSTEP 172 phút: 40 / 60 / 60 / 12, tổng đúng bằng thời gian đề', () => {
    const st = planStages('VSTEP', 172 * 60, keys(['LISTENING', 35], ['READING', 40], ['WRITING', 2], ['SPEAKING', 3]));
    expect(st.map((s) => s.seconds / 60)).toEqual([40, 60, 60, 12]);
    expect(st[st.length - 1].endSec).toBe(172 * 60);
  });
  it('Part DB / id frontend → kỹ năng', () => {
    expect(stageKeyOfPart('TOEIC_P4')).toBe('LISTENING');
    expect(stageKeyOfPart('PART_6')).toBe('READING');
    expect(stageKeyOfPart('VSTEP_W2')).toBe('WRITING');
    expect(stageKeyOfPart('VSTEP_SPEAKING')).toBe('SPEAKING');
    expect(stageKeyOfPart('VSTEP_LISTENING')).toBe('LISTENING');
  });
});

describe('mergeExamState — chỉ tăng, không mở khoá lại', () => {
  const lim = { maxShiftSec: 7200, questions: 200 };
  it('giữ giá trị lớn hơn, hợp nhất audio đã phát, không đổi strict', () => {
    const a = mergeExamState({ ...EMPTY_EXAM_STATE, strict: true, lockBefore: 50, shiftSec: 300, played: ['p1'] }, { strict: false, lockBefore: 10, shiftSec: 0, played: ['p2'] }, lim);
    expect(a).toEqual({ strict: true, shiftSec: 300, lockBefore: 50, played: ['p1', 'p2'] });
  });
  it('chặn giá trị vô lý', () => {
    const a = mergeExamState(EMPTY_EXAM_STATE, { lockBefore: 99999, shiftSec: 1e9, played: ['x'.repeat(100)] }, lim);
    expect(a.lockBefore).toBe(200);
    expect(a.shiftSec).toBe(7200);
    expect(a.played).toEqual([]);
  });
});

describe('canWriteAnswer — máy chủ quyết định câu nào còn ghi được', () => {
  const stages = planStages('TOEIC', 7200, keys(['LISTENING', 100], ['READING', 100]));
  const strict = { ...EMPTY_EXAM_STATE, strict: true };
  it('hết giờ toàn bài (quá gia hạn) → không ghi được', () => {
    expect(canWriteAnswer({ index: 150, clockSec: 7200 + EXAM_GRACE_SEC, limitSec: 7200, state: EMPTY_EXAM_STATE, stages })).toBe(true);
    expect(canWriteAnswer({ index: 150, clockSec: 7200 + EXAM_GRACE_SEC + 1, limitSec: 7200, state: EMPTY_EXAM_STATE, stages })).toBe(false);
  });
  it('không strict: trong giờ ghi câu nào cũng được', () => {
    expect(canWriteAnswer({ index: 5, clockSec: 6000, limitSec: 7200, state: EMPTY_EXAM_STATE, stages })).toBe(true);
  });
  it('strict: câu Nghe chỉ ghi trong giờ Nghe (+ gia hạn tự lưu); không ghi trước câu Đọc khi còn ở phần Nghe', () => {
    expect(canWriteAnswer({ index: 5, clockSec: 2700 + 10, limitSec: 7200, state: strict, stages })).toBe(true);
    expect(canWriteAnswer({ index: 5, clockSec: 2700 + EXAM_GRACE_SEC + 1, limitSec: 7200, state: strict, stages })).toBe(false);
    expect(canWriteAnswer({ index: 150, clockSec: 600, limitSec: 7200, state: strict, stages })).toBe(false);
  });
  it('strict: câu trước lockBefore bị khoá', () => {
    expect(canWriteAnswer({ index: 10, clockSec: 600, limitSec: 7200, state: { ...strict, lockBefore: 20 }, stages })).toBe(false);
    expect(canWriteAnswer({ index: 25, clockSec: 600, limitSec: 7200, state: { ...strict, lockBefore: 20 }, stages })).toBe(true);
  });
  it('đồng hồ = thời gian thực + phần bỏ khi kết thúc chặng sớm', () => {
    expect(examClockSec(0, 90_500, 0)).toBe(90);
    expect(examClockSec(0, 90_500, 600)).toBe(690);
    expect(stageIndexAt(stages, examClockSec(0, 1000_000, 2700))).toBe(1);
  });
});

describe('planStages — đề rất ngắn', () => {
  it('không có chặng 0 giây / âm, tổng đúng bằng giờ đề', () => {
    for (const total of [120, 150, 300]) {
      const st = planStages('VSTEP', total, ['LISTENING', 'READING', 'WRITING', 'SPEAKING']);
      expect(st.every((x) => x.seconds > 0)).toBe(true);
      expect(st.reduce((a, x) => a + x.seconds, 0)).toBe(total);
    }
  });
});

describe('canWriteAnswer — đáp án gửi cùng lúc nâng lockBefore', () => {
  it('lọc theo trạng thái đã lưu: câu 0 vẫn ghi được dù request kèm lockBefore = 1', () => {
    const stages = planStages('TOEIC', 7200, ['LISTENING', 'LISTENING', 'READING', 'READING']);
    const saved = { ...EMPTY_EXAM_STATE, strict: true, lockBefore: 0 };
    expect(canWriteAnswer({ index: 0, clockSec: 10, limitSec: 7200, state: saved, stages })).toBe(true);
    const merged = mergeExamState(saved, { lockBefore: 1 }, { maxShiftSec: 7200, questions: 4 });
    expect(merged.lockBefore).toBe(1);
    expect(canWriteAnswer({ index: 0, clockSec: 10, limitSec: 7200, state: merged, stages })).toBe(false);
  });
});
