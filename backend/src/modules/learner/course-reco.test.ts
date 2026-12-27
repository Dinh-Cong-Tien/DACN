/** Test tính điểm gợi ý khoá học. Chạy: cd backend && npx vitest run */
import { describe, expect, it } from 'vitest';
import { buildSeeds, coScore, decay, rankForUser, rankRelated, signalWeight, similarity, tokens, type CourseFeat } from './course-reco.score';

const now = new Date('2026-12-27T00:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const C = (id: string, o: Partial<CourseFeat> = {}): CourseFeat => ({ id, title: id, examType: null, track: null, trackGroup: null, category: 'EXAM_PREP', level: null, students: 0, rating: 0, isFree: true, ...o });

const toeic = C('toeic', { title: 'Luyện thi TOEIC toàn diện', examType: 'TOEIC', track: 'TOEIC', trackGroup: 'Lộ trình trọn gói', students: 40 });
const t550 = C('t550', { title: 'TOEIC 550+ Nghe – Đọc chuyên sâu', examType: 'TOEIC', track: 'TOEIC', trackGroup: 'Nghe – Đọc 550+', level: 'B1', students: 5 });
const t750 = C('t750', { title: 'TOEIC 750+ Nghe – Đọc nâng cao', examType: 'TOEIC', track: 'TOEIC', trackGroup: 'Nghe – Đọc 750+', level: 'B2', students: 2 });
const vstep = C('vstep', { title: 'Luyện thi VSTEP toàn diện', examType: 'VSTEP', track: 'VSTEP', trackGroup: 'Lộ trình trọn gói', students: 20 });
const lop10 = C('lop10', { title: 'Tiếng Anh 10 (Global Success)', track: 'THPT', trackGroup: 'Lớp 10', category: 'FOUNDATION', level: 'A2', students: 2 });
const all = [toeic, t550, t750, vstep, lop10];

describe('Trọng số tín hiệu', () => {
  it('giảm một nửa sau 30 ngày', () => {
    expect(decay(daysAgo(30), now)).toBeCloseTo(0.5, 5);
    expect(decay(daysAgo(0), now)).toBe(1);
  });
  it('ghi danh / lớp nặng hơn theo dõi, theo dõi nặng hơn xem', () => {
    const enrolled = signalWeight({ courseId: 'x', kind: 'ENROLLED', at: now }, now);
    const followed = signalWeight({ courseId: 'x', kind: 'FOLLOWED', at: now }, now);
    const viewed = signalWeight({ courseId: 'x', kind: 'VIEWED', at: now, count: 1 }, now);
    expect(enrolled).toBe(3);
    expect(signalWeight({ courseId: 'x', kind: 'CLASS', at: daysAgo(300) }, now)).toBe(3);
    expect(followed).toBe(2);
    expect(viewed).toBe(1);
    expect(signalWeight({ courseId: 'x', kind: 'VIEWED', at: now, count: 7 }, now)).toBe(3);
  });
  it('học càng nhiều càng nặng', () => {
    const light = signalWeight({ courseId: 'x', kind: 'STUDYING', at: now, count: 5, done: 0 }, now);
    const heavy = signalWeight({ courseId: 'x', kind: 'STUDYING', at: now, count: 300, done: 20 }, now);
    expect(heavy).toBeGreaterThan(light);
    expect(heavy).toBeCloseTo(3, 5);
  });
  it('gom theo khoá, nhớ tín hiệu mạnh nhất + theo dõi', () => {
    const seeds = buildSeeds(
      [
        { courseId: 'a', kind: 'VIEWED', at: now, count: 2 },
        { courseId: 'a', kind: 'FOLLOWED', at: now },
        { courseId: 'b', kind: 'VIEWED', at: daysAgo(60) },
      ],
      now
    );
    expect(seeds[0]).toMatchObject({ courseId: 'a', kind: 'FOLLOWED', followed: true, views: 2 });
    expect(seeds[1].weight).toBeCloseTo(0.25, 5);
  });
});

describe('Độ giống khoá', () => {
  it('bỏ dấu, bỏ từ chung chung', () => {
    expect([...tokens('Luyện thi TOEIC 550+ Nghe – Đọc')]).toEqual(['toeic', '550', 'nghe', 'doc']);
  });
  it('cùng lộ trình > khác lộ trình; trình độ kế tiếp được cộng', () => {
    expect(similarity(t550, t750).sim).toBeGreaterThan(similarity(t550, vstep).sim);
    expect(similarity(t550, t750).why).toContain('Trình độ tiếp theo sau B1');
    // đi lùi trình độ bị trừ
    expect(similarity(t750, t550).sim).toBeLessThan(similarity(t550, t750).sim);
  });
  it('co-enrollment cosine', () => {
    expect(coScore(0, 10, 10)).toBe(0);
    expect(coScore(4, 4, 4)).toBe(1);
  });
});

describe('Gợi ý cho học viên', () => {
  it('đang học TOEIC 550 → TOEIC 750 đứng đầu, kèm lý do', () => {
    const seeds = buildSeeds([{ courseId: 't550', kind: 'ENROLLED', at: now }], now);
    const r = rankForUser(all, seeds, { now, co: new Map(), exclude: new Set(['t550']) });
    expect(r[0].courseId).toBe('t750');
    expect(r[0].reasons[0]).toBe('Vì bạn đang học «TOEIC 550+ Nghe – Đọc chuyên sâu»');
    expect(r[0].reasons).toContain('Trình độ tiếp theo sau B1');
    expect(r.find((x) => x.courseId === 't550')).toBeUndefined();
    expect(r.at(-1)!.courseId).not.toBe('toeic');
  });
  it('co-enrollment kéo khoá khác lộ trình lên + lý do "cũng học"', () => {
    const seeds = buildSeeds([{ courseId: 'lop10', kind: 'CLASS', at: now }], now);
    const co = new Map([['lop10', new Map([['vstep', 2]])]]);
    const r = rankForUser(all, seeds, { now, co, exclude: new Set(['lop10']) });
    const v = r.find((x) => x.courseId === 'vstep')!;
    expect(r[0].courseId).toBe('vstep');
    expect(v.reasons).toContain('Học viên học «Tiếng Anh 10 (Global Success)» cũng học khoá này');
  });
  it('khoá đang theo dõi vẫn gợi ý, có lý do', () => {
    const seeds = buildSeeds([{ courseId: 't550', kind: 'ENROLLED', at: now }, { courseId: 'vstep', kind: 'FOLLOWED', at: now }], now);
    const r = rankForUser(all, seeds, { now, co: new Map(), exclude: new Set(['t550']) });
    expect(r.find((x) => x.courseId === 'vstep')!.reasons).toContain('Bạn đang theo dõi khoá này');
  });
  it('khoá căn cứ khác lộ trình không sinh lý do "Vì bạn …"', () => {
    const seeds = buildSeeds([{ courseId: 't750', kind: 'FOLLOWED', at: now }], now);
    const r = rankForUser(all, seeds, { now, co: new Map(), exclude: new Set() });
    expect(r.find((x) => x.courseId === 'lop10')!.reasons.some((x) => x.startsWith('Vì bạn'))).toBe(false);
  });
  it('khoá đã xem nhiều lần hiện số lần xem', () => {
    const seeds = buildSeeds([{ courseId: 'vstep', kind: 'VIEWED', at: now, count: 3 }], now);
    const r = rankForUser(all, seeds, { now, co: new Map(), exclude: new Set() });
    expect(r.find((x) => x.courseId === 'vstep')!.reasons).toContain('Bạn đã xem khoá này 3 lần');
  });
  it('chưa có tín hiệu → theo mục tiêu + phổ biến', () => {
    const r = rankForUser(all, [], { now, goalExam: 'VSTEP', co: new Map(), exclude: new Set() });
    expect(r[0].courseId).toBe('vstep');
    expect(r[0].reasons[0]).toBe('Phổ biến với học viên VSTEP');
    const noGoal = rankForUser(all, [], { now, co: new Map(), exclude: new Set() });
    expect(noGoal[0].courseId).toBe('toeic');
  });
});

describe('Khoá liên quan', () => {
  it('không gồm chính nó, ưu tiên cùng lộ trình', () => {
    const r = rankRelated(t550, all, new Map());
    expect(r.map((x) => x.courseId)).not.toContain('t550');
    expect(r[0].courseId).toBe('t750');
    expect(['toeic', 't750']).toContain(r[1].courseId);
  });
});
