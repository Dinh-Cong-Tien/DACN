import { describe, expect, it } from 'vitest';
import { estimateTheta, pickForPart, priorThetaFromScore, targetDifficulty, type PoolQuestion, type SeenQuestion } from './practice-picker';

const DAY = 86400_000;
const NOW = Date.parse('2026-12-09T10:00:00Z');
/** bộ sinh ngẫu nhiên cố định để test lặp lại được */
const seeded = (s = 1) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const single = (n: number, b: (k: number) => number, exp = true): PoolQuestion[] =>
  Array.from({ length: n }, (_, k) => ({ id: `q${k}`, passageId: null, order: 0, b: b(k), hasExplanation: exp }));

describe('targetDifficulty', () => {
  it('b* = θ − 0,85 → P(đúng) ≈ 70%', () => {
    expect(targetDifficulty(0)).toBeCloseTo(-0.85, 2);
    const t = 0.5;
    const p = 1 / (1 + Math.exp(-(t - targetDifficulty(t))));
    expect(p).toBeCloseTo(0.7, 2);
  });
});

describe('pickForPart', () => {
  it('chọn câu chưa làm có độ khó gần b*', () => {
    // 200 câu b trải đều −2…2; θ = 1 → b* ≈ 0,15
    const pool = single(200, (k) => -2 + (k * 4) / 199);
    const r = pickForPart({ pool, count: 20, seen: new Map(), due: new Set(), theta: 1, now: NOW, rand: seeded() });
    expect(r.ids).toHaveLength(20);
    const bs = r.ids.map((id) => pool.find((q) => q.id === id)!.b);
    const mean = bs.reduce((a, b) => a + b, 0) / bs.length;
    expect(Math.abs(mean - r.target)).toBeLessThan(0.25);
    expect(Math.max(...bs.map((b) => Math.abs(b - r.target)))).toBeLessThan(0.7);
    expect(r.counts).toEqual({ NEW: 20, REVIEW: 0, REPEAT: 0 });
  });

  it('không lặp câu đã làm khi còn câu mới', () => {
    const pool = single(60, () => 0);
    const seen = new Map<string, SeenQuestion>(Array.from({ length: 40 }, (_, k) => [`q${k}`, { last: NOW - 2 * DAY, correct: true, everWrong: false }]));
    const r = pickForPart({ pool, count: 20, seen, due: new Set(), theta: 0, now: NOW, rand: seeded(3) });
    expect(r.ids.every((id) => Number(id.slice(1)) >= 40)).toBe(true);
  });

  it('~20% là câu sai đến hạn ôn, chen giữa phiên; sai lâu nhất được ôn trước', () => {
    const pool = single(100, () => 0);
    const due = new Set(['q1', 'q2', 'q3', 'q4', 'q5', 'q6']);
    const seen = new Map<string, SeenQuestion>([...due].map((id, k) => [id, { last: NOW - (10 - k) * DAY, correct: false, everWrong: true }]));
    const r = pickForPart({ pool, count: 20, seen, due, theta: 0, now: NOW, rand: seeded(5) });
    expect(r.counts.REVIEW).toBe(4);
    expect(['q1', 'q2', 'q3', 'q4'].every((id) => r.reasons[id] === 'REVIEW')).toBe(true);
    expect(r.ids[0]).not.toBe('q1'); // không mở đầu bằng câu ôn
    expect(r.ids.at(-1)).not.toMatch(/^q[1-4]$/); // chen giữa, không dồn cuối
  });

  it('hết câu mới → lấy câu đã làm ngoài 7 ngày, từng sai trước', () => {
    const pool = single(10, () => 0);
    const seen = new Map<string, SeenQuestion>(
      pool.map((q, k) => [q.id, { last: NOW - (k < 5 ? 1 : 20) * DAY, correct: k !== 7, everWrong: k === 7 }]),
    );
    const r = pickForPart({ pool, count: 3, seen, due: new Set(), theta: 0, now: NOW, rand: seeded() });
    expect(r.ids[0] === 'q7' || r.ids.includes('q7')).toBe(true);
    expect(r.ids.every((id) => Number(id.slice(1)) >= 5)).toBe(true);
    expect(r.counts.REPEAT).toBe(3);
  });

  it('giữ trọn nhóm đoạn văn, đúng thứ tự trong đoạn; không vượt quá nhiều so với số câu cần', () => {
    const pool: PoolQuestion[] = [];
    for (let p = 0; p < 30; p++) for (let o = 3; o >= 1; o--) pool.push({ id: `p${p}o${o}`, passageId: `P${p}`, order: o, b: (p % 5) / 5, hasExplanation: true });
    const r = pickForPart({ pool, count: 10, seen: new Map(), due: new Set(), theta: 1, now: NOW, rand: seeded(7) });
    expect(r.ids.length).toBeGreaterThanOrEqual(10);
    expect(r.ids.length).toBeLessThanOrEqual(12);
    for (let k = 0; k < r.ids.length; k += 3) {
      const g = r.ids.slice(k, k + 3);
      expect(new Set(g.map((id) => id.split('o')[0])).size).toBe(1);
      expect(g.map((id) => id.split('o')[1])).toEqual(['1', '2', '3']);
    }
  });

  it('ưu tiên câu có lời giải khi độ khó tương đương', () => {
    const pool = [...single(30, () => 0, false), ...single(30, () => 0, true).map((q) => ({ ...q, id: `e${q.id}` }))];
    const r = pickForPart({ pool, count: 20, seen: new Map(), due: new Set(), theta: 0.85, now: NOW, rand: seeded(11) });
    expect(r.ids.filter((id) => id.startsWith('e')).length).toBeGreaterThanOrEqual(15);
  });

  it('thứ tự phiên dễ → khó', () => {
    const pool = single(100, (k) => -1 + k / 50);
    const r = pickForPart({ pool, count: 15, seen: new Map(), due: new Set(), theta: 0.85, now: NOW, rand: seeded(2) });
    const bs = r.ids.map((id) => pool.find((q) => q.id === id)!.b);
    expect([...bs].sort((a, b) => a - b)).toEqual(bs);
  });

  it('kho ít hơn số cần → trả hết, không lỗi', () => {
    const r = pickForPart({ pool: single(4, () => 0), count: 20, seen: new Map(), due: new Set(), theta: 0, now: NOW });
    expect(r.ids).toHaveLength(4);
    expect(pickForPart({ pool: [], count: 10, seen: new Map(), due: new Set(), theta: 0 }).ids).toEqual([]);
  });
});

describe('estimateTheta / priorThetaFromScore', () => {
  it('prior theo điểm: TOEIC 500 ≈ 0, 800 > 0, 300 < 0; VSTEP 6 > 0; không có điểm → 0', () => {
    expect(Math.abs(priorThetaFromScore('TOEIC', 500))).toBeLessThan(0.05);
    expect(priorThetaFromScore('TOEIC', 800)).toBeGreaterThan(1);
    expect(priorThetaFromScore('TOEIC', 300)).toBeLessThan(-0.5);
    expect(priorThetaFromScore('VSTEP', 6)).toBeGreaterThan(0.3);
    expect(priorThetaFromScore('TOEIC', null)).toBe(0);
  });
  it('làm đúng nhiều → θ tăng khỏi prior; sai nhiều → giảm; không có dữ liệu = prior', () => {
    const good = Array.from({ length: 30 }, (_, k) => ({ b: 0, correct: k % 10 !== 0 }));
    const bad = Array.from({ length: 30 }, (_, k) => ({ b: 0, correct: k % 10 === 0 }));
    expect(estimateTheta(good, 0).theta).toBeGreaterThan(1);
    expect(estimateTheta(bad, 0).theta).toBeLessThan(-1);
    expect(estimateTheta([], 0.4).theta).toBeCloseTo(0.4, 1);
  });
});

describe('pickForPart — đoạn văn lớn (VSTEP Reading 10 câu/đoạn)', () => {
  it('không dừng ở 3 câu khi đoạn nhỏ được chọn trước rồi các đoạn còn lại đều 10 câu', () => {
    const pool: PoolQuestion[] = [];
    for (let o = 1; o <= 3; o++) pool.push({ id: `s${o}`, passageId: 'SMALL', order: o, b: -0.85, hasExplanation: true });
    for (let p = 0; p < 6; p++) for (let o = 1; o <= 10; o++) pool.push({ id: `p${p}o${o}`, passageId: `P${p}`, order: o, b: 1.5, hasExplanation: false });
    const r = pickForPart({ pool, count: 10, seen: new Map(), due: new Set(), theta: 0, now: NOW, rand: seeded(4) });
    expect(r.ids.length).toBeGreaterThanOrEqual(10);
    expect(r.ids.length).toBeLessThanOrEqual(13);
  });
  it('không thêm nhóm khi làm tổng xa số cần hơn', () => {
    const pool: PoolQuestion[] = [];
    for (let o = 1; o <= 9; o++) pool.push({ id: `a${o}`, passageId: 'A', order: o, b: 0, hasExplanation: true });
    for (let o = 1; o <= 10; o++) pool.push({ id: `b${o}`, passageId: 'B', order: o, b: 0, hasExplanation: true });
    const r = pickForPart({ pool, count: 10, seen: new Map(), due: new Set(), theta: 0.85, now: NOW, rand: seeded(1) });
    expect([9, 10]).toContain(r.ids.length);
  });
});

describe('pickForPart — ôn câu sai trong đoạn lớn', () => {
  it('đoạn 10 câu có 2 câu đến hạn → chỉ ôn 2 câu đó, phần còn lại là câu mới', () => {
    const pool: PoolQuestion[] = [];
    for (let p = 0; p < 5; p++) for (let o = 1; o <= 10; o++) pool.push({ id: `p${p}o${o}`, passageId: `P${p}`, order: o, b: 0, hasExplanation: true });
    const due = new Set(['p0o3', 'p0o7']);
    const seen = new Map<string, SeenQuestion>(pool.filter((q) => q.passageId === 'P0').map((q) => [q.id, { last: NOW - 3 * DAY, correct: !due.has(q.id), everWrong: due.has(q.id) }]));
    const r = pickForPart({ pool, count: 12, seen, due, theta: 0.85, now: NOW, rand: seeded(9) });
    expect(r.counts.REVIEW).toBe(2);
    expect(r.counts.NEW).toBe(10);
    expect(r.ids.filter((id) => id.startsWith('p0'))).toEqual(['p0o3', 'p0o7']);
  });
});
