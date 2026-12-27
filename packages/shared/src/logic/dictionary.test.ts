import { describe, expect, it } from 'vitest';
import { isVietnameseQuery, lemmasOf, normalizeLookup, rankCorrections } from './dictionary';

describe('lemmasOf', () => {
  it('trả dạng gốc thường gặp', () => {
    expect(lemmasOf('elevators')).toContain('elevator');
    expect(lemmasOf('studied')).toContain('study');
    expect(lemmasOf('scheduled')).toContain('schedule');
    expect(lemmasOf('running')).toContain('run');
    expect(lemmasOf('went')).toContain('go');
    expect(lemmasOf('bought')).toContain('buy');
    expect(lemmasOf('happier')).toContain('happy');
    expect(lemmasOf('Accomplished')[0]).toBe('accomplished');
  });
});

describe('rankCorrections', () => {
  const C = (word: string, extra: Partial<{ similarity: number; soundsLike: boolean; frequency: number }> = {}) => ({ word, ...extra });
  it('sửa lỗi gõ đảo chữ / thiếu chữ', () => {
    expect(rankCorrections('recieve', [C('retrieve'), C('receive'), C('recipe')])[0].word).toBe('receive');
    expect(rankCorrections('acomodate', [C('accommodate', { soundsLike: true }), C('accumulate')])[0].word).toBe('accommodate');
    expect(rankCorrections('fone', [C('fine', { soundsLike: true }), C('phone', { soundsLike: true })])[0].word).toBe('phone');
    expect(rankCorrections('adress', [C('address'), C('dress')])[0].word).toBe('address');
    expect(rankCorrections('enviroment', [C('environment'), C('enrollment')])[0].word).toBe('environment');
  });
  it('loại ứng viên quá xa', () => {
    expect(rankCorrections('cat', [C('catalog'), C('category')])).toHaveLength(0);
  });
  it('ưu tiên từ thông dụng khi ngang nhau', () => {
    expect(rankCorrections('bok', [C('bog'), C('book', { frequency: 20 })])[0].word).toBe('book');
  });
});

describe('helpers', () => {
  it('nhận diện tiếng Việt và chuẩn hoá', () => {
    expect(isVietnameseQuery('thành tựu')).toBe(true);
    expect(isVietnameseQuery('achievement')).toBe(false);
    expect(normalizeLookup('  "Accomplish!" ')).toBe('accomplish');
  });
});
