/** Test chia chặng chế độ thi thật. Chạy: cd frontend && npx vitest run */
import { describe, expect, it } from 'vitest';
import { buildStages, stageAt, stageKeyOf, stageOfQuestion } from './examStages';

const sec = (part: string, n: number) => ({ id: `t-${part}`, name: part, skillType: 'READING' as never, orderIndex: 0, questions: Array.from({ length: n }, (_, i) => ({ id: `${part}-${i}` })) as never[] });

describe('Chế độ thi thật — chia chặng (buildStages)', () => {
  it('TOEIC full 120 phút: Nghe Part 1–4 = 45 phút, Đọc Part 5–7 = 75 phút', () => {
    const st = buildStages({ examType: 'TOEIC', durationMinutes: 120, sections: [sec('PART_1', 6), sec('PART_2', 25), sec('PART_3', 39), sec('PART_4', 30), sec('PART_5', 30), sec('PART_6', 16), sec('PART_7', 54)] });
    expect(st.map((s) => [s.key, s.seconds / 60, s.startIndex, s.endIndex])).toEqual([
      ['LISTENING', 45, 0, 99],
      ['READING', 75, 100, 199],
    ]);
    expect(st[0].noBack).toBe(true);
    expect(st[1].noBack).toBe(false);
  });
  it('VSTEP: 4 chặng 40 / 60 / 60 / 12 phút', () => {
    const st = buildStages({ examType: 'VSTEP', durationMinutes: 172, sections: [sec('VSTEP_LISTENING', 35), sec('VSTEP_READING', 40), sec('VSTEP_WRITING', 2), sec('VSTEP_SPEAKING', 3)] });
    expect(st.map((s) => s.seconds / 60)).toEqual([40, 60, 60, 12]);
    expect(st.at(-1)!.endSec).toBe(172 * 60);
  });
  it('đề mini 60 phút → chia theo tỉ lệ chuẩn, tổng đúng bằng thời gian đề', () => {
    const st = buildStages({ examType: 'TOEIC', durationMinutes: 60, sections: [sec('PART_1', 3), sec('PART_5', 10)] });
    expect(st.map((s) => s.seconds / 60)).toEqual([23, 37]);
    expect(st.at(-1)!.endSec).toBe(3600);
  });
  it('đồng hồ tổng → chặng hiện tại; câu → chặng', () => {
    const st = buildStages({ examType: 'TOEIC', durationMinutes: 120, sections: [sec('PART_2', 10), sec('PART_7', 10)] });
    expect(stageAt(st, 0)).toBe(0);
    expect(stageAt(st, 45 * 60 - 1)).toBe(0);
    expect(stageAt(st, 45 * 60)).toBe(1);
    expect(stageAt(st, 999999)).toBe(1);
    expect(stageOfQuestion(st, 12)).toBe(1);
  });
  it('nhận kỹ năng từ id section', () => {
    expect(stageKeyOf({ id: 'abc-PART_4' })).toBe('LISTENING');
    expect(stageKeyOf({ id: 'abc-PART_6' })).toBe('READING');
    expect(stageKeyOf({ id: 'abc-VSTEP_WRITING' })).toBe('WRITING');
  });
});
