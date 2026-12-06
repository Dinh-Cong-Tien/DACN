import { describe, expect, it } from 'vitest';
import { analyzeItems, pearson, type ItemResponse } from './item-analysis';

const meta = (questionId: string, correctKey: string) => ({ questionId, no: 1, stem: '', part: 'P5', correctKey, options: ['A', 'B', 'C', 'D'] });

describe('item analysis', () => {
  it('pearson: hằng số → null; tương quan hoàn hảo → 1', () => {
    expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull();
    expect(pearson([0, 1], [0, 1])).toBeCloseTo(1);
  });

  it('câu phân biệt tốt (nhóm giỏi đúng) có D > 0, câu đánh đố nhóm giỏi có D < 0 + cờ', () => {
    // 10 lượt; câu q1..q3 đo năng lực, q4 "ngược" (người yếu đúng, người giỏi chọn B)
    const res: ItemResponse[] = [];
    for (let i = 0; i < 10; i++) {
      const strong = i < 5;
      for (const q of ['q1', 'q2', 'q3']) res.push({ attemptId: `a${i}`, questionId: q, key: strong ? 'A' : 'C', correct: strong });
      res.push({ attemptId: `a${i}`, questionId: 'q4', key: strong ? 'B' : 'A', correct: !strong });
    }
    const r = analyzeItems([meta('q1', 'A'), meta('q2', 'A'), meta('q3', 'A'), meta('q4', 'A')], res);
    expect(r.attempts).toBe(10);
    const q1 = r.items[0];
    expect(q1.correctRate).toBe(0.5);
    expect(q1.discrimination!).toBeGreaterThan(0.9);
    const q4 = r.items[3];
    expect(q4.discrimination!).toBeLessThan(0);
    expect(q4.flags).toContain('NEG_DISC');
    expect(q4.flags).toContain('DISTRACTOR_TOP');
    // phương án D không ai chọn
    expect(q1.flags).toContain('DEAD_DISTRACTOR');
    expect(q1.distribution.find((d) => d.key === 'A')).toMatchObject({ count: 5, pct: 0.5, top: 1, bottom: 0, isKey: true });
  });

  it('bỏ trống tính sai; ít lượt không gắn cờ', () => {
    const r = analyzeItems([meta('q1', 'A')], [{ attemptId: 'a1', questionId: 'q1', key: null, correct: false }]);
    expect(r.items[0]).toMatchObject({ n: 1, blank: 1, correctRate: 0, discrimination: null, flags: [] });
  });
});
