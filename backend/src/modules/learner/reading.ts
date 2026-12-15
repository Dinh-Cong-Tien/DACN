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
import { assertSrsRoom } from '../../core/entitlements';
import { prisma } from '../../lib/prisma';
import { badRequest, forbidden, handler, me, notFound, parse } from '../../core/http';
import { partToFe, toeicScaled } from './learner.shared';
import { attemptPayload } from './attempts';
import { P7_TYPES, P7_TYPE_META, VI_ONLY_PREFIX, type P7Type } from './reading-types';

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

export const READING_KINDS = ['P5_TOPIC', 'P5_SPEED', 'P7_TYPE', 'P7_MULTI', 'P7_SKIM', 'P6_TEXT', 'R_SIM'] as const;
export type ReadingKind = (typeof READING_KINDS)[number];
/** skim = chế độ đọc lướt (ẩn đoạn văn tới khi học viên đọc xong câu hỏi) */
export type ReadingMeta = { kind: ReadingKind; tag?: string; label: string; skim?: boolean };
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

/** Dạng câu Part 7: số câu trong kho (chỉ đoạn văn tiếng Anh) + độ chính xác / nhịp của tôi */
async function p7TypeStats(userId: string) {
  const tags = await prisma.skillTag.findMany({ where: { slug: { in: P7_TYPES.map((t) => P7_TYPE_META[t].slug) } }, select: { id: true, slug: true } });
  const tagOf = new Map(tags.map((t) => [t.slug, t.id]));
  const tagIds = tags.map((t) => t.id);
  if (!tagIds.length) return [];
  const viLike = VI_ONLY_PREFIX + '%';
  const [pool, mine] = await Promise.all([
    prisma.$queryRaw<{ tag: string; n: number }[]>`
      SELECT t::text AS tag, count(*)::int AS n
      FROM questions q JOIN passages p ON p.id = q.passage_id CROSS JOIN LATERAL unnest(q.tag_ids) AS t
      WHERE q.part = 'TOEIC_P7' AND q.status = 'PUBLISHED' AND q.deleted_at IS NULL AND p.deleted_at IS NULL
        AND p.content_md NOT LIKE ${viLike} AND t = ANY(${tagIds}::uuid[])
      GROUP BY t`,
    prisma.$queryRaw<{ tag: string; answered: number; correct: number; avg_ms: number | null }[]>`
      SELECT t::text AS tag, count(*)::int AS answered, count(*) FILTER (WHERE aa.is_correct)::int AS correct,
             (avg(aa.time_spent_ms) FILTER (WHERE aa.time_spent_ms > 0))::float AS avg_ms
      FROM attempt_answers aa JOIN exam_attempts ea ON ea.id = aa.attempt_id JOIN questions q ON q.id = aa.question_id
      CROSS JOIN LATERAL unnest(q.tag_ids) AS t
      WHERE ea.user_id = ${userId}::uuid AND ea.status IN ('COMPLETED', 'GRADING') AND q.part = 'TOEIC_P7'
        AND aa.is_correct IS NOT NULL AND aa.selected IS NOT NULL AND t = ANY(${tagIds}::uuid[])
      GROUP BY t`,
  ]);
  const poolBy = new Map(pool.map((r) => [r.tag, r.n]));
  const mineBy = new Map(mine.map((r) => [r.tag, r]));
  return P7_TYPES.filter((t) => tagOf.has(P7_TYPE_META[t].slug)).map((type) => {
    const tagId = tagOf.get(P7_TYPE_META[type].slug)!;
    const m = mineBy.get(tagId);
    return {
      type,
      tagId,
      name: P7_TYPE_META[type].name,
      hint: P7_TYPE_META[type].hint,
      questions: poolBy.get(tagId) ?? 0,
      answered: m?.answered ?? 0,
      correct: m?.correct ?? 0,
      accuracy: m?.answered ? Math.round((m.correct / m.answered) * 100) : null,
      avgSec: m?.avg_ms ? Math.round(m.avg_ms / 100) / 10 : null,
    };
  });
}

/** Số văn bản trong một đoạn: các văn bản ngăn bằng dòng '---' (đoạn kép = 2, đoạn ba = 3) */
export const docsOf = (md: string) => md.split(/\n\s*---\s*\n/).length;

/** Kho đoạn văn tiếng Anh dùng để luyện: Part 6, Part 7 đoạn đơn, đoạn kép, đoạn ba */
async function passagePool() {
  const ps = await prisma.passage.findMany({
    where: { deletedAt: null, part: { in: ['TOEIC_P6', 'TOEIC_P7'] }, NOT: { contentMd: { startsWith: VI_ONLY_PREFIX } }, questionPassages: { some: { status: 'PUBLISHED', deletedAt: null } } },
    select: { part: true, contentMd: true, _count: { select: { questionPassages: { where: { status: 'PUBLISHED', deletedAt: null } } } } },
  });
  const sum = (f: (p: (typeof ps)[number]) => boolean) => ps.filter(f).reduce((a, p) => ({ passages: a.passages + 1, questions: a.questions + p._count.questionPassages }), { passages: 0, questions: 0 });
  return {
    p6: sum((p) => p.part === 'TOEIC_P6'),
    single: sum((p) => p.part === 'TOEIC_P7' && docsOf(p.contentMd ?? '') <= 1),
    double: sum((p) => p.part === 'TOEIC_P7' && docsOf(p.contentMd ?? '') === 2),
    triple: sum((p) => p.part === 'TOEIC_P7' && docsOf(p.contentMd ?? '') >= 3),
  };
}

/** Từ lưu từ đoạn văn Reading (users.settings.readingWords — kèm câu chứa từ trong đoạn) */
type SavedWord = { wordId: string; word: string; meaning: string; sentence: string; savedAt: string };
const savedWordsOf = (settings: unknown): SavedWord[] => {
  const v = (settings as { readingWords?: SavedWord[] } | null)?.readingWords;
  return Array.isArray(v) ? v : [];
};

/** Mục tiêu Reading suy từ mục tiêu TOEIC tổng (≈ 1/2 điểm, làm tròn bội 5) và số câu cần đúng thêm */
async function readingGoal(userId: string, raw: number | undefined) {
  const g = await prisma.learningGoal.findFirst({ where: { userId, isActive: true, examType: 'TOEIC', targetScore: { not: null } }, orderBy: { createdAt: 'desc' }, select: { targetScore: true, targetDate: true } });
  if (!g?.targetScore) return null;
  const target = Math.min(495, Math.max(5, Math.round(g.targetScore / 2 / 5) * 5));
  const need = raw === undefined ? null : Math.max(0, (await rawFor(target)) - raw);
  return { targetTotal: g.targetScore, target, needCorrect: need, targetDate: g.targetDate?.toISOString().slice(0, 10) ?? null };
}

readingRouter.get(
  '/reading/overview',
  handler(async (req) => {
    const userId = me(req).id;
    const [parts, topics, history, p7Types, pool] = await Promise.all([partStats(userId), topicStats(userId), readingAttempts(userId), p7TypeStats(userId), passagePool()]);
    const speed = history.filter((h) => h.kind === 'P5_SPEED');
    // Kỷ lục: tỉ lệ đúng cao nhất, bằng nhau thì nhanh hơn (giây / câu thấp hơn)
    const best = [...speed].sort((a, b) => b.correct / b.total - a.correct / a.total || a.timeSec / a.total - b.timeSec / b.total)[0] ?? null;
    const weakTopics = topics
      .filter((t) => t.answered >= 3 && (t.accuracy ?? 100) < 80)
      .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0) || b.answered - a.answered)
      .slice(0, 4);
    const est = await estimate(parts);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { settings: true } });
    return {
      estimate: est,
      goal: await readingGoal(userId, est.score === null ? undefined : est.raw),
      savedWords: savedWordsOf(user?.settings).slice(0, 12),
      sims: history.filter((h) => h.kind === 'R_SIM').slice(0, 6),
      parts: parts.map((p) => ({ ...p, part: partToFe(p.part) })),
      topics,
      weakTopics,
      p7Types,
      pool,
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
  /** Part 7 theo dạng câu hỏi (chỉ câu thuộc dạng đó, gom theo đoạn văn) */
  z.object({ kind: z.literal('P7_TYPE'), type: z.enum(P7_TYPES), count: z.number().int().min(5).max(20).default(10) }),
  /** Part 7 đoạn kép / ba: trọn bộ câu của mỗi đoạn */
  z.object({ kind: z.literal('P7_MULTI'), docs: z.union([z.literal(2), z.literal(3)]).optional(), sets: z.number().int().min(1).max(4).default(2) }),
  /** Đọc lướt – tìm nhanh: đoạn đơn Part 7, đọc câu hỏi trước rồi mới mở đoạn văn */
  z.object({ kind: z.literal('P7_SKIM'), passages: z.number().int().min(2).max(5).default(3) }),
  /** Part 6 hoàn thành đoạn văn (chỉ đoạn có văn bản tiếng Anh) */
  z.object({ kind: z.literal('P6_TEXT'), passages: z.number().int().min(2).max(6).default(4) }),
  /** Mô phỏng Reading: FULL = 100 câu / 75 phút, HALF = 50 câu / 38 phút, đúng cấu trúc đề (P5 → P6 → P7 đơn → kép → ba) */
  z.object({ kind: z.literal('R_SIM'), size: z.enum(['FULL', 'HALF']).default('FULL') }),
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

/** Giữ câu cùng đoạn văn liền nhau, đúng thứ tự trong đoạn (theo thứ tự đoạn xuất hiện đầu tiên) */
async function groupByPassage(ids: string[]) {
  const qs = await prisma.question.findMany({ where: { id: { in: ids } }, select: { id: true, passageId: true, orderInPassage: true } });
  const by = new Map(qs.map((q) => [q.id, q]));
  const first = new Map<string, number>();
  ids.forEach((id, i) => {
    const k = by.get(id)?.passageId ?? id;
    if (!first.has(k)) first.set(k, i);
  });
  return [...ids].sort((a, b) => {
    const qa = by.get(a);
    const qb = by.get(b);
    return first.get(qa?.passageId ?? a)! - first.get(qb?.passageId ?? b)! || (qa?.orderInPassage ?? 0) - (qb?.orderInPassage ?? 0);
  });
}

/**
 * Chọn N đoạn văn (lấy trọn câu của đoạn): ưu tiên đoạn còn câu chưa làm, rồi đoạn có câu từng sai, rồi đoạn làm lâu nhất.
 * Chỉ đoạn văn tiếng Anh; `docs` = 'single' (đoạn đơn) | 2 | 3 | 'multi' (2 hoặc 3 văn bản) | bỏ trống = mọi đoạn.
 */
async function pickPassages(userId: string, where: Prisma.QuestionWhereInput, n: number, docs?: 'single' | 2 | 3 | 'multi') {
  return (await pickPassageGroups(userId, where, n, docs)).flat();
}

/** Như pickPassages nhưng giữ ranh giới từng đoạn (mỗi phần tử = câu của 1 đoạn, đúng thứ tự) */
async function pickPassageGroups(userId: string, where: Prisma.QuestionWhereInput, n: number, docs?: 'single' | 2 | 3 | 'multi'): Promise<string[][]> {
  const rows = await prisma.question.findMany({
    where: { ...where, status: 'PUBLISHED', deletedAt: null, passageId: { not: null }, NOT: { passage: { contentMd: { startsWith: VI_ONLY_PREFIX } } } },
    select: { id: true, passageId: true, orderInPassage: true, passage: { select: { contentMd: true } } },
  });
  const groups = new Map<string, { id: string; o: number }[]>();
  for (const r of rows) {
    const d = docsOf(r.passage?.contentMd ?? '');
    if (docs === 'single' && d > 1) continue;
    if (docs === 'multi' && d < 2) continue;
    if (typeof docs === 'number' && d !== docs) continue;
    const g = groups.get(r.passageId!) ?? [];
    g.push({ id: r.id, o: r.orderInPassage ?? 0 });
    groups.set(r.passageId!, g);
  }
  const all = [...groups.values()].flat().map((x) => x.id);
  if (!all.length) return [];
  const seen = await prisma.$queryRaw<{ question_id: string; wrong: boolean; last: Date | null }[]>`
    SELECT aa.question_id::text AS question_id, bool_or(aa.is_correct = false) AS wrong, max(COALESCE(aa.answered_at, ea.submitted_at)) AS last
    FROM attempt_answers aa JOIN exam_attempts ea ON ea.id = aa.attempt_id
    WHERE ea.user_id = ${userId}::uuid AND aa.question_id = ANY(${all}::uuid[]) AND aa.selected IS NOT NULL
    GROUP BY aa.question_id`;
  const by = new Map(seen.map((x) => [x.question_id, x]));
  const scored = [...groups.values()].map((g) => {
    const fresh = g.filter((x) => !by.has(x.id)).length;
    const wrong = g.filter((x) => by.get(x.id)?.wrong).length;
    const last = Math.max(0, ...g.map((x) => by.get(x.id)?.last?.getTime() ?? 0));
    // 0 = còn câu mới, 1 = có câu từng sai, 2 = đã làm hết đúng (làm lâu nhất trước)
    return { g, rank: fresh ? 0 : wrong ? 1 : 2, last, r: Math.random() };
  });
  scored.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? a.last - b.last : a.r - b.r));
  return scored.slice(0, n).map((x) => x.g.sort((a, b) => a.o - b.o).map((q) => q.id));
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

    if (body.kind === 'P7_TYPE') {
      const meta = P7_TYPE_META[body.type as P7Type];
      const tag = await prisma.skillTag.findUnique({ where: { slug: meta.slug }, select: { id: true } });
      if (!tag) throw badRequest('Chưa gắn dạng câu hỏi Part 7 — chạy prisma/seed/p7-question-types.ts');
      const pool = await prisma.question.findMany({
        // bỏ bài đọc sơ cấp A1–A2 (không đúng độ khó TOEIC)
        where: { part: 'TOEIC_P7', status: 'PUBLISHED', deletedAt: null, tagIds: { has: tag.id }, passageId: { not: null }, NOT: [{ passage: { contentMd: { startsWith: VI_ONLY_PREFIX } } }, { level: { in: ['A1', 'A2'] } }] },
        select: { id: true },
      });
      const ids = await groupByPassage(await pickPrioritized(userId, pool.map((q) => q.id), body.count));
      return createReadingAttempt({ userId, questionIds: ids, mode: 'PART_SESSION', timeLimitSec: null, meta: { kind: 'P7_TYPE', tag: tag.id, label: `Part 7 · ${meta.name}` }, userAgent: ua });
    }
    if (body.kind === 'P7_MULTI') {
      const ids = await pickPassages(userId, { part: 'TOEIC_P7' }, body.sets, body.docs ?? 'multi');
      const label = body.docs === 3 ? 'Part 7 · Đoạn ba' : body.docs === 2 ? 'Part 7 · Đoạn kép' : 'Part 7 · Đoạn kép / ba';
      return createReadingAttempt({ userId, questionIds: ids, mode: 'PART_SESSION', timeLimitSec: null, meta: { kind: 'P7_MULTI', label: `${label} · ${body.sets} bộ` }, userAgent: ua });
    }
    if (body.kind === 'P7_SKIM') {
      const ids = await pickPassages(userId, { part: 'TOEIC_P7', OR: [{ level: null }, { level: { notIn: ['A1', 'A2'] } }] }, body.passages, 'single');
      return createReadingAttempt({ userId, questionIds: ids, mode: 'PART_SESSION', timeLimitSec: null, meta: { kind: 'P7_SKIM', label: `Đọc lướt – tìm nhanh · ${body.passages} đoạn`, skim: true }, userAgent: ua });
    }
    if (body.kind === 'P6_TEXT') {
      const ids = await pickPassages(userId, { part: 'TOEIC_P6' }, body.passages);
      return createReadingAttempt({ userId, questionIds: ids, mode: 'PART_SESSION', timeLimitSec: null, meta: { kind: 'P6_TEXT', label: `Part 6 · ${body.passages} đoạn văn` }, userAgent: ua });
    }

    if (body.kind === 'R_SIM') {
      const full = body.size === 'FULL';
      const n = full ? { p5: 30, p6: 4, p7: 54, triple: 3, double: 2 } : { p5: 15, p6: 2, p7: 27, triple: 1, double: 1 };
      // Part 5: câu đề thật, thiếu thì lấy kho bài tập
      const real = await prisma.question.findMany({ where: { ...P5_BASE, mockTestQuestionQuestions: { some: {} } }, select: { id: true } });
      let p5 = await pickPrioritized(userId, real.map((q) => q.id), n.p5);
      if (p5.length < n.p5) {
        const more = await prisma.question.findMany({ where: { ...P5_BASE, id: { notIn: p5 }, skill: { in: ['GRAMMAR', 'VOCABULARY'] } }, select: { id: true }, take: 2000 });
        p5 = [...p5, ...(await pickPrioritized(userId, more.map((q) => q.id), n.p5 - p5.length))];
      }
      const p6 = await pickPassages(userId, { part: 'TOEIC_P6' }, n.p6);
      const triple = await pickPassages(userId, { part: 'TOEIC_P7' }, n.triple, 3);
      const double = await pickPassages(userId, { part: 'TOEIC_P7' }, n.double, 2);
      // Đoạn đơn: lấy trọn đoạn tới khi đủ số câu Part 7 (đoạn cuối có thể dư 1–2 câu)
      const need = n.p7 - triple.length - double.length;
      const singles: string[] = [];
      for (const g of await pickPassageGroups(userId, { part: 'TOEIC_P7', OR: [{ level: null }, { level: { notIn: ['A1', 'A2'] } }] }, 40, 'single')) {
        if (singles.length >= need) break;
        if (g.length > 5) continue;
        singles.push(...g);
      }
      const ids = [...p5, ...p6, ...singles, ...double, ...triple];
      const minutes = full ? 75 : 38;
      return createReadingAttempt({ userId, questionIds: ids, mode: 'DRILL', timeLimitSec: minutes * 60, meta: { kind: 'R_SIM', label: `Mô phỏng Reading · ${ids.length} câu / ${minutes} phút` }, userAgent: ua });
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

/**
 * GET /learner/reading/sim/:id — phân tích lượt mô phỏng Reading đã nộp:
 * điểm quy đổi, từng Part (đúng / tổng / thời gian so với chuẩn / phút xong Part so với mốc), dạng câu Part 7, câu bỏ trống.
 */
readingRouter.get(
  '/reading/sim/:id',
  handler(async (req) => {
    const userId = me(req).id;
    const at = await prisma.examAttempt.findUnique({ where: { id: String(req.params.id) }, include: { attemptAnswerAttempts: { include: { question: { select: { part: true, tagIds: true } } } } } });
    if (!at || at.userId !== userId) throw notFound('Lượt làm bài');
    if (readingMetaOf(at.clientInfo)?.kind !== 'R_SIM') throw badRequest('Không phải lượt mô phỏng Reading');
    if (at.status === 'IN_PROGRESS') throw forbidden('Lượt mô phỏng chưa nộp');
    const order = (at.questionOrder as { questionId: string }[]).map((o) => o.questionId);
    const ans = new Map(at.attemptAnswerAttempts.map((a) => [a.questionId, a]));
    const total = order.length;
    const correct = at.attemptAnswerAttempts.filter((a) => a.isCorrect).length;
    const limitSec = at.timeLimitSec ?? 75 * 60;
    const scale = limitSec / (75 * 60);
    // Mốc chuẩn (phút xong từng Part) theo tỉ lệ thời gian của đề: 10 / 18 / 73 phút trên 75
    const MILESTONE: Record<RPart, number> = { TOEIC_P5: 10 * 60, TOEIC_P6: 18 * 60, TOEIC_P7: 73 * 60 };
    let cum = 0;
    const parts = READING_PARTS.map((part) => {
      const ids = order.filter((id) => ans.get(id)?.question.part === part);
      const rows = ids.map((id) => ans.get(id)!);
      const timeSec = Math.round(rows.reduce((t, r) => t + (r.timeSpentMs ?? 0), 0) / 1000);
      cum += timeSec;
      return {
        part: partToFe(part),
        total: ids.length,
        correct: rows.filter((r) => r.isCorrect).length,
        blank: rows.filter((r) => r.isCorrect === null || !r.selected).length,
        timeSec,
        targetSec: ids.length * PACE_SEC[part],
        finishedAtSec: cum,
        milestoneSec: Math.round(MILESTONE[part] * scale),
      };
    }).filter((p) => p.total > 0);
    // Dạng câu Part 7 trong lượt này
    const typeTags = await prisma.skillTag.findMany({ where: { slug: { in: P7_TYPES.map((t) => P7_TYPE_META[t].slug) } }, select: { id: true, slug: true } });
    const p7 = at.attemptAnswerAttempts.filter((a) => a.question.part === 'TOEIC_P7');
    const types = P7_TYPES.map((t) => {
      const tagId = typeTags.find((x) => x.slug === P7_TYPE_META[t].slug)?.id;
      const rows = p7.filter((a) => tagId && a.question.tagIds.includes(tagId));
      return { type: t, name: P7_TYPE_META[t].name, total: rows.length, correct: rows.filter((r) => r.isCorrect).length };
    }).filter((x) => x.total > 0);
    // Quy đổi: bài đủ 100 câu dùng bảng ETS trực tiếp; nửa đề quy theo tỉ lệ đúng
    const score = await toeicScaled('READING', correct, total);
    return { attemptId: at.id, total, correct, score, timeSpentSec: at.timeSpentSec ?? 0, limitSec, parts, types, submittedAt: at.submittedAt?.toISOString() ?? null };
  })
);

/**
 * POST /learner/reading/words { word, sentence, meaning? } — lưu từ gặp trong đoạn văn vào sổ từ (thẻ SRS):
 * có trong từ điển → dùng mục từ điển; chưa có → cần nghĩa do học viên nhập (thêm vào kho tra cứu).
 * Câu chứa từ trong đoạn được giữ ở users.settings.readingWords (tối đa 300 từ gần nhất).
 */
/** Lưu một từ vào sổ từ ("Từ cần nhớ" + thẻ SRS). Dùng cho nút lưu khi đọc và cho flashcard khoá học (từ quên nhiều lần). */
export async function saveWordToNotes(userId: string, body: { word: string; sentence?: string; meaning?: string }) {
  // từ hoặc cụm từ (tối đa 6 từ): "take over", "in charge of"
  const head = body.word.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z' -]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!head || head.split(' ').length > 6) throw badRequest('Chỉ lưu một từ hoặc cụm từ ngắn (tối đa 6 từ)');
  // từ điển chung trước; không có thì từ riêng của chính học viên (từ học viên khác tự thêm không dùng chung)
  const find = (createdById: string | null) =>
    prisma.word.findFirst({ where: { headword: { equals: head, mode: 'insensitive' }, createdById }, orderBy: { topicId: 'asc' }, select: { id: true, headword: true, meaningVi: true } });
  let word = (await find(null)) ?? (await find(userId));
  await assertSrsRoom(userId, word?.id ?? null);
  if (!word) {
    if (!body.meaning) throw notFound(`Từ "${head}" chưa có trong từ điển — nhập nghĩa để lưu`);
    word = await prisma.word.create({ data: { headword: head, pos: head.includes(' ') ? 'phrase' : 'word', meaningVi: body.meaning, exampleEn: body.sentence || null, topicId: null, createdById: userId }, select: { id: true, headword: true, meaningVi: true } });
  }
  await prisma.srsCard.upsert({ where: { userId_wordId: { userId, wordId: word.id } }, create: { userId, wordId: word.id }, update: {} });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { settings: true } });
  const settings = (user.settings ?? {}) as Record<string, unknown>;
  const entry: SavedWord = { wordId: word.id, word: word.headword, meaning: word.meaningVi, sentence: body.sentence ?? '', savedAt: new Date().toISOString() };
  const list = [entry, ...savedWordsOf(settings).filter((w) => w.wordId !== word!.id)].slice(0, 300);
  await prisma.user.update({ where: { id: userId }, data: { settings: { ...settings, readingWords: list } as Prisma.InputJsonValue } });
  return entry;
}
/** Từ đã có trong "Từ cần nhớ" chưa */
export async function isWordSaved(userId: string, word: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { settings: true } });
  const w = word.toLowerCase().trim();
  return savedWordsOf(user?.settings).some((x) => x.word.toLowerCase() === w);
}

readingRouter.post(
  '/reading/words',
  handler(async (req) => {
    const body = parse(z.object({ word: z.string().trim().min(1).max(60), sentence: z.string().trim().max(600).default(''), meaning: z.string().trim().max(300).optional() }), req.body);
    return saveWordToNotes(me(req).id, body);
  })
);

/** GET /learner/reading/words — toàn bộ từ / cụm từ đã lưu (để tô sáng trong bài đọc, script, lời giải) */
readingRouter.get(
  '/reading/words',
  handler(async (req) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id }, select: { settings: true } });
    return savedWordsOf(user.settings);
  })
);

/** DELETE /learner/reading/words/:wordId — bỏ tô sáng (xoá khỏi danh sách đã lưu; thẻ ôn SRS giữ nguyên) */
readingRouter.delete(
  '/reading/words/:wordId',
  handler(async (req) => {
    const userId = me(req).id;
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { settings: true } });
    const settings = (user.settings ?? {}) as Record<string, unknown>;
    const list = savedWordsOf(settings).filter((w) => w.wordId !== req.params.wordId);
    await prisma.user.update({ where: { id: userId }, data: { settings: { ...settings, readingWords: list } as Prisma.InputJsonValue } });
    return { ok: true };
  })
);
