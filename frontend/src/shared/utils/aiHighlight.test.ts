/** Test đánh dấu lỗi AI trong bài. Chạy: cd frontend && npx vitest run */
import { describe, expect, it } from 'vitest';
import { segmentErrors } from './aiHighlight';

const E = (quote: string) => ({ quote, correction: 'x', type: 'GRAMMAR', explanation: '' });

describe('Đánh dấu lỗi trong bài (segmentErrors)', () => {
  it('tách bài thành đoạn thường / đoạn lỗi theo thứ tự xuất hiện, đánh số', () => {
    const s = segmentErrors('He go to school and she like music.', [E('she like'), E('He go')]);
    expect(s.map((x) => [x.text, x.n ?? null])).toEqual([
      ['He go', 1],
      [' to school and ', null],
      ['she like', 2],
      [' music.', null],
    ]);
  });
  it('không phân biệt hoa thường, khoảng trắng; ghép lại đúng nguyên văn', () => {
    const text = 'I   Has a dog.\nIt are cute.';
    const s = segmentErrors(text, [E('i has'), E('it are')]);
    expect(s.map((x) => x.text).join('')).toBe(text);
    expect(s.filter((x) => x.error)).toHaveLength(2);
  });
  it('đoạn trích không có trong bài / chồng lên nhau / ký tự regex → bỏ qua, không lỗi', () => {
    const s = segmentErrors('Price is $5 (cheap).', [E('not here'), E('$5 (cheap)'), E('5 (ch')]);
    expect(s.filter((x) => x.error).map((x) => x.text)).toEqual(['$5 (cheap)']);
  });
  it('cùng một đoạn lặp lại → mỗi lỗi đánh dấu một lần xuất hiện khác nhau', () => {
    const s = segmentErrors('a peoples, a peoples', [E('peoples'), E('peoples')]);
    expect(s.filter((x) => x.error)).toHaveLength(2);
  });
});
