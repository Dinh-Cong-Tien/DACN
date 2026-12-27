import { describe, expect, it } from 'vitest';
import { scoreShadow } from './shadowScore';

describe('scoreShadow', () => {
  it('khớp hết → 100, bỏ qua dấu câu và hoa thường', () => {
    expect(scoreShadow('Hello. This is 6 Minute English!', 'hello this is six minute english').score).toBe(100);
  });
  it('viết tắt = dạng đầy đủ', () => {
    expect(scoreShadow("I'm Neil. And I'm Beth.", 'I am Neil and I am Beth').score).toBe(100);
  });
  it('thiếu từ → tô đỏ đúng từ, điểm theo tỉ lệ', () => {
    const r = scoreShadow('Your usual is waiting on the bar.', 'your usual waiting at the bar');
    expect(r.words.filter((w) => !w.ok).map((w) => w.raw)).toEqual(['is', 'on']);
    expect(r.score).toBe(71);
  });
  it('không nói gì → 0', () => {
    expect(scoreShadow('Right on time.', '').score).toBe(0);
  });
});
