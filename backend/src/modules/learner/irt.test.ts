import { describe, expect, it } from 'vitest';
import { eap, expectedPct, pickNearest } from './irt';

describe('IRT / EAP', () => {
  it('không có câu → θ = prior, SE = 1', () => {
    const r = eap([]);
    expect(r.theta).toBeCloseTo(0, 2);
    expect(r.se).toBeCloseTo(1, 1);
  });
  it('đúng hết / sai hết vẫn hữu hạn và đối xứng', () => {
    const items = Array.from({ length: 10 }, () => ({ b: 0 }));
    const hi = eap(items.map((i) => ({ ...i, correct: true })));
    const lo = eap(items.map((i) => ({ ...i, correct: false })));
    expect(hi.theta).toBeGreaterThan(1);
    expect(hi.theta).toBeLessThan(4);
    expect(lo.theta).toBeCloseTo(-hi.theta, 2);
  });
  it('làm đúng câu khó → θ cao hơn làm đúng câu dễ; càng nhiều câu SE càng nhỏ', () => {
    const easy = eap([{ b: -2, correct: true }, { b: -2, correct: false }]);
    const hard = eap([{ b: 2, correct: true }, { b: 2, correct: false }]);
    expect(hard.theta).toBeGreaterThan(easy.theta);
    const many = eap(Array.from({ length: 30 }, (_, i) => ({ b: 0, correct: i % 2 === 0 })));
    expect(many.se).toBeLessThan(easy.se);
  });
  it('expectedPct đơn điệu, θ=0 → 50%', () => {
    expect(expectedPct(0)).toBeCloseTo(0.5);
    expect(expectedPct(1)).toBeGreaterThan(expectedPct(0));
  });
  it('pickNearest chọn trong nhóm gần θ', () => {
    const pool = [-3, -2, -1, 0, 1, 2, 3].map((b) => ({ b }));
    const got = pickNearest(pool, 2, 1, () => 0);
    expect([1, 2, 3]).toContain(got[0].b);
  });
});

describe('Điểm dự đoán từ θ khi luyện thích ứng (~70% đúng)', () => {
  // bộ chọn câu cho câu có b ≈ θ − 0,85 → ai cũng đúng ~70%; % thô không phân biệt được trình độ
  const sim = (theta: number) =>
    Array.from({ length: 100 }, (_, i) => ({ b: theta - 0.847 + ((i % 5) - 2) * 0.1, correct: i % 10 < 7 }));
  it('% thô như nhau nhưng θ phân biệt người yếu / khá', () => {
    const weak = expectedPct(eap(sim(-1)).theta);
    const strong = expectedPct(eap(sim(1.5)).theta);
    expect(strong - weak).toBeGreaterThan(0.35);
    expect(weak).toBeLessThan(0.4);
    expect(strong).toBeGreaterThan(0.7);
  });
});
