import { describe, expect, it } from 'vitest';
import { findEvidence, splitSentences, stem } from './evidence';

const P = `Walk along almost any street in Vietnam in the early morning, and you will smell fresh herbs, grilled meat, and boiling broth. Visitors can often smell the food before they see the stall. Street food is not only a quick meal; it is part of daily life and national identity. In the bustling cities of Hanoi and Ho Chi Minh City, some officials want to clear the pavements. However, the writer believes these traditions deserve protection because they connect generations and keep small family businesses alive.`;

describe('evidence', () => {
  it('stem gom biến thể', () => {
    expect(stem('protected')).toBe(stem('protecting'));
    expect(stem('businesses')).toBe(stem('business'));
    expect(stem('cities')).toBe('city');
  });
  it('tách câu, bỏ ký hiệu markdown', () => {
    expect(splitSentences('> Note line here now.\nFirst sentence is here. Second one is here too!')).toEqual(['Note line here now.', 'First sentence is here.', 'Second one is here too!']);
  });
  it('tìm đúng câu chứa ý của đáp án đúng', () => {
    const e = findEvidence({
      text: P,
      stem: "What can be inferred about the writer's opinion of street food?",
      options: [
        { key: 'A', text: 'It should be replaced by modern restaurants' },
        { key: 'B', text: 'It is a valuable tradition worth protecting' },
        { key: 'C', text: 'It is mainly popular with visitors from abroad' },
        { key: 'D', text: 'It will soon disappear from large cities' },
      ],
      correctKey: 'B',
    })!;
    expect(e.sentences.join(' ')).toMatch(/deserve protection/);
    expect(e.keywords.map((w) => w.toLowerCase())).toEqual(expect.arrayContaining(['traditions', 'protection']));
  });
  it('câu khớp đáp án SAI nhiều hơn bị trừ điểm', () => {
    const e = findEvidence({
      text: 'The meeting was moved to Friday afternoon. Lunch will be served in the main hall at noon. Parking is available behind the building.',
      stem: 'When will the meeting take place?',
      options: [
        { key: 'A', text: 'On Friday afternoon' },
        { key: 'B', text: 'At noon in the main hall' },
      ],
      correctKey: 'A',
    })!;
    expect(e.sentences[0]).toMatch(/Friday/);
  });
  it('không có từ khoá chung → null; đoạn quá ngắn → null', () => {
    expect(findEvidence({ text: 'Cats sleep a lot every day. Dogs bark at night loudly.', stem: 'What is the price?', options: [{ key: 'A', text: 'Twenty dollars' }], correctKey: 'A' })).toBeNull();
    expect(findEvidence({ text: 'Only one sentence here.', stem: 'x', options: [{ key: 'A', text: 'one' }], correctKey: 'A' })).toBeNull();
  });
});

describe('evidence — dạng câu hỏi đặc biệt', () => {
  const opts = [{ key: 'A', text: 'tired' }, { key: 'B', text: 'happy' }];
  it('câu hỏi NOT/EXCEPT → không có bằng chứng', () => {
    expect(findEvidence({ text: P, stem: 'Which is NOT mentioned?', options: opts, correctKey: 'A' })).toBeNull();
  });
  it('câu hỏi từ vựng → câu chứa từ, trong đúng đoạn', () => {
    const text = 'Intro paragraph is here. It is short.\n\nDays can also be exhausting, with early flights. Another line is here.';
    const e = findEvidence({ text, stem: 'The word "exhausting" in paragraph 2 is closest in meaning to', options: opts, correctKey: 'A' })!;
    expect(e).toMatchObject({ kind: 'CONTEXT', keywords: ['exhausting'] });
    expect(e.sentences[0]).toMatch(/^Days can also be exhausting/);
  });
  it('số viết bằng chữ khớp số', () => {
    const e = findEvidence({ text: 'My name is Lili. I am twelve years old and Tom is fifteen. We live in Hanoi city.', stem: 'How old is Lili?', options: [{ key: 'A', text: "She's 12" }, { key: 'B', text: "She's 15" }], correctKey: 'A' })!;
    expect(e.sentences.join(' ')).toMatch(/twelve/);
  });
  it('bỏ câu là chính câu hỏi được đọc lại', () => {
    const e = findEvidence({ text: 'How did the woman get to work? I drove my car to work today because it rained. The bus was late again.', stem: 'How did the woman get to work?', options: [{ key: 'A', text: 'by car' }, { key: 'B', text: 'by bus' }], correctKey: 'A' })!;
    expect(e.sentences[0]).toMatch(/drove my car/);
  });
});

describe('evidence — câu hỏi phủ định viết thường', () => {
  it('"which is not true" / "all except" → null', () => {
    const o = [{ key: 'A', text: 'students' }, { key: 'B', text: 'traditions' }];
    expect(findEvidence({ text: P, stem: 'According to the passage, which of the following is not true?', options: o, correctKey: 'A' })).toBeNull();
    expect(findEvidence({ text: P, stem: 'All of the following are mentioned except', options: o, correctKey: 'A' })).toBeNull();
  });
});
