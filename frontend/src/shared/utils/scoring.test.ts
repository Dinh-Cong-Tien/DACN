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
