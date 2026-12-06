/** Test tạo đề theo ma trận. Chạy: cd backend && npx vitest run */
import { describe, expect, it } from 'vitest';
import { exactFill, levelTargets, pickByBlueprint, type PoolQuestion } from './blueprint';

// rng cố định → kết quả lặp lại được
const seeded = (s = 1) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const single = (part: string, n: number, b: number, prefix = part, seen = false): PoolQuestion[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${b}-${i}`, part, passageId: null, orderInPassage: null, b, seen }));

describe('Tạo đề theo ma trận (pickByBlueprint)', () => {
  it('MIXED 10 câu → 3 dễ / 4 vừa / 3 khó', () => {
    expect(levelTargets(10, 'MIXED')).toEqual({ EASY: 3, MEDIUM: 4, HARD: 3 });
    const pool = [...single('PART_5', 10, -1), ...single('PART_5', 10, 0), ...single('PART_5', 10, 1)];
    const r = pickByBlueprint(pool, [{ part: 'PART_5', count: 10, level: 'MIXED' }], seeded());
    expect(r.ids).toHaveLength(10);
    expect(r.rows[0]).toMatchObject({ picked: 10, easy: 3, medium: 4, hard: 3 });
  });
  it('thiếu câu khó → bù bằng câu vừa (mức gần nhất), không lấy trùng', () => {
    const pool = [...single('PART_5', 10, 0), ...single('PART_5', 2, 1)];
    const r = pickByBlueprint(pool, [{ part: 'PART_5', count: 6, level: 'HARD' }], seeded());
    expect(r.rows[0]).toMatchObject({ picked: 6, hard: 2, medium: 4 });
    expect(new Set(r.ids).size).toBe(6);
  });
  it('nhóm câu chung đoạn lấy trọn nhóm, đúng thứ tự trong đoạn', () => {
    const pool: PoolQuestion[] = ['p1', 'p2', 'p3'].flatMap((p) => [3, 1, 2].map((o) => ({ id: `${p}-${o}`, part: 'PART_3', passageId: p, orderInPassage: o, b: 0 })));
    const r = pickByBlueprint(pool, [{ part: 'PART_3', count: 6, level: 'MEDIUM' }], seeded());
    expect(r.ids).toHaveLength(6);
    for (let i = 0; i < 6; i += 3) {
      const p = r.ids[i].split('-')[0];
      expect(r.ids.slice(i, i + 3)).toEqual([`${p}-1`, `${p}-2`, `${p}-3`]);
    }
  });
  it('ưu tiên câu lớp chưa làm; ngân hàng không đủ → báo số câu lấy được', () => {
    const pool = [...single('PART_2', 5, 0, 'old', true), ...single('PART_2', 5, 0, 'new')];
    const r = pickByBlueprint(pool, [{ part: 'PART_2', count: 5, level: 'MEDIUM' }], seeded());
    expect(r.ids.every((id) => id.startsWith('new'))).toBe(true);
    expect(r.rows[0].seen).toBe(0);
    const short = pickByBlueprint(single('PART_1', 3, 0), [{ part: 'PART_1', count: 6, level: 'MIXED' }], seeded());
    expect(short.rows[0]).toMatchObject({ requested: 6, picked: 3 });
  });

  const groupsOf = (part: string, sizes: number[], b = 0): PoolQuestion[] =>
    sizes.flatMap((n, g) => Array.from({ length: n }, (_, i) => ({ id: `${part}-g${g}-${i + 1}`, part, passageId: `${part}-g${g}`, orderInPassage: i + 1, b })));
  it('Part 3 nhóm 3 câu, xin 7 → không vượt: 6 câu, báo thiếu 1 do cỡ nhóm', () => {
    const r = pickByBlueprint(groupsOf('P3', [3, 3, 3, 3, 3]), [{ part: 'P3', count: 7, level: 'MEDIUM' }], seeded());
    expect(r.ids).toHaveLength(6);
    expect(r.rows[0]).toMatchObject({ requested: 7, picked: 6, short: 1, reason: 'GROUP_SIZE' });
  });
  it('nhóm 3/3/3/4, xin 7 → đúng 7 (đổi nhóm cho vừa khít)', () => {
    const r = pickByBlueprint(groupsOf('P7', [3, 3, 3, 4]), [{ part: 'P7', count: 7, level: 'MEDIUM' }], seeded());
    expect(r.ids).toHaveLength(7);
    expect(r.rows[0].short).toBe(0);
  });
  it('ngân hàng không đủ → reason POOL', () => {
    const r = pickByBlueprint(groupsOf('P4', [3]), [{ part: 'P4', count: 6, level: 'MIXED' }], seeded());
    expect(r.rows[0]).toMatchObject({ picked: 3, short: 3, reason: 'POOL' });
  });
  it('không bao giờ vượt số câu yêu cầu, không trùng (nhiều seed, nhóm 2–5 câu)', () => {
    for (let s = 1; s <= 40; s++) {
      const rng = seeded(s);
      const sizes = Array.from({ length: 12 }, () => 2 + Math.floor(rng() * 4));
      const pool = groupsOf('P7', sizes).map((q) => ({ ...q, b: [-1, 0, 1][Number(q.passageId!.split('g')[1]) % 3] }));
      for (const count of [5, 7, 11, 13])
        for (const level of ['EASY', 'MEDIUM', 'HARD', 'MIXED'] as const) {
          const r = pickByBlueprint(pool, [{ part: 'P7', count, level }], seeded(s));
          expect(r.ids.length).toBeLessThanOrEqual(count);
          expect(new Set(r.ids).size).toBe(r.ids.length);
          expect(r.rows[0].picked + r.rows[0].short).toBe(count);
        }
    }
  });
  it('exactFill', () => {
    expect(exactFill([{ size: 3 }, { size: 3 }, { size: 4 }], 7)?.reduce((a, g) => a + g.size, 0)).toBe(7);
    expect(exactFill([{ size: 3 }, { size: 3 }], 7)).toBeNull();
  });
});
