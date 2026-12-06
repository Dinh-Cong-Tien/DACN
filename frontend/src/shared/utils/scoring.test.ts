/**
 * Test chấm luyện dịch (so khớp câu, đồng nghĩa, chính tả Anh – Mỹ, sai dạng từ) và phân loại dạng câu hỏi / bậc VSTEP.
 * Chạy: cd frontend && npx vitest run
 */
import { describe, expect, it } from 'vitest';
import { matchSentence } from './textMatch';
import { questionType, vstepBandOf } from './questionTypes';

const MODEL = "This growing trend has raised serious concerns among parents and educators about its impact on children's health, behaviour and academic performance.";

describe('Chấm luyện dịch (matchSentence)', () => {
  it('giống hệt câu mẫu → 100, bỏ qua hoa thường / dấu câu', () => {
    expect(matchSentence(MODEL, MODEL.toUpperCase().replace(/[.,]/g, '')).score).toBe(100);
  });
  it('từ đồng nghĩa + chính tả Mỹ + sở hữu cách → vẫn 100, đánh dấu "đồng nghĩa"', () => {
    const r = matchSentence(MODEL, MODEL.replace("children's", "kids'").replace('behaviour', 'behavior'));
    expect(r.score).toBe(100);
    expect(r.reference.find((w) => w.word === "children's")).toMatchObject({ mark: 'synonym', yours: "kids'" });
  });
  it('viết tắt không bị trừ: don\'t = do not', () => {
    expect(matchSentence('I do not like it.', "I don't like it").score).toBe(100);
  });
  it('sai dạng từ được nửa điểm (không về 0) và đánh dấu "sai dạng từ"', () => {
    const r = matchSentence('She develops new products.', 'She develop new products.');
    expect(r.score).toBeGreaterThan(80);
    expect(r.score).toBeLessThan(100);
    expect(r.reference.find((w) => w.word === 'develops')?.mark).toBe('form');
  });
  it('thiếu từ / thừa từ đều bị trừ (F1), câu khác hẳn → gần 0', () => {
    const missing = matchSentence(MODEL, 'This growing trend has raised concerns');
    const extra = matchSentence('He works hard.', 'He really works very hard every single day.');
    expect(missing.score).toBeLessThan(60);
    expect(extra.score).toBeLessThan(70);
    expect(extra.extra.length).toBeGreaterThan(0);
    expect(matchSentence(MODEL, 'Children use phones a lot.').score).toBeLessThan(15);
  });
});

describe('Dạng câu hỏi Nghe / Đọc (questionType)', () => {
  it.each([
    ['What is the passage mainly about?', 'MAIN'],
    ['The word "consequential" in paragraph 3 is closest in meaning to _______.', 'VOCAB'],
    ['The word "them" in paragraph 5 refers to _______.', 'REFERENCE'],
    ['According to the passage, which of the following is NOT mentioned as a factor?', 'NOT'],
    ['What can be inferred about the mites mentioned in the conversation?', 'INFER'],
    ["What is the author's overall attitude toward BMI?", 'ATTITUDE'],
    ['Which of the following square brackets [1], [2], [3], or [4] best indicates where the sentence fits?', 'INSERT'],
    ['Why does the speaker mention the new office?', 'PURPOSE'],
    ['How long had Sarah worked as a forecaster?', 'DETAIL'],
  ])('%s → %s', (stem, type) => expect(questionType(stem)).toBe(type));
});

describe('Bậc VSTEP theo điểm trung bình', () => {
  it.each([
    [3.5, 'Chưa đạt'],
    [4, 'Bậc 3'],
    [5.5, 'Bậc 3'],
    [6, 'Bậc 4'],
    [8, 'Bậc 4'],
    [8.5, 'Bậc 5'],
    [10, 'Bậc 5'],
  ])('%s điểm → %s', (score, label) => expect(vstepBandOf(score).label).toBe(label));
});

import { ieltsOverall, minFor, overallHalf, rowFor, toeicPart, vstepLevel, vstepNext } from './scoreCalc';

const TABLE = [
  { cefr: 'A1', vstep: 'Bậc 1 (< 4.0)', toeic: '120 – 220', ielts: '1.0 – 2.5', toefl: '< 30', description: '' },
  { cefr: 'A2', vstep: 'Bậc 2 (< 4.0)', toeic: '225 – 545', ielts: '3.0 – 3.5', toefl: '30 – 41', description: '' },
  { cefr: 'B1', vstep: 'Bậc 3 (4.0 – 5.5)', toeic: '550 – 780', ielts: '4.0 – 5.0', toefl: '42 – 71', description: '' },
  { cefr: 'B2', vstep: 'Bậc 4 (6.0 – 8.0)', toeic: '785 – 940', ielts: '5.5 – 6.5', toefl: '72 – 94', description: '' },
  { cefr: 'C1', vstep: 'Bậc 5 (8.5 – 10)', toeic: '945 – 990', ielts: '7.0 – 8.0', toefl: '95 – 120', description: '' },
  { cefr: 'C2', vstep: 'Bậc 6', toeic: '990', ielts: '8.5 – 9.0', toefl: '120', description: '' },
];

describe('Tính điểm (trang Quy đổi điểm)', () => {
  it('TOEIC: tra bảng quy đổi, thiếu mốc thì nội suy, không có bảng thì xấp xỉ', () => {
    const t = { LISTENING: { '0': 5, '50': 250, '100': 495 }, READING: { '0': 5, '100': 495 } };
    expect(toeicPart(t, 'LISTENING', 50)).toBe(250);
    expect(toeicPart(t, 'LISTENING', 75)).toBe(375);
    expect(toeicPart(t, 'READING', 150)).toBe(495);
    expect(toeicPart(null, 'READING', 100)).toBe(495);
    expect(toeicPart(null, 'READING', 0)).toBe(5);
  });
  it('VSTEP: trung bình 4 kỹ năng làm tròn 0,5 → bậc theo mốc 4 / 6 / 8,5', () => {
    expect(overallHalf([6, 6, 5.5, 5])).toBe(5.5);
    expect(overallHalf([6, 6, 6, 5])).toBe(6);
    expect(vstepLevel(3.5)).toBeNull();
    expect(vstepLevel(4)).toBe('B1');
    expect(vstepLevel(6)).toBe('B2');
    expect(vstepLevel(8.5)).toBe('C1');
    expect(vstepNext(5.5)).toMatchObject({ min: 6, level: 'B2' });
    expect(vstepNext(9)).toBeNull();
  });
  it('IELTS: .25 lên .5, .75 lên số nguyên kế tiếp, .125 xuống', () => {
    expect(ieltsOverall([6, 6.5, 6, 6.5])).toBe(6.5); // 6.25
    expect(ieltsOverall([6.5, 7, 7, 6.5])).toBe(7); // 6.75
    expect(ieltsOverall([6, 6, 6, 6.5])).toBe(6); // 6.125
  });
  it('tra trình độ: điểm rơi vào khe giữa 2 mức → mức thấp hơn; mốc tối thiểu của mức', () => {
    expect(rowFor(TABLE, 'TOEIC', 650)?.cefr).toBe('B1');
    expect(rowFor(TABLE, 'TOEIC', 782)?.cefr).toBe('B1');
    expect(rowFor(TABLE, 'TOEIC', 785)?.cefr).toBe('B2');
    expect(rowFor(TABLE, 'IELTS', 5.25)?.cefr).toBe('B1');
    expect(rowFor(TABLE, 'TOEIC', 50)).toBeNull();
    expect(minFor(TABLE[3], 'TOEIC')).toBe(785);
    expect(minFor(TABLE[3], 'IELTS')).toBe(5.5);
    expect(minFor(TABLE[0], 'VSTEP')).toBeNull();
  });
});

describe('Chuẩn quy đổi TOEIC thị trường Việt Nam', () => {
  const VN = TABLE.map((r) => ({ ...r, toeic: ({ A1: '< 250', A2: '250 – 445', B1: '450 – 595', B2: '600 – 845', C1: '850 – 990', C2: '—' } as Record<string, string>)[r.cefr] }));
  it('450 → B1, 600 → B2, 850 → C1, 990 → C1 (TOEIC không có mốc C2)', () => {
    expect(rowFor(VN, 'TOEIC', 450)?.cefr).toBe('B1');
    expect(rowFor(VN, 'TOEIC', 635)?.cefr).toBe('B2');
    expect(rowFor(VN, 'TOEIC', 850)?.cefr).toBe('C1');
    expect(rowFor(VN, 'TOEIC', 990)?.cefr).toBe('C1');
    expect(rowFor(VN, 'TOEIC', 200)?.cefr).toBe('A1');
    expect(minFor(VN[5], 'TOEIC')).toBeNull();
    expect(minFor(VN[3], 'TOEIC')).toBe(600);
  });
});
