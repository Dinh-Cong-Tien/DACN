import { describe, expect, it } from 'vitest';
import { fromSm2, fsrsPreview, fsrsReview, gradeFromQuality, intervalFor, newFsrsCard, retrievability } from './fsrs';

const T0 = new Date('2026-01-01T08:00:00Z');
const days = (n: number) => new Date(T0.getTime() + n * 86_400_000);

describe('FSRS-5', () => {
  it('R(S, S) = 90% và giảm dần theo thời gian', () => {
    expect(retrievability(10, 10)).toBeCloseTo(0.9, 3);
    expect(retrievability(0, 10)).toBe(1);
    expect(retrievability(30, 10)).toBeLessThan(retrievability(10, 10));
  });

  it('khoảng ôn ≈ S khi mức giữ nhớ 90%; giữ nhớ cao hơn → ôn dày hơn', () => {
    expect(intervalFor(10)).toBe(10);
    expect(intervalFor(10, { retention: 0.95 })).toBeLessThan(10);
    expect(intervalFor(0.2)).toBe(1);
  });

  it('thẻ mới: Quên < Khó < Nhớ < Dễ, Quên → ôn lại ngày mai', () => {
    const [again, hard, good, easy] = fsrsPreview(newFsrsCard(), T0);
    expect(again).toBe(1);
    expect(hard).toBeLessThanOrEqual(good);
    expect(good).toBeLessThan(easy);
    const r = fsrsReview(newFsrsCard(), 3, T0);
    expect(r.state).toBe(2);
    expect(r.reps).toBe(1);
    expect(r.due.getTime()).toBe(T0.getTime() + r.intervalDays * 86_400_000);
  });

  it('nhớ liên tiếp → khoảng ôn tăng dần', () => {
    let c = fsrsReview(newFsrsCard(), 3, T0);
    const gaps = [c.intervalDays];
    let t = T0;
    for (let i = 0; i < 4; i++) {
      t = new Date(t.getTime() + c.intervalDays * 86_400_000);
      c = fsrsReview(c, 3, t);
      gaps.push(c.intervalDays);
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });

  it('quên thẻ đã thuộc: S giảm nhưng không về 0, tính 1 lần quên, trạng thái học lại', () => {
    let c = fsrsReview(newFsrsCard(), 4, T0);
    c = fsrsReview(c, 3, days(c.intervalDays));
    const before = c.stability;
    const f = fsrsReview(c, 1, days(60));
    expect(f.stability).toBeLessThan(before);
    expect(f.stability).toBeGreaterThan(0);
    expect(f.lapses).toBe(1);
    expect(f.state).toBe(3);
    expect(f.intervalDays).toBe(1);
  });

  it('ôn trễ mà vẫn nhớ → S tăng nhiều hơn ôn đúng hạn', () => {
    const c = fsrsReview(newFsrsCard(), 3, T0);
    const onTime = fsrsReview(c, 3, days(c.intervalDays));
    const late = fsrsReview(c, 3, days(c.intervalDays * 3));
    expect(late.stability).toBeGreaterThan(onTime.stability);
  });

  it('độ khó: chọn Khó làm D tăng, Dễ làm D giảm, luôn trong 1–10', () => {
    const c = fsrsReview(newFsrsCard(), 3, T0);
    expect(fsrsReview(c, 2, days(5)).difficulty).toBeGreaterThan(c.difficulty);
    expect(fsrsReview(c, 4, days(5)).difficulty).toBeLessThan(c.difficulty);
    let x = c;
    for (let i = 0; i < 30; i++) x = fsrsReview(x, 1, days(i + 2));
    expect(x.difficulty).toBeLessThanOrEqual(10);
    expect(x.difficulty).toBeGreaterThanOrEqual(1);
  });

  it('chuyển từ SM-2 giữ tiến độ (S ≈ khoảng ôn cũ)', () => {
    const c = fromSm2({ intervalDays: 15, easeFactor: 2.5, repetitions: 4, lapses: 1 });
    expect(c.stability).toBe(15);
    expect(c.difficulty).toBeCloseTo(5, 5);
    expect(c.state).toBe(2);
    expect(fromSm2({ intervalDays: 0, easeFactor: 2.5, repetitions: 0, lapses: 0 }).state).toBe(0);
    expect(fromSm2({ intervalDays: 6, easeFactor: 1.3, repetitions: 2, lapses: 0 }).difficulty).toBeGreaterThan(8);
  });

  it('chất lượng SM-2 → điểm FSRS', () => {
    expect([0, 1, 2, 3, 4, 5].map(gradeFromQuality)).toEqual([1, 1, 1, 2, 3, 4]);
  });
});
