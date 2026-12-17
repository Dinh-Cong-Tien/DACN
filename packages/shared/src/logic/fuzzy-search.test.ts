import { describe, expect, it } from 'vitest';
import { editDistance, foldText, fuzzyFilter, fuzzyMatch, fuzzyScore, fuzzySearch, suggestSimilar } from './fuzzy-search';

describe('foldText', () => {
  it('bỏ dấu tiếng Việt, đ → d, chữ thường, gộp khoảng trắng', () => {
    expect(foldText('  Nguyễn   ĐÌNH  Công ')).toBe('nguyen dinh cong');
    expect(foldText('Học viên mới')).toBe('hoc vien moi');
  });
});

describe('editDistance', () => {
  it('thêm / bớt / thay / đảo chỗ = 1 lỗi', () => {
    expect(editDistance('receive', 'recieve')).toBe(1);
    expect(editDistance('adress', 'address')).toBe(1);
    expect(editDistance('meating', 'meeting')).toBe(1);
    expect(editDistance('toiec', 'toeic')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
  it('dừng sớm khi vượt ngưỡng', () => {
    expect(editDistance('abcdefgh', 'zzzzzzzz', 2)).toBe(3);
  });
});

describe('fuzzyScore / fuzzyMatch', () => {
  it('khớp đúng (kể cả không dấu) = 1', () => {
    expect(fuzzyScore('nguyen van', 'Nguyễn Văn An')).toBe(1);
    expect(fuzzyScore('de thi thu', 'Đề thi thử VSTEP B1')).toBe(1);
    expect(fuzzyScore('vstep thu', 'Đề thi thử VSTEP B1')).toBe(1);
  });
  it('gõ sai 1–2 ký tự vẫn ra (điểm < 1)', () => {
    for (const [q, t] of [
      ['recieve', 'receive'],
      ['enviroment', 'Environment protection'],
      ['bussiness', 'Business English'],
      ['toiec', 'TOEIC Full Test 1'],
      ['acomodation', 'accommodation'],
      ['grammer', 'Grammar basics'],
      ['nguyn van', 'Nguyễn Văn An'],
    ]) {
      const s = fuzzyScore(q, t);
      expect(s, `${q} ~ ${t}`).toBeGreaterThan(0);
      expect(s).toBeLessThan(1);
    }
  });
  it('đang gõ dở có lỗi vẫn khớp đầu từ', () => {
    expect(fuzzyMatch('acommodat', 'accommodation')).toBe(true); // thiếu 1 chữ c, chưa gõ hết từ
    expect(fuzzyMatch('enviornme', 'environment')).toBe(true); // đảo chữ, chưa gõ hết từ
    expect(fuzzyMatch('recieve', 'relieved')).toBe(false); // từ ngắn: không đoán theo đầu từ
  });
  it('không ra kết quả rác', () => {
    expect(fuzzyMatch('cat', 'cut the paper')).toBe(false); // từ ≤ 3 chữ phải đúng
    expect(fuzzyMatch('xyzqw', 'environment')).toBe(false);
    expect(fuzzyMatch('meeting', 'marketing plan')).toBe(false);
    expect(fuzzyMatch('recieve letter', 'receive the parcel')).toBe(false); // mọi từ khoá đều phải khớp
  });
});

describe('fuzzySearch', () => {
  const words = ['meeting', 'meet', 'melting', 'receive', 'recipe', 'environment'];
  it('có kết quả đúng → chỉ trả kết quả đúng, giữ thứ tự gốc', () => {
    expect(fuzzySearch(words, 'meet', (w) => w)).toEqual({ items: ['meeting', 'meet'], fuzzy: false });
  });
  it('không có kết quả đúng → kết quả gần đúng, giống nhất trước', () => {
    const r = fuzzySearch(words, 'meating', (w) => w);
    expect(r.fuzzy).toBe(true);
    expect(r.items[0]).toBe('meeting');
    expect(r.items).toContain('melting');
    expect(fuzzyFilter(words, 'recieve', (w) => w)).toEqual(['receive']);
  });
  it('từ khoá rỗng → giữ nguyên danh sách', () => {
    expect(fuzzyFilter(words, '  ', (w) => w)).toEqual(words);
  });
});

describe('suggestSimilar', () => {
  it('gợi ý "có phải bạn muốn tìm"', () => {
    expect(suggestSimilar('enviroment', ['environment', 'environmental', 'government'])).toEqual(['environment', 'environmental']);
    expect(suggestSimilar('receive', ['receive'])).toEqual([]);
  });
});
