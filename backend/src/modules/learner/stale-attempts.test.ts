import { describe, expect, it } from 'vitest';
import { staleStudySeconds } from './stale-attempts';

const T0 = new Date('2026-12-09T10:00:00Z');
const at = (min: number) => new Date(T0.getTime() + min * 60_000);

describe('staleStudySeconds', () => {
  it('tổng thời gian từng câu, mỗi câu tối đa 3 phút', () => {
    // 3 câu: 30s, 60s, 20 phút (để tab mở rồi đi chỗ khác) → 30 + 60 + 180
    expect(staleStudySeconds({ answerMs: [30_000, 60_000, 1_200_000], savedSec: 0, startedAt: T0, lastAnsweredAt: at(30) })).toBe(270);
  });
  it('không vượt khoảng từ lúc mở phiên tới câu cuối', () => {
    expect(staleStudySeconds({ answerMs: [120_000, 120_000, 120_000], savedSec: 0, startedAt: T0, lastAnsweredAt: at(4) })).toBe(240);
  });
  it('ưu tiên thời gian học thực client đã lưu (≤ 3 phút × số câu)', () => {
    expect(staleStudySeconds({ answerMs: [20_000, 20_000], savedSec: 200, startedAt: T0, lastAnsweredAt: at(10) })).toBe(200);
    expect(staleStudySeconds({ answerMs: [0, 0], savedSec: 5000, startedAt: T0, lastAnsweredAt: at(60) })).toBe(360);
  });
  it('không có dữ liệu thời gian → ~40 giây / câu', () => {
    expect(staleStudySeconds({ answerMs: [0, 0, 0], savedSec: 0, startedAt: T0, lastAnsweredAt: at(10) })).toBe(120);
  });
});
