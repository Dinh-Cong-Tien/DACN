/** Test công thức độ thành thạo chủ điểm. Chạy: cd backend && npx vitest run */
import { describe, expect, it } from 'vitest';
import { masteryOf } from './tag-mastery';

describe('masteryOf', () => {
  it('chưa làm câu nào = 0', () => expect(masteryOf(0, 0)).toBe(0));
  it('1 câu đúng chưa đủ tin cậy', () => expect(masteryOf(1, 1)).toBeCloseTo(0.067, 2));
  it('10/10 đúng ≈ 92%', () => expect(masteryOf(10, 10)).toBeCloseTo(0.917, 2));
  it('8/10 ≈ 75%', () => expect(masteryOf(8, 10)).toBeCloseTo(0.75, 2));
  it('làm nhiều mà sai nhiều thì thấp', () => expect(masteryOf(5, 40)).toBeLessThan(0.15));
  it('không vượt 1', () => expect(masteryOf(1000, 1000)).toBeLessThanOrEqual(1));
});
