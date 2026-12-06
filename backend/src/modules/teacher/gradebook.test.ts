import { describe, expect, it } from 'vitest';
import { DEFAULT_GRADEBOOK, latePenalty, processScores } from './gradebook';

const d = (s: string) => new Date(s);
const now = d('2026-12-10T00:00:00Z');

describe('gradebook', () => {
  it('trừ trễ theo ngày (làm tròn lên), có trần', () => {
    const cfg = { latePenaltyPct: 10, latePenaltyMaxPct: 30 };
    expect(latePenalty(cfg, d('2026-12-01T00:00:00Z'), d('2026-12-01T00:00:00Z'))).toBe(0);
    expect(latePenalty(cfg, d('2026-12-01T00:00:00Z'), d('2026-12-01T01:00:00Z'))).toBe(10);
    expect(latePenalty(cfg, d('2026-12-01T00:00:00Z'), d('2026-12-09T00:00:00Z'))).toBe(30);
    expect(latePenalty({ latePenaltyPct: 0, latePenaltyMaxPct: 0 }, d('2026-12-01T00:00:00Z'), d('2026-12-05T00:00:00Z'))).toBe(0);
  });

  it('trọng số 70/30, quá hạn chưa nộp = 0, chưa tới hạn = chưa tính, gia hạn riêng không tính quá hạn', () => {
    const asg = [
      { id: 'a1', maxScore: 10, dueAt: d('2026-12-01T00:00:00Z') },
      { id: 'a2', maxScore: 20, dueAt: d('2026-12-05T00:00:00Z') },
      { id: 'a3', maxScore: 10, dueAt: d('2026-12-20T00:00:00Z') },
    ];
    const subs = [
      { assignmentId: 'a1', studentId: 's1', status: 'GRADED', score: 8, submittedAt: d('2026-11-30T00:00:00Z'), extendedDueAt: null },
      { assignmentId: 'a2', studentId: 's1', status: 'TODO', score: null, submittedAt: null, extendedDueAt: null },
      { assignmentId: 'a2', studentId: 's2', status: 'TODO', score: null, submittedAt: null, extendedDueAt: d('2026-12-15T00:00:00Z') },
      { assignmentId: 'a1', studentId: 's2', status: 'GRADED', score: 10, submittedAt: d('2026-12-03T00:00:00Z'), extendedDueAt: null },
    ];
    const r = processScores({ ...DEFAULT_GRADEBOOK, latePenaltyPct: 10, latePenaltyMaxPct: 50 }, asg, ['s1', 's2'], subs, (id) => (id === 's1' ? 100 : null), now);
    // s1: a1 = 8, a2 quá hạn = 0 → TB 4; 4×0.7 + 10×0.3 = 5.8
    expect(r.s1).toMatchObject({ assignmentAvg: 4, score: 5.8 });
    // s2: a1 trễ 2 ngày → −20% → 8; a2 được gia hạn → chưa tính; không có chuyên cần → chỉ bài tập
    expect(r.s2).toMatchObject({ assignmentAvg: 8, score: 8, penalties: { a1: 20 } });
  });

  it('chưa có bài nào tính được → null', () => {
    const r = processScores(DEFAULT_GRADEBOOK, [{ id: 'a', maxScore: 10, dueAt: null }], ['s'], [], () => 90, now);
    expect(r.s.score).toBeNull();
  });
});
