import { describe, expect, it } from 'vitest';
import { BLANK, BLANK_SPLIT, blankNo, isVietnamese, parseQuestionTranslation, splitSentences } from './ReadingTools';

describe('splitSentences', () => {
  it('ghép lại ra đúng dòng gốc', () => {
    const line = 'Your subscription has now been switched. For your records, below is a summary! Is it OK? Yes.';
    expect(splitSentences(line).join('')).toBe(line);
    expect(splitSentences(line)).toHaveLength(4);
  });
  it('không cắt sau chữ viết tắt / giờ / chữ thường', () => {
    expect(splitSentences('Dear Mr. Prieto, thank you. We open at 9 a.m. tomorrow.')).toEqual(['Dear Mr. Prieto, thank you. ', 'We open at 9 a.m. tomorrow.']);
    expect(splitSentences('It costs $89.50 per month. Call ext. 240 today.')).toEqual(['It costs $89.50 per month. ', 'Call ext. 240 today.']);
    expect(splitSentences('Contact Harvest Box Co. for details.')).toEqual(['Contact Harvest Box Co. for details.']);
  });
  it('giữ dấu ngoặc kép sau dấu chấm trong câu trước', () => {
    expect(splitSentences('He said "Great job." Then he left.')).toEqual(['He said "Great job." ', 'Then he left.']);
  });
  it('chỗ trống Part 6 nằm trong câu', () => {
    expect(splitSentences('Mr. Delaney -- (132) -- as the Head. Based on many campaigns, he will lead.')).toHaveLength(2);
  });
});

describe('parseQuestionTranslation', () => {
  it('tách câu hỏi và phương án', () => {
    const r = parseQuestionTranslation('Bà Okafor nhiều khả năng làm nghề gì?\n\nA. Lợp mái\n\nB. Cấp thoát nước\n\nC. Điện\n\nD. Kỹ thuật', ['A', 'B', 'C', 'D']);
    expect(r.stem).toBe('Bà Okafor nhiều khả năng làm nghề gì?');
    expect(r.options).toEqual({ A: 'Lợp mái', B: 'Cấp thoát nước', C: 'Điện', D: 'Kỹ thuật' });
  });
  it('rỗng → không có gì', () => expect(parseQuestionTranslation(null, ['A'])).toEqual({ options: {} }));
});

describe('chỗ trống Part 6', () => {
  it('nhận cả "-- (131) --" và "------- (131)"', () => {
    const t = 'He is a respected ------- (131) in the field. Mr. Lee -- (132) -- as Head.';
    expect(t.split(BLANK_SPLIT).filter((_, i) => i % 2 === 1).map(blankNo)).toEqual(['131', '132']);
    expect(t.replace(BLANK, '___')).toBe('He is a respected ___ in the field. Mr. Lee ___ as Head.');
  });
});

describe('isVietnamese', () => {
  it('nhận câu tiếng Việt, bỏ qua tiếng Anh', () => {
    expect(isVietnamese('Chọn đáp án đúng cho chỗ trống -- (1) --.')).toBe(true);
    expect(isVietnamese('The flight arrives in Tokyo in three hours.')).toBe(false);
    expect(isVietnamese('Café prices rose.')).toBe(false);
  });
});
