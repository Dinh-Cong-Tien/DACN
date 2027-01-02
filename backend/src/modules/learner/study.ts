/** Sổ tay lỗi sai, ôn tập SM-2 (luồng #9), flashcard từ vựng, chép chính tả. */
import { Router } from 'express';
import { pid } from './learner.shared';
import { z } from 'zod';
import type { MistakeCause, Prisma, SrsCard, Word } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, forbidden, handler, me, notFound, parse } from '../../core/http';
import { GRAMMAR_ALIASES } from '@toeic-vstep/shared';
import { PART_NAME, partToFe, srsDueWhere, MISTAKE_RETRY_TO_RESOLVE, recordMistakeRetry, correctKeyOf, feToParts, fsrsSchedule, recordActivity, reviewStatusOf, vnDate, VN_OFFSET, selectedKeyOf, toIQuestion } from './learner.shared';
import { evaluateAchievements } from './progress';
import { dueCourseCards } from './course-cards';
import { assertActiveMember, assertWorkable, toAssignmentScale } from './assignment-rules';
import { lockedQuestionIds } from '../catalog/tests';
import { assertSrsRoom, assertWithin, srsWordRoom, vipExams } from '../../core/entitlements';

export const studyRouter = Router();

const CAUSES = ['GRAMMAR', 'VOCABULARY', 'LISTENING', 'READING', 'TIME_PRESSURE', 'CARELESS', 'UNCLASSIFIED'] as const;
const SOURCE_LABEL: Record<string, string> = { MOCK_TEST: 'Đề thi thử', PRACTICE: 'Luyện tập', PLACEMENT: 'Bài test đầu vào', LESSON_QUIZ: 'Bài kiểm tra bài học', ASSIGNMENT: 'Bài được giao', DRILL: 'Luyện điểm yếu' };

// ---------------- Mistake DTO ----------------
const mistakeInclude = {
  question: { include: { passage: true } },
  tag: { select: { id: true, name: true } },
  lastAttempt: { include: { test: { select: { title: true } } } },
  srsCardMistakes: true,
} satisfies Prisma.MistakeEntryInclude;
type MistakeRow = Prisma.MistakeEntryGetPayload<{ include: typeof mistakeInclude }>;

function toMistake(m: MistakeRow) {
  const card = m.srsCardMistakes[0];
  return {
    id: m.id,
    question: toIQuestion(m.question, true),
    userAnswer: selectedKeyOf(m.lastWrongAnswer) ?? '',
    correctAnswer: correctKeyOf(m.question),
    cause: m.cause,
    source: m.lastAttempt?.test?.title ?? SOURCE_LABEL[m.source] ?? m.source,
    date: m.lastWrongAt.toISOString(),
    count: m.wrongCount,
    isResolved: m.isResolved,
    /** Số lần làm lại đúng (cách ngày) / số lần cần để tự gỡ */
    retry: { done: m.correctStreak, need: MISTAKE_RETRY_TO_RESOLVE },
    resolvedBy: m.resolvedBy ?? undefined,
    nextReviewAt: (card?.nextReviewAt ?? m.lastWrongAt).toISOString(),
    note: m.note ?? undefined,
    cardId: card?.id,
    /** nhóm trong sổ lỗi: theo chủ điểm (tag) nếu có, không thì theo Part */
    group: m.tag ? { key: `tag:${m.tag.id}`, label: m.tag.name } : { key: `part:${partToFe(m.question.part)}`, label: PART_NAME[partToFe(m.question.part)] ?? partToFe(m.question.part) },
  };
}

/**
 * Luyện câu TƯƠNG TỰ lỗi sai: cùng chủ điểm (tag) của các lỗi được chọn (không có tag → cùng Part), độ khó gần độ khó TB
 * của câu đã sai (|irt_b − b̄| nhỏ nhất, chọn ngẫu nhiên trong nhóm gần), bỏ câu đang nằm trong sổ lỗi, câu đã làm 14 ngày qua
 * và câu bị khoá (đề VIP khi chưa có gói / đề đang thi dở). Trả questionIds → client mở phiên luyện (POST /attempts questionIds).
 */
studyRouter.post(
  '/mistakes/similar',
  handler(async (req) => {
    const userId = me(req).id;
    const b = parse(z.object({ mistakeIds: z.array(z.string().uuid()).min(1).max(50).optional(), groupKey: z.string().max(80).optional(), count: z.number().int().min(3).max(20).default(10) }), req.body);
    if (!b.mistakeIds && !b.groupKey) throw badRequest('Chọn lỗi sai hoặc nhóm lỗi để luyện');
    const tagKey = b.groupKey?.startsWith('tag:') ? b.groupKey.slice(4) : undefined;
    const partKey = b.groupKey?.startsWith('part:') ? b.groupKey.slice(5) : undefined;
    const seeds = await prisma.mistakeEntry.findMany({
      where: {
        userId,
        ...(b.mistakeIds ? { id: { in: b.mistakeIds } } : tagKey ? { tagId: tagKey, isResolved: false } : { tagId: null, isResolved: false, question: { part: { in: feToParts(partKey ?? 'PART_5') } } }),
      },
      select: { tagId: true, question: { select: { id: true, part: true, examType: true, irtB: true, tagIds: true } } },
      take: 50,
    });
    if (!seeds.length) throw notFound('Lỗi sai');
    const tags = [...new Set(seeds.flatMap((s) => (s.tagId ? [s.tagId] : s.question.tagIds)))];
    const parts = [...new Set(seeds.map((s) => s.question.part))];
    const examType = seeds[0].question.examType;
    const bMean = seeds.reduce((a, s) => a + Number(s.question.irtB), 0) / seeds.length;
    const pool = await prisma.$queryRaw<{ id: string; b: number }[]>`
      SELECT q.id::text, q.irt_b::float8 AS b FROM questions q
      WHERE q.status = 'PUBLISHED' AND q.deleted_at IS NULL AND q.exam_type::text = ${examType}
        AND q.type::text NOT IN ('ESSAY', 'SPEAKING_RESPONSE')
        AND (${tags.length > 0} AND q.tag_ids && ${tags}::uuid[] OR ${tags.length === 0} AND q.part::text = ANY(${parts}::text[]))
        AND NOT EXISTS (SELECT 1 FROM mistake_entries m WHERE m.user_id = ${userId}::uuid AND m.question_id = q.id)
        AND NOT EXISTS (SELECT 1 FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id
                        WHERE e.user_id = ${userId}::uuid AND a.question_id = q.id AND a.answered_at > now() - interval '14 days')
      ORDER BY abs(q.irt_b::float8 - ${bMean}) LIMIT ${b.count * 4}`;
    const locked = await lockedQuestionIds(pool.map((p) => p.id), await vipExams(userId), userId);
    const free = pool.filter((p) => !locked.has(p.id));
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    const questionIds = free.slice(0, b.count).map((p) => p.id);
    if (!questionIds.length) throw badRequest('Chưa có câu tương tự chưa làm — hãy ôn lại các lỗi trong sổ', 'NO_SIMILAR');
    return { questionIds, basis: tags.length ? 'TAG' : 'PART', targetB: Math.round(bMean * 100) / 100 };
  })
);

/** Luyện theo CHỦ ĐIỂM ngữ pháp (trang /app/grammar/:slug): câu gắn tag của chủ điểm, ưu tiên câu chưa làm 14 ngày qua.
 *  Trước đây nút "Luyện 10 câu" mở phiên Part 5 chung → câu không thuộc chủ điểm, tiến độ chủ điểm không tăng. */
studyRouter.post(
  '/grammar/:slug/practice',
  handler(async (req) => {
    const userId = me(req).id;
    const { count } = parse(z.object({ count: z.number().int().min(3).max(20).default(10) }), req.body ?? {});
    const slug = GRAMMAR_ALIASES[String(req.params.slug)] ?? String(req.params.slug);
    const topic = await prisma.grammarTopic.findFirst({ where: { slug, deletedAt: null }, select: { tagId: true, title: true } });
    if (!topic) throw notFound('Chủ điểm ngữ pháp');
    if (!topic.tagId) throw badRequest('Chủ điểm này chưa có câu luyện', 'NO_QUESTIONS');
    const pool = await prisma.$queryRaw<{ id: string; recent: boolean }[]>`
      SELECT q.id::text, EXISTS (SELECT 1 FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id
                                 WHERE e.user_id = ${userId}::uuid AND a.question_id = q.id AND a.answered_at > now() - interval '14 days') AS recent
      FROM questions q
      WHERE q.status = 'PUBLISHED' AND q.deleted_at IS NULL AND q.type::text NOT IN ('ESSAY', 'SPEAKING_RESPONSE') AND ${topic.tagId}::uuid = ANY(q.tag_ids)
      ORDER BY random() LIMIT ${count * 6}`;
    const locked = await lockedQuestionIds(pool.map((p) => p.id), await vipExams(userId), userId);
    const free = pool.filter((p) => !locked.has(p.id)).sort((a, b) => Number(a.recent) - Number(b.recent));
    const questionIds = free.slice(0, count).map((p) => p.id);
    if (!questionIds.length) throw badRequest('Chủ điểm này chưa có câu luyện', 'NO_QUESTIONS');
    return { questionIds, title: topic.title };
  })
);

studyRouter.get(
  '/mistakes',
  handler(async (req) => {
    const q = parse(
      z.object({
        cause: z.enum(CAUSES).optional(),
        part: z.string().optional(),
        resolved: z.enum(['true', 'false']).optional(),
        due: z.enum(['true']).optional(),
      }),
      req.query
    );
    const where: Prisma.MistakeEntryWhereInput = {
      userId: me(req).id,
      ...(q.cause ? { cause: q.cause } : {}),
      ...(q.part ? { question: { part: { in: feToParts(q.part) } } } : {}),
      ...(q.resolved ? { isResolved: q.resolved === 'true' } : {}),
      ...(q.due ? { srsCardMistakes: { some: { nextReviewAt: { lte: new Date() }, status: { not: 'SUSPENDED' } } } } : {}),
    };
    const rows = await prisma.mistakeEntry.findMany({ where, include: mistakeInclude, orderBy: { lastWrongAt: 'desc' }, take: 500 });
    return rows.map(toMistake);
  })
);

studyRouter.patch(
  '/mistakes/:id',
  handler(async (req) => {
    const body = parse(z.object({ note: z.string().max(2000).nullable().optional(), cause: z.enum(CAUSES).optional(), isResolved: z.boolean().optional() }), req.body);
    const m = await prisma.mistakeEntry.findUnique({ where: { id: pid(req) } });
    if (!m || m.userId !== me(req).id) throw notFound('Lỗi sai');
    // đặt lại đúng trạng thái đang có → không đụng mốc / cách gỡ (bấm "Đã hiểu" trên lỗi đã tự gỡ không biến RETRY thành USER)
    if (body.isResolved === m.isResolved) body.isResolved = undefined;
    const updated = await prisma.mistakeEntry.update({
      where: { id: m.id },
      data: {
        note: body.note,
        cause: body.cause as MistakeCause | undefined,
        causeSource: body.cause ? 'USER' : undefined,
        isResolved: body.isResolved,
        resolvedAt: body.isResolved === undefined ? undefined : body.isResolved ? new Date() : null,
        // tự bấm "Đã hiểu": gỡ khỏi sổ nhưng KHÔNG tính là làm lại (việc hôm nay, lộ trình chỉ đếm làm lại thật)
        resolvedBy: body.isResolved === undefined ? undefined : body.isResolved ? 'USER' : null,
        ...(body.isResolved === false ? { correctStreak: 0, lastCorrectAt: null } : {}),
      },
      include: mistakeInclude,
    });
    if (body.isResolved !== undefined) {
      await prisma.srsCard.updateMany({ where: { mistakeId: m.id }, data: { status: body.isResolved ? 'MASTERED' : 'LEARNING' } });
      if (body.isResolved) await evaluateAchievements(m.userId).catch(() => undefined);
    }
    return toMistake(updated);
  })
);

studyRouter.delete(
  '/mistakes/:id',
  handler(async (req) => {
    const m = await prisma.mistakeEntry.findUnique({ where: { id: pid(req) } });
    if (!m || m.userId !== me(req).id) throw notFound('Lỗi sai');
    await prisma.mistakeEntry.delete({ where: { id: m.id } }); // srs_cards xoá theo CASCADE
    return { ok: true };
  })
);

// ---------------- VocabWord DTO ----------------
function toVocabWord(w: Word & { topic?: { name: string } | null }, card?: SrsCard | null, lastQuality?: number) {
  return {
    id: w.id,
    word: w.headword,
    ipa: w.ipaUs ?? w.ipaUk ?? '',
    ipaUk: w.ipaUk ?? undefined,
    pos: w.pos,
    meaningVi: w.meaningVi,
    meaningEn: w.meaningEn ?? undefined,
    example: w.exampleEn ?? '',
    exampleVi: w.exampleVi ?? undefined,
    imageUrl: w.imageUrl ?? undefined,
    audioUrl: w.audioUrl ?? undefined,
    topic: w.topic?.name ?? '',
    topicId: w.topicId ?? undefined,
    status: reviewStatusOf(card?.status),
    isLearning: !!card,
    nextReviewAt: (card?.nextReviewAt ?? new Date()).toISOString(),
    easeFactor: card ? Number(card.easeFactor) : 2.5,
    intervalDays: card?.intervalDays ?? 0,
    repetitions: card?.repetitions ?? 0,
    cardId: card?.id,
    /** Mức chấm gần nhất (1 Quên · 3 Khó · 4 Nhớ · 5 Dễ) — để chia sổ từ theo mức nhớ */
    lastQuality,
  };
}

/** Mức chấm gần nhất của từng thẻ (từ nhật ký ôn) */
async function lastQualities(cardIds: string[]) {
  if (!cardIds.length) return new Map<string, number>();
  const rows = await prisma.$queryRaw<{ card_id: string; quality: number }[]>`
    SELECT DISTINCT ON (card_id) card_id::text, quality FROM srs_review_logs
    WHERE card_id = ANY(${cardIds}::uuid[]) ORDER BY card_id, created_at DESC`;
  return new Map(rows.map((r) => [r.card_id, Number(r.quality)]));
}

/** VocabTopic kèm số từ đã học của tôi */
studyRouter.get(
  '/vocab/topics',
  handler(async (req) => {
    const userId = me(req).id;
    const topics = await prisma.vocabTopic.findMany({ where: { deletedAt: null }, orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }] });
    const learned = await prisma.$queryRaw<{ topic_id: string; n: bigint }[]>`
      SELECT w.topic_id, count(*) AS n FROM srs_cards c JOIN words w ON w.id = c.word_id
      WHERE c.user_id = ${userId}::uuid AND c.status IN ('REVIEWING','MASTERED') GROUP BY w.topic_id`;
    const lmap = new Map(learned.map((l) => [l.topic_id, Number(l.n)]));
    return topics.map((t) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      icon: t.icon ?? 'BookOpen',
      total: t.wordsCount,
      learned: lmap.get(t.id) ?? 0,
      gradient: t.themeGradient ?? 'from-indigo-500 to-violet-500',
      examType: t.examType ?? undefined,
      level: t.level ?? undefined,
      isFree: t.isFree,
    }));
  })
);

studyRouter.get(
  '/vocab/topics/:id/words',
  handler(async (req) => {
    const userId = me(req).id;
    const topic = await prisma.vocabTopic.findFirst({ where: { deletedAt: null, OR: [{ id: /^[0-9a-f-]{36}$/i.test(pid(req)) ? pid(req) : undefined }, { slug: pid(req) }] } });
    if (!topic) throw notFound('Bộ từ vựng');
    const words = await prisma.word.findMany({ where: { topicId: topic.id }, include: { topic: { select: { name: true } } }, orderBy: [{ orderInTopic: 'asc' }, { headword: 'asc' }] });
    const cards = await prisma.srsCard.findMany({ where: { userId, wordId: { in: words.map((w) => w.id) } } });
    const cmap = new Map(cards.map((c) => [c.wordId, c]));
    return { topic: { id: topic.id, slug: topic.slug, name: topic.name, icon: topic.icon ?? 'BookOpen', total: words.length }, words: words.map((w) => toVocabWord(w, cmap.get(w.id))) };
  })
);

/** Từ trong sổ ôn tập của tôi (MOCK_VOCAB) */
studyRouter.get(
  '/vocab/my-words',
  handler(async (req) => {
    const cards = await prisma.srsCard.findMany({
      where: { userId: me(req).id, wordId: { not: null } },
      include: { word: { include: { topic: { select: { name: true } } } } },
      orderBy: { nextReviewAt: 'asc' },
      take: 1000,
    });
    const lq = await lastQualities(cards.map((c) => c.id));
    return cards.filter((c) => c.word).map((c) => toVocabWord(c.word!, c, lq.get(c.id)));
  })
);

/**
 * Học viên tự đặt lại tiến độ từ vựng của CHÍNH MÌNH: xoá thẻ SRS của từ (nhật ký ôn xoá theo CASCADE)
 * → mọi từ về "chưa học", nhóm Quên/Khó/Nhớ/Dễ trống. Không đụng thẻ câu sai, flashcard khoá học, XP/chuỗi ngày.
 */
studyRouter.post(
  '/vocab/reset',
  handler(async (req) => {
    const r = await prisma.srsCard.deleteMany({ where: { userId: me(req).id, wordId: { not: null } } });
    return { removed: r.count };
  })
);

/** Thêm từ vào ôn tập (tạo thẻ SRS); body.wordIds hoặc topicId (cả bộ) */
studyRouter.post(
  '/vocab/learn',
  handler(async (req) => {
    const userId = me(req).id;
    const body = parse(
      z.object({ wordIds: z.array(z.string().uuid()).max(500).optional(), topicId: z.string().uuid().optional(), headwords: z.array(z.string().trim().min(1).max(60)).max(100).optional() }),
      req.body
    );
    let ids = body.wordIds ?? [];
    let unknown: string[] = [];
    // Từ dạng chữ (vd. từ nghe sót khi chép chính tả): khớp headword trong kho từ có nghĩa, thử cả dạng gốc (bỏ -s/-es/-ed/-ing)
    if (body.headwords?.length) {
      const norm = [...new Set(body.headwords.map((w) => w.toLowerCase().replace(/[^a-z'-]/g, '')).filter((w) => w.length >= 3))];
      const forms = (w: string) => [w, w.replace(/'s$/, ''), w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ed$/, ''), w.replace(/ed$/, 'e'), w.replace(/ing$/, ''), w.replace(/ing$/, 'e')].filter((x) => x.length >= 3);
      const all = [...new Set(norm.flatMap(forms))];
      const found = all.length
        ? await prisma.$queryRaw<{ id: string; hw: string }[]>`
            SELECT DISTINCT ON (lower(headword)) id::text, lower(headword) AS hw FROM words
            WHERE lower(headword) = ANY(${all}::text[]) AND coalesce(meaning_vi, '') <> ''
            ORDER BY lower(headword), (topic_id IS NULL), created_at`
        : [];
      const byHw = new Map(found.map((f) => [f.hw, f.id]));
      for (const w of norm) {
        const hit = forms(w).map((f) => byHw.get(f)).find(Boolean);
        if (hit) ids.push(hit);
        else unknown.push(w);
      }
      if (!ids.length) return { added: 0, limited: false, limit: null, matched: 0, unknown };
    }
    if (body.topicId) {
      const topic = await prisma.vocabTopic.findUnique({ where: { id: body.topicId } });
      if (!topic) throw notFound('Bộ từ vựng');
      ids = [...ids, ...(await prisma.word.findMany({ where: { topicId: topic.id }, select: { id: true } })).map((w) => w.id)];
    }
    if (!ids.length) throw badRequest('Chưa chọn từ');
    let fresh = [...new Set(ids)];
    // giới hạn thẻ từ theo gói: chỉ thêm tới số còn trống (từ đã có thẻ không tính)
    const room = await srsWordRoom(userId);
    let limited = false;
    if (room.room !== null) {
      const has = new Set((await prisma.srsCard.findMany({ where: { userId, wordId: { in: fresh } }, select: { wordId: true } })).map((c) => c.wordId));
      fresh = fresh.filter((id) => !has.has(id));
      if (fresh.length > room.room) {
        if (!room.room) assertWithin({ limit: room.limit }, room.used, 'từ trong sổ ôn tập (SRS)');
        fresh = fresh.slice(0, room.room);
        limited = true;
      }
    }
    const r = await prisma.srsCard.createMany({ data: fresh.map((wordId) => ({ userId, wordId })), skipDuplicates: true });
    return { added: r.count, limited, limit: room.limit, matched: ids.length, unknown };
  })
);

/**
 * Thêm từ vào sổ từ cá nhân: từ đã có trong kho (khớp headword) thì dùng lại, chưa có thì thêm vào kho tra cứu (topic NULL).
 * Sau đó tạo thẻ SRS để từ xuất hiện trong lịch ôn.
 */
studyRouter.post(
  '/vocab/custom',
  handler(async (req) => {
    const userId = me(req).id;
    const body = parse(
      z.object({ word: z.string().trim().min(1).max(80), meaning: z.string().trim().min(1).max(500), example: z.string().trim().max(500).optional(), pos: z.string().trim().max(12).optional() }),
      req.body
    );
    // từ điển chung trước, rồi từ riêng của chính học viên; từ mới tạo thuộc riêng người tạo (không lẫn vào từ điển chung)
    const find = (createdById: string | null) => prisma.word.findFirst({ where: { headword: { equals: body.word, mode: 'insensitive' }, createdById }, orderBy: { topicId: 'asc' } });
    const existing = (await find(null)) ?? (await find(userId));
    // kiểm tra giới hạn TRƯỚC khi tạo từ mới (không để lại từ mồ côi khi bị chặn)
    await assertSrsRoom(userId, existing?.id ?? null);
    const word =
      existing ??
      (await prisma.word.create({ data: { headword: body.word, pos: body.pos || 'word', meaningVi: body.meaning, exampleEn: body.example || null, topicId: null, createdById: userId } }));
    const card = await prisma.srsCard.upsert({
      where: { userId_wordId: { userId, wordId: word.id } },
      create: { userId, wordId: word.id },
      update: {},
      include: { word: { include: { topic: { select: { name: true } } } } },
    });
    return toVocabWord(card.word!, card);
  })
);

// ---------------- Ôn tập SM-2 ----------------
studyRouter.get(
  '/review/due',
  handler(async (req) => {
    const userId = me(req).id;
    const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) }), req.query);
    const now = new Date();
    // thẻ của lỗi sai đã gỡ không còn đến hạn (gỡ bằng tay / hiệu đính đáp án / dữ liệu cũ)
    const live = { OR: [{ mistakeId: null }, { mistake: { isResolved: false } }] };
    const cards = await prisma.srsCard.findMany({
      where: srsDueWhere(userId, now),
      include: { word: { include: { topic: { select: { name: true } } } }, mistake: { include: mistakeInclude } },
      orderBy: { nextReviewAt: 'asc' },
      take: limit,
    });
    const dueWhere = srsDueWhere(userId, now);
    // Đếm đủ số thẻ đến hạn (danh sách chỉ trả `limit` thẻ) — các trang hiện tổng phải dùng số này
    const [srsDue, dueMistakes, upcoming, courses] = await Promise.all([
      prisma.srsCard.count({ where: dueWhere }),
      prisma.srsCard.count({ where: { ...dueWhere, mistakeId: { not: null } } }),
      prisma.srsCard.count({ where: { userId, status: { not: 'SUSPENDED' }, nextReviewAt: { gt: now, lte: new Date(now.getTime() + 7 * 86400_000) }, ...live } }),
      dueCourseCards(userId, now.getTime()),
    ]);
    // Một hàng "Hôm nay cần ôn": câu sai + sổ từ (SRS) + flashcard khoá học (theo buổi)
    const dueCourseWords = courses.reduce((a, c) => a + c.due, 0);
    return {
      totalDue: srsDue + dueCourseWords,
      dueMistakes,
      dueWords: srsDue - dueMistakes,
      dueCourseWords,
      courses,
      upcoming7d: upcoming + courses.reduce((a, c) => a + c.upcoming7d, 0),
      words: cards.filter((c) => c.word).map((c) => toVocabWord(c.word!, c)),
      mistakes: cards.filter((c) => c.mistake).map((c) => toMistake(c.mistake!)),
    };
  })
);

const reviewBody = z
  .object({
    cardId: z.string().uuid().optional(),
    wordId: z.string().uuid().optional(),
    mistakeId: z.string().uuid().optional(),
    quality: z.number().int().min(0).max(5),
    responseMs: z.number().int().min(0).max(600_000).optional(),
    /** Thẻ lỗi sai làm lại SAI: đáp án vừa chọn (cập nhật số lần sai + đáp án sai gần nhất trong Sổ tay) */
    selectedKey: z.string().max(8).optional(),
  })
  .refine((b) => b.cardId || b.wordId || b.mistakeId, 'Thiếu cardId / wordId / mistakeId');

// Luồng #9
studyRouter.post(
  '/review',
  handler(async (req) => {
    const userId = me(req).id;
    const body = parse(reviewBody, req.body);
    let card = body.cardId
      ? await prisma.srsCard.findUnique({ where: { id: body.cardId } })
      : body.wordId
        ? await prisma.srsCard.findUnique({ where: { userId_wordId: { userId, wordId: body.wordId } } })
        : await prisma.srsCard.findUnique({ where: { userId_mistakeId: { userId, mistakeId: body.mistakeId! } } });
    // Ôn từ chưa có thẻ (học flashcard lần đầu) → tạo thẻ
    if (!card && body.wordId) {
      await assertSrsRoom(userId, body.wordId);
      card = await prisma.srsCard.create({ data: { userId, wordId: body.wordId } });
    }
    if (!card) throw notFound('Thẻ ôn tập');
    if (card.userId !== userId) throw forbidden();
    // Thẻ lỗi sai: mỗi lần trả lời là một lần LÀM LẠI (luật tự gỡ có giãn cách riêng) — tính cả khi ôn trước hạn (luyện lỗi sai)
    if (card.mistakeId) await recordMistakeRetry(prisma, userId, [card.mistakeId], body.quality >= 3);
    // làm lại vẫn sai (luyện điểm yếu / ôn lỗi sai) → tính thêm 1 lần sai, như khi sai lại trong bài luyện
    if (card.mistakeId && body.quality < 3 && body.selectedKey)
      await prisma.mistakeEntry.updateMany({ where: { id: card.mistakeId, userId, isResolved: false }, data: { wrongCount: { increment: 1 }, lastWrongAnswer: { keys: [body.selectedKey] }, lastWrongAt: new Date() } });
    // Ôn TRƯỚC hạn (thẻ đã ôn, còn > 20 phút mới đến hạn): không đổi lịch, không tính lượt ôn, không cộng XP
    // (bấm ôn lại liên tục không farm được XP / không đẩy lịch ôn ra xa sai) — 20 phút cho bước học lại trong phiên
    // Riêng thẻ từ bấm Quên khi ôn trước hạn (ôn nhóm trong sổ từ) vẫn ghi nhận: quên là thật → học lại
    if (card.lastReviewedAt && card.nextReviewAt.getTime() > Date.now() + 20 * 60_000 && !(card.wordId && body.quality < 3)) {
      const fresh = card.mistakeId ? await prisma.srsCard.findUniqueOrThrow({ where: { id: card.id } }) : card;
      return { cardId: card.id, status: reviewStatusOf(card.status), intervalDays: card.intervalDays, easeFactor: Number(card.easeFactor), repetitions: card.repetitions, nextReviewAt: card.nextReviewAt.toISOString(), early: true as const, ...(fresh.status === 'MASTERED' ? { status: reviewStatusOf(fresh.status) } : {}) };
    }

    // FSRS-5: thẻ cũ (chưa có stability) được chuyển từ SM-2 ở lần ôn này
    const next = fsrsSchedule(
      { stability: card.fsrsStability, difficulty: card.fsrsDifficulty, state: card.fsrsState, easeFactor: Number(card.easeFactor), intervalDays: card.intervalDays, repetitions: card.repetitions, lapses: card.lapses, lastReviewAt: card.lastReviewedAt },
      body.quality
    );
    // Thẻ từ bấm Quên: bước học lại 10 phút (không phải ngày mai) — chấm lại ngay trong phiên vẫn được tính
    // (cửa sổ 20 phút ở trên) và từ quay lại danh sách đến hạn sau 10 phút; intervalDays vẫn 1 cho FSRS
    if (card.wordId && body.quality < 3) next.nextReviewAt = new Date(Date.now() + 10 * 60_000);
    const updated = await prisma.$transaction(async (tx) => {
      const c = await tx.srsCard.update({
        where: { id: card!.id },
        data: {
          easeFactor: next.easeFactor,
          intervalDays: next.intervalDays,
          repetitions: next.repetitions,
          lapses: next.lapses,
          status: next.status,
          nextReviewAt: next.nextReviewAt,
          lastReviewedAt: new Date(),
          fsrsStability: next.stability,
          fsrsDifficulty: next.difficulty,
          fsrsState: next.state,
        },
      });
      await tx.srsReviewLog.create({
        data: { cardId: c.id, userId, quality: body.quality, prevInterval: card!.intervalDays, newInterval: next.intervalDays, newEase: next.easeFactor, responseMs: body.responseMs },
      });
      if (c.mistakeId) {
        if (next.status === 'MASTERED') await tx.mistakeEntry.updateMany({ where: { id: c.mistakeId, isResolved: false }, data: { isResolved: true, resolvedAt: new Date(), resolvedBy: 'REVIEW' } });
        // lỗi vừa tự gỡ do làm lại đúng → thẻ thôi đến hạn (lịch FSRS không kéo thẻ của lỗi đã gỡ quay lại)
        else if ((await tx.mistakeEntry.findUnique({ where: { id: c.mistakeId }, select: { isResolved: true } }))?.isResolved)
          await tx.srsCard.update({ where: { id: c.id }, data: { status: 'MASTERED' } });
      }
      await recordActivity(tx, userId, { cards: 1, xp: body.quality >= 3 ? 2 : 1, source: 'CARDS' });
      return c;
    });
    if (next.status === 'MASTERED') await evaluateAchievements(userId).catch(() => undefined);
    return {
      cardId: updated.id,
      status: reviewStatusOf(updated.status),
      intervalDays: updated.intervalDays,
      easeFactor: Number(updated.easeFactor),
      repetitions: updated.repetitions,
      nextReviewAt: updated.nextReviewAt.toISOString(),
    };
  })
);

// ---------------- Chép chính tả ----------------
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/** So khớp từ theo LCS → đánh dấu đúng / thiếu / thừa */
function diffWords(ref: string[], typed: string[]) {
  const n = ref.length, m = typed.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = ref[i] === typed[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { word: string; status: 'ok' | 'missing' | 'extra' }[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (ref[i] === typed[j]) (out.push({ word: ref[i], status: 'ok' }), i++, j++);
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ word: ref[i++], status: 'missing' });
    else out.push({ word: typed[j++], status: 'extra' });
  }
  while (i < n) out.push({ word: ref[i++], status: 'missing' });
  while (j < m) out.push({ word: typed[j++], status: 'extra' });
  return { matched: dp[0][0], diff: out };
}

studyRouter.post(
  '/dictation',
  handler(async (req) => {
    const userId = me(req).id;
    const body = parse(
      z.object({ passageId: z.string().uuid(), typedText: z.string().max(20000), segmentIndex: z.number().int().min(0).optional(), replays: z.number().int().min(0).max(999).optional(), timeSpentSec: z.number().int().min(0).max(36000).optional(), assignmentId: z.string().uuid().optional() }),
      req.body
    );
    const p = await prisma.passage.findFirst({ where: { id: body.passageId, purpose: 'DICTATION', deletedAt: null } });
    if (!p) throw notFound('Bài chép chính tả');
    const segs = (p.segments as { text: string }[] | null) ?? [];
    const refText = body.segmentIndex !== undefined && segs[body.segmentIndex] ? segs[body.segmentIndex].text : (p.transcript ?? '');
    const ref = norm(refText);
    if (!ref.length) throw badRequest('Bài chưa có đáp án');
    const { matched, diff } = diffWords(ref, norm(body.typedText));
    const accuracy = Math.round((matched / ref.length) * 1000) / 10;
    const now = new Date();
    const at = await prisma.$transaction(async (tx) => {
      // khoá theo học viên: các lần nộp song song tính phút / XP tuần tự
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dictation:${userId}`}))`;
      const dayStart = new Date(vnDate().getTime() - VN_OFFSET); // 00:00 giờ VN hôm nay
      const [last, doneToday] = await Promise.all([
        tx.examAttempt.findFirst({ where: { userId, mode: 'DICTATION' }, orderBy: { submittedAt: 'desc' }, select: { submittedAt: true } }),
        tx.examAttempt.count({ where: { userId, mode: 'DICTATION', passageId: p.id, submittedAt: { gte: dayStart } } }),
      ]);
      // Phút học: không vượt thời gian THẬT đã trôi từ lần nộp trước (timeSpentSec do trình duyệt gửi) — gọi lặp không cộng được 600 phút / lần
      const elapsedSec = last?.submittedAt ? (now.getTime() - last.submittedAt.getTime()) / 1000 : Infinity;
      const spentSec = Math.max(0, Math.min(body.timeSpentSec ?? 60, elapsedSec, 3600));
      // XP: lần nộp ĐẦU của bài này trong ngày (làm lại để luyện tai vẫn lưu lịch sử, không cộng XP)
      const xp = doneToday === 0 ? Math.round(accuracy / 10) : 0;
      const a = await tx.examAttempt.create({
        data: {
          userId,
          passageId: p.id,
          mode: 'DICTATION',
          status: 'COMPLETED',
          submittedAt: now,
          timeSpentSec: Math.round(spentSec),
          correctCount: matched,
          totalCount: Math.min(ref.length, 32767),
          scoreTotal: accuracy,
          resultDetail: { typedText: body.typedText, diff, replays: body.replays ?? 0, segmentIndex: body.segmentIndex ?? null },
        },
      });
      await recordActivity(tx, userId, { minutes: Math.round(spentSec / 60), xp, source: 'DICTATION' });
      // Bài chép chính tả giáo viên giao: chấm tự động theo % chép đúng (giữ điểm cao nhất nếu làm lại)
      if (body.assignmentId && body.segmentIndex === undefined) {
        const sub = await tx.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId: body.assignmentId, studentId: userId } }, include: { assignment: true } });
        const asg = sub?.assignment;
        if (!sub || !asg || asg.deletedAt || asg.type !== 'DICTATION' || asg.targetId !== p.id) throw badRequest('Bài tập chép chính tả không hợp lệ');
        await assertActiveMember(tx, asg.classId, userId);
        const { late } = assertWorkable(asg, now, sub);
        // Bài giao tính LẦN NỘP ĐẦU: nộp xong mới thấy câu gốc → làm lại để lấy điểm cao hơn là chép đáp án
        if (sub.score === null) {
          // where score = null: 2 lần nộp song song → chỉ lần đầu được ghi; % chép đúng quy về thang bài giao
          await tx.assignmentSubmission.updateMany({
            where: { id: sub.id, score: null },
            data: { attemptId: a.id, submittedAt: now, status: 'GRADED', score: toAssignmentScale(accuracy, 100, asg.maxScore), gradedAt: now, isLate: late },
          });
        }
      }
      return a;
    });
    return { attemptId: at.id, accuracy, matched, total: ref.length, diff, reference: refText };
  })
);

studyRouter.get(
  '/dictation/history',
  handler(async (req) => {
    const rows = await prisma.examAttempt.findMany({
      where: { userId: me(req).id, mode: 'DICTATION' },
      include: { passage: { select: { id: true, title: true } } },
      orderBy: { submittedAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => ({ attemptId: r.id, passageId: r.passageId, title: r.passage?.title ?? '', accuracy: Number(r.scoreTotal ?? 0), date: (r.submittedAt ?? r.startedAt).toISOString() }));
  })
);
