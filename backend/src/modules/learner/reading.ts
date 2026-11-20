/**
 * Luyện Reading TOEIC chuyên sâu (Part 5 / 6 / 7) — module bổ sung, không thay luồng luyện Part / thi thử sẵn có.
 *
 * GET  /learner/reading/overview  → điểm Reading ước tính, độ chính xác + nhịp (giây/câu) từng Part, chủ điểm Part 5,
 *                                   kỷ lục Speed Part 5, các phiên Reading gần đây
 * POST /learner/reading/sessions  → tạo phiên luyện theo loại (kind) — trả AttemptPayload như POST /attempts
 *
 * Phiên Reading = exam_attempts bình thường (chấm điểm, sổ lỗi sai, SRS, XP dùng chung luồng nộp bài);
 * loại phiên lưu ở client_info.reading = { kind, tag?, label } để thống kê lịch sử.
 */
import { Router } from 'express';
import { z } from 'zod';
import { Prisma, type AttemptMode, type ExamPart } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, handler, me, parse } from '../../core/http';
import { partToFe, toeicScaled } from './learner.shared';
import { attemptPayload } from './attempts';

export const readingRouter = Router();

export const READING_PARTS = ['TOEIC_P5', 'TOEIC_P6', 'TOEIC_P7'] as const;
type RPart = (typeof READING_PARTS)[number];
/** Nhịp chuẩn (giây / câu) để kịp 75 phút: Part 5 ~10 phút / 30 câu, Part 6 ~8 phút / 16 câu, Part 7 ~55 phút / 54 câu */
export const PACE_SEC: Record<RPart, number> = { TOEIC_P5: 20, TOEIC_P6: 30, TOEIC_P7: 60 };
/** Số câu mỗi Part trong bài Reading thật (100 câu) */
const REAL_COUNT: Record<RPart, number> = { TOEIC_P5: 30, TOEIC_P6: 16, TOEIC_P7: 54 };
/** Số câu gần nhất mỗi Part dùng để ước tính năng lực hiện tại */
const WINDOW = 200;
/** Nhóm từ vựng Part 5 (skill tag) — câu chọn từ đúng nghĩa chiếm khoảng nửa Part 5 */
const VOCAB_TAGS: { slug: string; title: string }[] = [
  { slug: 'vocab-toeic', title: 'Từ vựng TOEIC công sở' },
  { slug: 'vocab-basic', title: 'Từ vựng cơ bản' },
];

export const READING_KINDS = ['P5_TOPIC', 'P5_SPEED'] as const;
export type ReadingKind = (typeof READING_KINDS)[number];
export type ReadingMeta = { kind: ReadingKind; tag?: string; label: string };
export const readingMetaOf = (clientInfo: unknown): ReadingMeta | null => {
  const r = (clientInfo as { reading?: ReadingMeta } | null)?.reading;
  return r && typeof r.kind === 'string' ? r : null;
};

// ---------------------------------------------------------------- thống kê

type PartRow = { part: RPart; answered: number; correct: number; avg_ms: number | null; timed: number; slow: number };

/** Độ chính xác + thời gian TB của WINDOW câu gần nhất mỗi Part (chỉ câu đã chọn đáp án, lượt đã nộp) */
async function partStats(userId: string) {
  const rows = await prisma.$queryRaw<PartRow[]>`
    WITH r AS (
      SELECT q.part::text AS part, aa.is_correct, aa.time_spent_ms,
             row_number() OVER (PARTITION BY q.part ORDER BY COALESCE(aa.answered_at, ea.submitted_at) DESC) AS rn
      FROM attempt_answers aa
      JOIN exam_attempts ea ON ea.id = aa.attempt_id
      JOIN questions q ON q.id = aa.question_id
      WHERE ea.user_id = ${userId}::uuid AND ea.status IN ('COMPLETED', 'GRADING')
        AND q.part IN ('TOEIC_P5', 'TOEIC_P6', 'TOEIC_P7') AND aa.is_correct IS NOT NULL AND aa.selected IS NOT NULL
    )
    SELECT part,
           count(*)::int AS answered,
           count(*) FILTER (WHERE is_correct)::int AS correct,
           (avg(time_spent_ms) FILTER (WHERE time_spent_ms > 0))::float AS avg_ms,
           count(*) FILTER (WHERE time_spent_ms > 0)::int AS timed,
           count(*) FILTER (WHERE time_spent_ms > 0 AND time_spent_ms > CASE part WHEN 'TOEIC_P5' THEN 20000 WHEN 'TOEIC_P6' THEN 30000 ELSE 60000 END)::int AS slow
    FROM r WHERE rn <= ${WINDOW}
    GROUP BY part`;
  const by = new Map(rows.map((r) => [r.part, r]));
  return READING_PARTS.map((part) => {
    const r = by.get(part);
    return {
      part,
      answered: r?.answered ?? 0,
      correct: r?.correct ?? 0,
      accuracy: r?.answered ? Math.round((r.correct / r.answered) * 100) : null,
      avgSec: r?.avg_ms ? Math.round(r.avg_ms / 100) / 10 : null,
      timed: r?.timed ?? 0,
      slowPct: r?.timed ? Math.round((r.slow / r.timed) * 100) : null,
      targetSec: PACE_SEC[part],
    };
  });
}

/** Điểm thô Reading nhỏ nhất đạt mốc điểm quy đổi `target` */
async function rawFor(target: number) {
  for (let raw = 0; raw <= 100; raw++) if ((await toeicScaled('READING', raw, 100)) >= target) return raw;
  return 100;
}

/**
 * Điểm Reading ước tính: số câu đúng kỳ vọng trên 100 câu thật = Σ (số câu Part × độ chính xác Part);
 * Part chưa đủ 5 câu dùng độ chính xác chung. Khoảng tin cậy 95% từ sai số chuẩn tỉ lệ đúng từng Part.
 */
async function estimate(parts: Awaited<ReturnType<typeof partStats>>) {
  const answered = parts.reduce((t, p) => t + p.answered, 0);
  if (answered < 20) return { score: null, answered, needed: 20 - answered };
  const overall = parts.reduce((t, p) => t + p.correct, 0) / answered;
  let raw = 0;
  let variance = 0;
  const lost: { part: string; lost: number; accuracy: number }[] = [];
  for (const p of parts) {
    const enough = p.answered >= 5;
    const acc = enough ? p.correct / p.answered : overall;
    const n = enough ? p.answered : Math.max(answered, 1);
    raw += REAL_COUNT[p.part] * acc;
    variance += (REAL_COUNT[p.part] ** 2 * acc * (1 - acc)) / n;
    lost.push({ part: partToFe(p.part), lost: Math.round(REAL_COUNT[p.part] * (1 - acc)), accuracy: Math.round(acc * 100) });
  }
  const se = Math.sqrt(variance);
  const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));
  const score = await toeicScaled('READING', clamp(raw), 100);
  const low = await toeicScaled('READING', clamp(raw - 1.96 * se), 100);
  const high = await toeicScaled('READING', clamp(raw + 1.96 * se), 100);
  // Mốc tiếp theo (bội 50) và số câu đúng cần thêm trên 100 câu
  const target = Math.min(495, (Math.floor(score / 50) + 1) * 50);
  const need = score >= 495 ? 0 : Math.max(1, (await rawFor(target)) - clamp(raw));
  lost.sort((a, b) => b.lost - a.lost);
  return {
    score,
    low,
    high,
    raw: clamp(raw),
    answered,
    confidence: answered >= 200 ? 'HIGH' : answered >= 60 ? 'MEDIUM' : 'LOW',
    next: score >= 495 ? null : { target, needCorrect: need, focusPart: lost[0]?.part ?? 'PART_7' },
    lost,
  };
}

/** Chủ điểm Part 5: chủ điểm ngữ pháp (grammar_topics.tag) + nhóm từ vựng; số câu trong kho và độ chính xác của tôi */
async function topicStats(userId: string) {
  const grammar = await prisma.grammarTopic.findMany({
    where: { status: 'PUBLISHED', deletedAt: null, tagId: { not: null } },
    select: { slug: true, title: true, category: true, tagId: true, orderIndex: true },
    orderBy: [{ orderIndex: 'asc' }, { title: 'asc' }],
  });
  const vocab = await prisma.skillTag.findMany({ where: { slug: { in: VOCAB_TAGS.map((v) => v.slug) } }, select: { id: true, slug: true } });
  const list = [
    // gộp nhóm trùng nghĩa ("Thì" / "Thì động từ")
    ...grammar.map((g) => ({ key: g.slug, title: g.title, category: g.category === 'Thì' ? 'Thì động từ' : g.category, tagId: g.tagId! })),
    ...vocab.map((v) => ({ key: v.slug, title: VOCAB_TAGS.find((x) => x.slug === v.slug)!.title, category: 'Từ vựng', tagId: v.id })),
  ];
  const tagIds = list.map((t) => t.tagId);
  if (!tagIds.length) return [];
  // sig = dấu vân tay tập câu hỏi: 2 chủ điểm gắn cùng bộ câu (vd "Present Simple" và "Thì Hiện tại đơn") chỉ hiện 1
  const pool = await prisma.$queryRaw<{ tag: string; n: number; sig: string }[]>`
    SELECT t::text AS tag, count(*)::int AS n, md5(string_agg(q.id::text, ',' ORDER BY q.id)) AS sig
    FROM questions q CROSS JOIN LATERAL unnest(q.tag_ids) AS t
    WHERE q.part = 'TOEIC_P5' AND q.status = 'PUBLISHED' AND q.deleted_at IS NULL AND q.options IS NOT NULL
      AND t = ANY(${tagIds}::uuid[])
    GROUP BY t`;
  const mine = await prisma.$queryRaw<{ tag: string; answered: number; correct: number; avg_ms: number | null }[]>`
    SELECT t::text AS tag, count(*)::int AS answered, count(*) FILTER (WHERE aa.is_correct)::int AS correct,
           (avg(aa.time_spent_ms) FILTER (WHERE aa.time_spent_ms > 0))::float AS avg_ms
    FROM attempt_answers aa
    JOIN exam_attempts ea ON ea.id = aa.attempt_id
    JOIN questions q ON q.id = aa.question_id
    CROSS JOIN LATERAL unnest(q.tag_ids) AS t
    WHERE ea.user_id = ${userId}::uuid AND ea.status IN ('COMPLETED', 'GRADING') AND q.part = 'TOEIC_P5'
      AND aa.is_correct IS NOT NULL AND aa.selected IS NOT NULL AND t = ANY(${tagIds}::uuid[])
    GROUP BY t`;
  const poolBy = new Map(pool.map((r) => [r.tag, r.n]));
  const sigBy = new Map(pool.map((r) => [r.tag, r.sig]));
  const mineBy = new Map(mine.map((r) => [r.tag, r]));
  const seenSig = new Set<string>();
  return list
    .filter((t) => {
      const sig = sigBy.get(t.tagId);
      if (!sig || seenSig.has(sig)) return false;
      seenSig.add(sig);
      return true;
    })
    .map((t) => {
      const m = mineBy.get(t.tagId);
      return {
        key: t.key,
        tagId: t.tagId,
        title: t.title,
        category: t.category,
        questions: poolBy.get(t.tagId) ?? 0,
        answered: m?.answered ?? 0,
        correct: m?.correct ?? 0,
        accuracy: m?.answered ? Math.round((m.correct / m.answered) * 100) : null,
        avgSec: m?.avg_ms ? Math.round(m.avg_ms / 100) / 10 : null,
      };
    })
    .filter((t) => t.questions >= 5);
}

/** Các phiên Reading đã nộp gần đây (client_info.reading) */
async function readingAttempts(userId: string, take = 60) {
  const rows = await prisma.examAttempt.findMany({
    where: { userId, status: { in: ['COMPLETED', 'GRADING'] }, mode: { in: ['PART_SESSION', 'DRILL'] }, clientInfo: { path: ['reading', 'kind'], not: Prisma.AnyNull } },
    select: { id: true, clientInfo: true, correctCount: true, totalCount: true, timeSpentSec: true, timeLimitSec: true, submittedAt: true },
    orderBy: { submittedAt: 'desc' },
    take,
  });
  return rows
    .map((r) => ({ r, meta: readingMetaOf(r.clientInfo) }))
    .filter((x): x is { r: (typeof rows)[number]; meta: ReadingMeta } => !!x.meta)
    .map(({ r, meta }) => ({
      attemptId: r.id,
      kind: meta.kind,
      tag: meta.tag,
      label: meta.label,
      correct: r.correctCount ?? 0,
      total: r.totalCount,
      timeSec: r.timeSpentSec ?? 0,
      limitSec: r.timeLimitSec,
      date: r.submittedAt?.toISOString() ?? null,
    }));
}

readingRouter.get(
  '/reading/overview',
  handler(async (req) => {
    const userId = me(req).id;
    const [parts, topics, history] = await Promise.all([partStats(userId), topicStats(userId), readingAttempts(userId)]);
    const speed = history.filter((h) => h.kind === 'P5_SPEED');
    // Kỷ lục: tỉ lệ đúng cao nhất, bằng nhau thì nhanh hơn (giây / câu thấp hơn)
    const best = [...speed].sort((a, b) => b.correct / b.total - a.correct / a.total || a.timeSec / a.total - b.timeSec / b.total)[0] ?? null;
    const weakTopics = topics
      .filter((t) => t.answered >= 3 && (t.accuracy ?? 100) < 80)
      .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0) || b.answered - a.answered)
      .slice(0, 4);
    return {
      estimate: await estimate(parts),
      parts: parts.map((p) => ({ ...p, part: partToFe(p.part) })),
      topics,
      weakTopics,
      speed: { best, recent: speed.slice(0, 8) },
      recent: history.slice(0, 8),
      pace: Object.fromEntries(READING_PARTS.map((p) => [partToFe(p), PACE_SEC[p]])),
    };
  })
);

// ---------------------------------------------------------------- tạo phiên

const sessionBody = z.discriminatedUnion('kind', [
  /** Part 5 theo chủ điểm: tag = skill_tags.id của chủ điểm ngữ pháp / nhóm từ vựng */
  z.object({ kind: z.literal('P5_TOPIC'), tag: z.string().uuid(), count: z.number().int().min(5).max(30).default(10) }),
  /** Speed Part 5: 15 hoặc 30 câu, 20 giây / câu, chấm khi nộp */
  z.object({ kind: z.literal('P5_SPEED'), count: z.union([z.literal(15), z.literal(30)]).default(30) }),
]);

/**
 * Ưu tiên câu chưa từng làm → câu đã sai → câu đã đúng (làm lâu nhất trước); trong mỗi nhóm xáo ngẫu nhiên.
 * Câu có đoạn văn (Part 6/7) lấy trọn nhóm.
 */
async function pickPrioritized(userId: string, poolIds: string[], count: number) {
  if (!poolIds.length) return [];
  const seen = await prisma.$queryRaw<{ question_id: string; wrong: boolean; last: Date | null }[]>`
    SELECT aa.question_id::text AS question_id, bool_or(aa.is_correct = false) AS wrong, max(COALESCE(aa.answered_at, ea.submitted_at)) AS last
    FROM attempt_answers aa JOIN exam_attempts ea ON ea.id = aa.attempt_id
    WHERE ea.user_id = ${userId}::uuid AND aa.question_id = ANY(${poolIds}::uuid[]) AND aa.selected IS NOT NULL
    GROUP BY aa.question_id`;
  const by = new Map(seen.map((s) => [s.question_id, s]));
  const shuffle = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const fresh = shuffle(poolIds.filter((id) => !by.has(id)));
  const wrong = shuffle(poolIds.filter((id) => by.get(id)?.wrong));
  const right = poolIds.filter((id) => by.has(id) && !by.get(id)!.wrong).sort((a, b) => (by.get(a)!.last?.getTime() ?? 0) - (by.get(b)!.last?.getTime() ?? 0));
  return [...fresh, ...wrong, ...right].slice(0, count);
}

/** Tạo lượt làm bài cho phiên Reading (dùng chung bảng exam_attempts, chấm bằng POST /attempts/:id/submit) */
export async function createReadingAttempt(opts: { userId: string; questionIds: string[]; mode: AttemptMode; timeLimitSec: number | null; meta: ReadingMeta; userAgent?: string }) {
  const qs = await prisma.question.findMany({ where: { id: { in: opts.questionIds } }, select: { id: true, version: true, part: true } });
  const qmap = new Map(qs.map((q) => [q.id, q]));
  const ids = opts.questionIds.filter((id) => qmap.has(id));
  if (!ids.length) throw badRequest('Chưa có câu hỏi phù hợp cho phiên luyện này');
  const order = ids.map((id) => ({ questionId: id, version: qmap.get(id)!.version }));
  const at = await prisma.examAttempt.create({
    data: {
      userId: opts.userId,
      mode: opts.mode,
      purpose: 'SELF',
      selectedParts: [...new Set(ids.map((id) => qmap.get(id)!.part))] as ExamPart[],
      timeLimitSec: opts.timeLimitSec,
      questionOrder: order as unknown as Prisma.InputJsonValue,
      totalCount: order.length,
      clientInfo: { userAgent: (opts.userAgent ?? '').slice(0, 300), reading: opts.meta } as Prisma.InputJsonValue,
    },
  });
  return attemptPayload(at.id, opts.userId);
}

const P5_BASE = { part: 'TOEIC_P5', status: 'PUBLISHED', deletedAt: null, options: { not: Prisma.AnyNull } } satisfies Prisma.QuestionWhereInput;

readingRouter.post(
  '/reading/sessions',
  handler(async (req) => {
    const userId = me(req).id;
    const body = parse(sessionBody, req.body);
    const ua = String(req.headers['user-agent'] ?? '');

    if (body.kind === 'P5_TOPIC') {
      const tag = await prisma.skillTag.findUnique({ where: { id: body.tag }, select: { id: true, slug: true, name: true } });
      if (!tag) throw badRequest('Chủ điểm không tồn tại');
      const topic = await prisma.grammarTopic.findFirst({ where: { tagId: tag.id, deletedAt: null }, select: { title: true } });
      const label = topic?.title ?? VOCAB_TAGS.find((v) => v.slug === tag.slug)?.title ?? tag.name;
      const pool = await prisma.question.findMany({ where: { ...P5_BASE, tagIds: { has: tag.id } }, select: { id: true } });
      const ids = await pickPrioritized(userId, pool.map((q) => q.id), body.count);
      // PART_SESSION: trả kèm đáp án để chấm ngay từng câu (PracticeEngine)
      return createReadingAttempt({ userId, questionIds: ids, mode: 'PART_SESSION', timeLimitSec: null, meta: { kind: 'P5_TOPIC', tag: tag.id, label }, userAgent: ua });
    }

    // P5_SPEED — ưu tiên câu Part 5 trong đề thật (đúng định dạng đề), thiếu thì lấy thêm từ kho bài tập Part 5
    const real = await prisma.question.findMany({ where: { ...P5_BASE, mockTestQuestionQuestions: { some: {} } }, select: { id: true } });
    let ids = await pickPrioritized(userId, real.map((q) => q.id), body.count);
    if (ids.length < body.count) {
      const more = await prisma.question.findMany({ where: { ...P5_BASE, id: { notIn: ids }, skill: { in: ['GRAMMAR', 'VOCABULARY'] } }, select: { id: true }, take: 2000 });
      ids = [...ids, ...(await pickPrioritized(userId, more.map((q) => q.id), body.count - ids.length))];
    }
    // DRILL: ẩn đáp án tới khi nộp; giới hạn 20 giây / câu
    return createReadingAttempt({ userId, questionIds: ids, mode: 'DRILL', timeLimitSec: body.count * PACE_SEC.TOEIC_P5, meta: { kind: 'P5_SPEED', label: `Speed Part 5 · ${body.count} câu` }, userAgent: ua });
  })
);
