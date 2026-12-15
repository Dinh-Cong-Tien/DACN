/**
 * Nạp dữ liệu cho bộ chọn câu luyện theo Part (practice-picker.ts):
 *  - kho câu của Part: chỉ câu đúng dạng đề Nghe/Đọc, đã xuất bản; LOẠI đoạn văn chỉ có bản dịch tiếng Việt,
 *    câu chỉ thuộc đề VIP (khi chưa có gói), câu nằm trong bài thi học viên đang làm dở (chống lộ đáp án)
 *  - lịch sử làm câu của học viên ở các Part này (lần gần nhất, từng sai) → năng lực θ từng Part
 *  - câu trong Sổ tay lỗi sai đã đến hạn ôn (cách lần sai / lần làm lại đúng gần nhất ≥ 20 giờ)
 *  - trình độ chung làm prior: đề full gần nhất → trình độ hiện tại trong mục tiêu
 */
import type { ExamPart, ExamType } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { levelToScore } from './goal-plan';
import { MISTAKE_RETRY_GAP_MS } from './learner.shared';
import { VI_ONLY_PREFIX } from './reading-types';
import { estimateTheta, pickForPart, priorThetaFromScore, type PickReason, type PoolQuestion, type SeenQuestion } from './practice-picker';

export interface PartSelection {
  part: ExamPart;
  theta: number;
  thetaN: number;
  target: number;
  counts: Record<PickReason, number>;
}
export interface PracticeSelection {
  ids: string[];
  reasons: Record<string, PickReason>;
  parts: PartSelection[];
  prior: { theta: number; source: 'FULL' | 'GOAL' | 'NONE'; score: number | null };
}

async function priorOf(userId: string, exam: 'TOEIC' | 'VSTEP'): Promise<PracticeSelection['prior']> {
  const full = await prisma.examAttempt.findFirst({
    where: { userId, mode: 'FULL', status: 'COMPLETED', scoreTotal: { not: null }, test: { examType: exam } },
    orderBy: { submittedAt: 'desc' },
    select: { scoreTotal: true },
  });
  if (full?.scoreTotal != null) {
    const score = Number(full.scoreTotal);
    return { theta: priorThetaFromScore(exam, score), source: 'FULL', score };
  }
  const goal = await prisma.learningGoal.findFirst({ where: { userId, isActive: true, examType: exam }, select: { currentLevel: true } });
  const score = levelToScore(exam, goal?.currentLevel);
  return score === null ? { theta: 0, source: 'NONE', score: null } : { theta: priorThetaFromScore(exam, score), source: 'GOAL', score };
}

export async function selectPracticeQuestions(o: { userId: string; vip: boolean | ExamType[]; parts: ExamPart[]; perPart: number; examType?: ExamType; now?: Date }): Promise<PracticeSelection> {
  const now = o.now ?? new Date();
  const vipOpen: string[] = o.vip === true ? ['TOEIC', 'VSTEP'] : o.vip === false ? [] : o.vip;
  const exam = (o.examType ?? (o.parts[0]?.startsWith('VSTEP') ? 'VSTEP' : 'TOEIC')) as 'TOEIC' | 'VSTEP';
  const partsTxt = o.parts.map(String);
  const gapFrom = new Date(now.getTime() - MISTAKE_RETRY_GAP_MS);

  const [pool, seenRows, dueRows, prior] = await Promise.all([
    prisma.$queryRaw<{ id: string; part: string; passage_id: string | null; ord: number; b: number; has_exp: boolean }[]>`
      SELECT q.id::text AS id, q.part::text AS part, q.passage_id::text AS passage_id, COALESCE(q.order_in_passage, 0)::int AS ord,
             q.irt_b::float8 AS b, (q.explanation_md IS NOT NULL AND length(q.explanation_md) >= 20) AS has_exp
      FROM questions q
      LEFT JOIN passages p ON p.id = q.passage_id
      WHERE q.part::text = ANY(${partsTxt}::text[]) AND q.status = 'PUBLISHED' AND q.deleted_at IS NULL
        AND q.skill::text IN ('LISTENING', 'READING') AND q.type::text NOT IN ('ESSAY', 'SPEAKING_RESPONSE')
        AND (${o.examType ?? null}::text IS NULL OR q.exam_type::text = ${o.examType ?? null}::text)
        AND (q.passage_id IS NULL OR (p.id IS NOT NULL AND p.deleted_at IS NULL AND COALESCE(p.content_md, '') NOT LIKE ${VI_ONLY_PREFIX + '%'}))
        AND NOT EXISTS (
              SELECT 1 FROM mock_test_questions m JOIN mock_tests t ON t.id = m.test_id
              WHERE m.question_id = q.id GROUP BY m.question_id HAVING bool_and(NOT t.is_free AND NOT (t.exam_type::text = ANY(${vipOpen}::text[]))))
        AND NOT EXISTS (
              SELECT 1 FROM exam_attempts a, jsonb_array_elements(a.question_order) e
              WHERE a.user_id = ${o.userId}::uuid AND a.status = 'IN_PROGRESS' AND a.mode NOT IN ('PART_SESSION', 'DICTATION')
                AND a.started_at > now() - interval '12 hours' AND e->>'questionId' = q.id::text)`,
    prisma.$queryRaw<{ id: string; part: string; t: Date; c: boolean; b: number; ever_wrong: boolean }[]>`
      SELECT DISTINCT ON (aa.question_id) aa.question_id::text AS id, q.part::text AS part,
             COALESCE(aa.answered_at, ea.submitted_at, ea.started_at) AS t, aa.is_correct AS c, q.irt_b::float8 AS b,
             bool_or(aa.is_correct = false) OVER (PARTITION BY aa.question_id) AS ever_wrong
      FROM attempt_answers aa
      JOIN exam_attempts ea ON ea.id = aa.attempt_id
      JOIN questions q ON q.id = aa.question_id
      WHERE ea.user_id = ${o.userId}::uuid AND q.part::text = ANY(${partsTxt}::text[]) AND aa.selected IS NOT NULL AND aa.is_correct IS NOT NULL
      ORDER BY aa.question_id, COALESCE(aa.answered_at, ea.submitted_at, ea.started_at) DESC`,
    prisma.$queryRaw<{ id: string }[]>`
      SELECT m.question_id::text AS id
      FROM mistake_entries m JOIN questions q ON q.id = m.question_id
      WHERE m.user_id = ${o.userId}::uuid AND NOT m.is_resolved AND q.part::text = ANY(${partsTxt}::text[])
        AND m.last_wrong_at <= ${gapFrom} AND (m.last_correct_at IS NULL OR m.last_correct_at <= ${gapFrom})`,
    priorOf(o.userId, exam),
  ]);

  const due = new Set(dueRows.map((r) => r.id));
  const ids: string[] = [];
  const reasons: Record<string, PickReason> = {};
  const parts: PartSelection[] = [];
  for (const part of o.parts) {
    const seenP = seenRows.filter((r) => r.part === part).sort((a, b) => b.t.getTime() - a.t.getTime());
    const seen = new Map<string, SeenQuestion>(seenP.map((r) => [r.id, { last: r.t.getTime(), correct: r.c, everWrong: r.ever_wrong }]));
    const est = estimateTheta(seenP.map((r) => ({ b: r.b, correct: r.c })), prior.theta);
    const poolP: PoolQuestion[] = pool.filter((q) => q.part === part).map((q) => ({ id: q.id, passageId: q.passage_id, order: q.ord, b: q.b, hasExplanation: q.has_exp }));
    const r = pickForPart({ pool: poolP, count: o.perPart, seen, due, theta: est.theta, now: now.getTime() });
    ids.push(...r.ids);
    Object.assign(reasons, r.reasons);
    parts.push({ part, theta: est.theta, thetaN: est.n, target: r.target, counts: r.counts });
  }
  return { ids, reasons, parts, prior };
}
