import { describe, expect, it } from 'vitest';
import { parseExplanation } from '@/engines/exam/ExplanationText';

describe('parseExplanation', () => {
  it('tách các bước của lời giải Part 5', () => {
    const b = parseExplanation('Bước 1: Xác định dạng câu hỏi\nGiới từ.\nBước 2: Phân tích câu\nDo đó loại A, B, C.\nBước 3: Chọn đáp án\nChọn "by".\nCấu trúc cần nhớ: by bicycle (bằng xe đạp).');
    expect(b.map((x) => x.kind)).toEqual(['step', 'step', 'step', 'tip']);
    expect(b[0]).toMatchObject({ n: '1', title: 'Xác định dạng câu hỏi', body: ['Giới từ.'] });
  });
  it('trích script + bản dịch + paraphrase (Part 3)', () => {
    const b = parseExplanation('Script: "I\'m very pleased with how our paints sold." (tôi rất hài lòng.)\nParaphrase: our own-brand paints (dòng sơn) = Paint manufacturing (Ngành sản xuất sơn).');
    expect(b[0]).toMatchObject({ kind: 'quote', label: 'Script', en: "I'm very pleased with how our paints sold.", vi: 'tôi rất hài lòng.' });
    expect(b[1]).toMatchObject({ kind: 'para', pairs: [['our own-brand paints (dòng sơn)', 'Paint manufacturing (Ngành sản xuất sơn).']] });
  });
  it('dẫn chứng nhiều dòng (Part 7)', () => {
    const b = parseExplanation('Dẫn chứng [Bài đọc 2]: "Customer must submit deposit of 50%."\n(Khách hàng phải nộp cọc 50%.)\n\nParaphrase:\nBài đọc: "submit deposit of 50%" (nộp cọc 50%)\nĐáp án: "pay half of a fee in advance" (trả trước một nửa)');
    expect(b[0]).toMatchObject({ kind: 'quote', label: 'Dẫn chứng [Bài đọc 2]', vi: 'Khách hàng phải nộp cọc 50%.' });
    expect(b[1]).toMatchObject({ kind: 'para', pairs: [['"submit deposit of 50%" (nộp cọc 50%)', '"pay half of a fee in advance" (trả trước một nửa)']] });
  });
  it('lời giải viết liền một dòng vẫn tách bước', () => {
    const b = parseExplanation('Bước 1: Từ loại. Bước 2: Cần danh từ. Mẹo: nhìn đuôi -tion.');
    expect(b.map((x) => x.kind)).toEqual(['step', 'step', 'tip']);
  });
  it('văn bản thường giữ nguyên', () => {
    expect(parseExplanation('Bài đọc liệt kê các giả thuyết cũ.')).toEqual([{ kind: 'text', text: 'Bài đọc liệt kê các giả thuyết cũ.' }]);
  });
});
