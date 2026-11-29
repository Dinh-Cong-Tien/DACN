/**
 * Test logic cốt lõi (hàm thuần, không cần DB): mở khoá bài theo lộ trình, lấy từ vựng của bài làm flashcard,
 * chuẩn hoá điểm AI theo rubric, đổi link media VSTEP sang file tự lưu.
 * Chạy: cd backend && npx vitest run
 */
import { describe, expect, it } from 'vitest';
import { lessonCards, mdVocab, unlockedLessons } from './course-cards';
import { normalizeCriteria } from './ai-grading';
import { rewriteMediaJson } from '../../middleware/media-mirror';

const L = (id: string, completed = false, free = false) => ({ id, completed, free });

describe('Mở khoá bài (unlockedLessons)', () => {
  it('khoá tuần tự: mở bài đầu + bài ngay sau bài đã hoàn thành, khoá phần còn lại', () => {
    const u = unlockedLessons([L('a', true), L('b'), L('c'), L('d')], { loggedIn: true, sequential: true });
    expect([...u]).toEqual(['a', 'b']);
  });
  it('khoá tuần tự: học xong bài 2 mới mở bài 3 (bài 1 chưa xong không tự mở bài 3)', () => {
    expect(unlockedLessons([L('a'), L('b', true), L('c')], { loggedIn: true, sequential: true }).has('c')).toBe(true);
    expect(unlockedLessons([L('a'), L('b'), L('c')], { loggedIn: true, sequential: true }).has('c')).toBe(false);
  });
  it('bài học thử luôn mở, kể cả với khách', () => {
    const u = unlockedLessons([L('a'), L('b'), L('c', false, true)], { loggedIn: false, sequential: true });
    expect([...u].sort()).toEqual(['a', 'c']);
  });
  it('khoá tự do: học viên mở mọi bài', () => {
    expect(unlockedLessons([L('a'), L('b'), L('c')], { loggedIn: true, sequential: false }).size).toBe(3);
  });
});

describe('Từ vựng của bài → flashcard', () => {
  const md = `## Từ ví dụ
| Từ | Phiên âm | Nghĩa |
|---|---|---|
| pen | /pen/ | cái bút |
| **paper** | /ˈpeɪpər/ | giấy |

## Cặp từ tối thiểu
| Từ 1 | Phiên âm | Từ 2 | Phiên âm |
|---|---|---|---|
| pack | /pæk/ | back | /bæk/ |

| Cụm | Nghĩa | Ví dụ |
|---|---|---|
| take over | tiếp quản | She took over the project. |`;

  it('đọc bảng có cột đầu là Từ / Cụm và có cột Nghĩa; bỏ bảng cặp từ tối thiểu', () => {
    const v = mdVocab(md);
    expect(v.map((x) => x.word)).toEqual(['pen', 'paper', 'take over']);
    expect(v[1]).toMatchObject({ ipa: '/ˈpeɪpər/', meaning: 'giấy' });
    expect(v[2].example).toBe('She took over the project.');
  });

  it('mục Từ vựng của bài đứng trước, trùng từ chỉ giữ một thẻ, key ổn định theo nội dung', () => {
    const lesson = { id: 'l1', title: 'Bài 1', knowledge: { vocab: [{ word: 'Pen', ipa: '/pen/', pos: 'n', meaningVi: 'bút', example: '' }] }, contentMd: md };
    const cards = lessonCards(lesson);
    expect(cards.map((c) => c.front)).toEqual(['Pen', 'paper', 'take over']);
    expect(cards.every((c) => c.kind === 'WORD')).toBe(true);
    expect(lessonCards(lesson).map((c) => c.key)).toEqual(cards.map((c) => c.key));
  });
});

describe('Chuẩn hoá điểm AI theo rubric', () => {
  const rubric = [
    { key: 'task', label: 'Task', weight: 0.25 },
    { key: 'coherence', label: 'Coherence', weight: 0.25 },
    { key: 'lexical', label: 'Lexical', weight: 0.25 },
    { key: 'grammar', label: 'Grammar', weight: 0.25 },
  ];
  it('làm tròn 0.5, kẹp 0–10, tổng = trung bình có trọng số', () => {
    const { rows, total } = normalizeCriteria(rubric, [
      { key: 'task', score: 6.3 },
      { key: 'coherence', score: 7.8 },
      { key: 'lexical', score: 12 },
      { key: 'grammar', score: -1 },
    ]);
    expect(rows.map((r) => r.score)).toEqual([6.5, 8, 10, 0]);
    expect(total).toBe(6);
  });
  it('thiếu tiêu chí → 0, tiêu chí lạ bị bỏ, điểm không phải số → 0', () => {
    const { rows } = normalizeCriteria(rubric, [{ key: 'task', score: 'abc' }, { key: 'pronunciation', score: 9 }]);
    expect(rows.map((r) => r.key)).toEqual(['task', 'coherence', 'lexical', 'grammar']);
    expect(rows.every((r) => r.score === 0)).toBe(true);
  });
});

describe('Đổi link media VSTEP sang file tự lưu', () => {
  const map = { 'https://cdn.thanhnamnguyen.dev/vstep/a.mp3': '/api/v1/static/vstep/x-a.mp3' };
  it('chỉ đổi link đã có bản tự lưu, giữ nguyên link khác', () => {
    const json = JSON.stringify({ audio: 'https://cdn.thanhnamnguyen.dev/vstep/a.mp3', other: 'https://cdn.thanhnamnguyen.dev/vstep/b.mp3', img: 'https://example.com/c.png' });
    const out = JSON.parse(rewriteMediaJson(json, map));
    expect(out).toEqual({ audio: '/api/v1/static/vstep/x-a.mp3', other: 'https://cdn.thanhnamnguyen.dev/vstep/b.mp3', img: 'https://example.com/c.png' });
  });
});
