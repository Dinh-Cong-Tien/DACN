import { describe, expect, it } from 'vitest';
import { normalizeSegments } from './shadowing';

describe('normalizeSegments', () => {
  it('sắp theo thời gian, bỏ câu rỗng / không có chữ, đánh lại index', () => {
    const out = normalizeSegments([
      { start: 5, end: 7, text: 'Second one.', vi: 'Câu hai.' },
      { start: 1, end: 3, text: '  Hello   there. ', vi: 'Xin chào.' },
      { start: 4, end: 4.5, text: '♪ ♪', vi: '' },
      { start: 8, end: 9, text: '', vi: 'x' },
    ]);
    expect(out.map((s) => s.text)).toEqual(['Hello there.', 'Second one.']);
    expect(out.map((s) => s.index)).toEqual([0, 1]);
    expect(out[0]).toMatchObject({ startMs: 1000, endMs: 3000, textVi: 'Xin chào.' });
  });

  it('end ≤ start → tối thiểu 0.6s nhưng không chồng câu sau', () => {
    const out = normalizeSegments([
      { start: 2, end: 1, text: 'Too short.', vi: '' },
      { start: 2.3, end: 4, text: 'Next.', vi: '' },
      { start: 10, end: 10, text: 'Last.', vi: '' },
    ]);
    expect(out[0]).toMatchObject({ startMs: 2000, endMs: 2300, textVi: undefined });
    expect(out[2]).toMatchObject({ startMs: 10000, endMs: 10600 });
  });
});
