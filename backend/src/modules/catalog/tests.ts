import { typedAnswerMatches } from '@toeic-vstep/shared';
import { Router, type Request } from 'express';
import { z } from 'zod';
import type { ExamPart, ExamType, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { auth, optionalAuth } from '../../core/auth';
import { forbidden, handler, notFound, parse } from '../../core/http';
import { vipExams } from '../../core/entitlements';
import { limits, rateLimit } from '../../middleware/rate-limit';
import { isUuid } from './courses';
import { completedAttempts } from './counts';
import { byTitleNatural, PART_TITLE, partId, partsOf, sortPartIds, toPassage, toQuestion, toTestSummary, type QuestionWithPassage } from './mappers';
import { TOEIC_PARTS_INFO, VSTEP_PARTS_INFO } from './parts-info';
import { isListeningPart } from '../learner/learner.shared';
import { scriptOf } from '../learner/listening-script';
import { VI_ONLY_PREFIX } from '../learner/reading-types';
import { recordTagResults, type TagResult } from '../learner/tag-mastery';
import { byOrder, fuzzyWhere } from '../../lib/fuzzy';

export const testsRouter = Router();

const PUBLISHED = { status: 'PUBLISHED' as const, deletedAt: null };
const GROUPED: ExamPart[] = ['TOEIC_P3', 'TOEIC_P4', 'TOEIC_P6', 'TOEIC_P7', 'VSTEP_L1', 'VSTEP_L2', 'VSTEP_L3', 'VSTEP_R1', 'VSTEP_R2', 'VSTEP_R3', 'VSTEP_R4'];
const examTypeQ = z.enum(['TOEIC', 'VSTEP']).optional();

/** Map tagId → slug (bảng nhỏ, đọc một lần mỗi request). */
export async function tagSlugMap() {
  const tags = await prisma.skillTag.findMany({ select: { id: true, slug: true } });
  return new Map(tags.map((t) => [t.id, t.slug]));
}

/** Danh sách id phần (PART_x…) có trong từng đề. */
async function partIdsByTest(testIds: string[]) {
  const rows = await prisma.mockTestQuestion.groupBy({ by: ['testId', 'part'], where: { testId: { in: testIds } } });
  const m = new Map<string, string[]>();
  for (const r of rows) m.set(r.testId, [...(m.get(r.testId) ?? []), partId(r.part)]);
  for (const [k, v] of m) m.set(k, sortPartIds(v));
  return m;
}

async function findTest(idOrSlug: string) {
  return prisma.mockTest.findFirst({ where: { ...PUBLISHED, ...(isUuid(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug }) } });
}

// GET /catalog/tests?examType=TOEIC&kind=FULL&year=2026&q= → MockTestSummary[]
testsRouter.get(
  '/tests',
  handler(async (req) => {
    const q = parse(
      z.object({ examType: examTypeQ, kind: z.enum(['FULL', 'MINI', 'PLACEMENT', 'DIAGNOSTIC', 'QUIZ', 'CHECKPOINT']).optional(), year: z.coerce.number().int().optional(), q: z.string().trim().optional() }),
      req.query
    );
    const base: Prisma.MockTestWhereInput = {
      ...PUBLISHED,
      examType: q.examType,
      year: q.year,
      kind: q.kind ?? { in: ['FULL', 'MINI'] },
    };
    const s = await fuzzyWhere<Prisma.MockTestWhereInput>(q.q, { from: 'mock_tests', id: 'id', cols: ['title'], where: 'deleted_at IS NULL' }, { title: { contains: q.q, mode: 'insensitive' } }, (w) => prisma.mockTest.count({ where: { ...base, ...w } }));
    const where: Prisma.MockTestWhereInput = { ...base, ...s.where };
    const found = (await prisma.mockTest.findMany({ where, orderBy: [{ year: 'desc' }, { createdAt: 'asc' }] })).sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || byTitleNatural(a, b));
    // kết quả gần đúng: đề giống từ khoá nhất lên trước
    const tests = byOrder(found, s.order);
    const [parts, attempts] = await Promise.all([partIdsByTest(tests.map((t) => t.id)), completedAttempts(tests.map((t) => t.id))]);
    return tests.map((t) => toTestSummary(t, parts.get(t.id) ?? [], attempts.get(t.id) ?? 0));
  })
);

// GET /catalog/tests/parts-info?examType=TOEIC → TestPartInfo[]
testsRouter.get(
  '/tests/parts-info',
  handler(async (req) => {
    const { examType } = parse(z.object({ examType: examTypeQ }), req.query);
    const info = examType === 'VSTEP' ? VSTEP_PARTS_INFO : examType === 'TOEIC' ? TOEIC_PARTS_INFO : [...TOEIC_PARTS_INFO, ...VSTEP_PARTS_INFO];
    // Số câu trắc nghiệm đã xuất bản trong ngân hàng theo từng phần (để hiện "x câu luyện tập")
    const counts = await prisma.question.groupBy({
      by: ['part'],
      where: { ...PUBLISHED, skill: { in: ['LISTENING', 'READING'] }, type: { notIn: ['ESSAY', 'SPEAKING_RESPONSE'] }, ...(examType ? { examType } : {}) },
      _count: { _all: true },
    });
    const byId = new Map<string, number>();
    for (const c of counts) byId.set(partId(c.part), (byId.get(partId(c.part)) ?? 0) + c._count._all);
    return info.map((p) => ({ ...p, bankCount: byId.get(p.id) ?? 0 }));
  })
);

// GET /catalog/tests/:idOrSlug → MockTestSummary + số câu từng phần
testsRouter.get(
  '/tests/:idOrSlug',
  optionalAuth,
  handler(async (req) => {
    const t = await findTest(String(req.params.idOrSlug));
    if (!t) throw notFound('Đề thi');
    const counts = await prisma.mockTestQuestion.groupBy({ by: ['part'], where: { testId: t.id }, _count: true });
    const byPart = new Map<string, number>();
    for (const c of counts) byPart.set(partId(c.part), (byPart.get(partId(c.part)) ?? 0) + c._count);
    const ids = sortPartIds([...byPart.keys()]);
    const attempts = await completedAttempts([t.id]);
    return { ...toTestSummary(t, ids, attempts.get(t.id) ?? 0), sections: ids.map((id) => ({ id, name: PART_TITLE[id] ?? id, questions: byPart.get(id) ?? 0 })) };
  })
);

/**
 * GET /catalog/tests/:idOrSlug/paper?parts=PART_1,PART_5 → IMockTest (đề để làm bài, KHÔNG kèm đáp án).
 * Bỏ trống `parts` = toàn bộ đề (FULL).
 */
testsRouter.get(
  '/tests/:idOrSlug/paper',
  auth,
  handler(async (req) => {
    const q = parse(z.object({ parts: z.string().optional() }), req.query);
    const t = await findTest(String(req.params.idOrSlug));
    if (!t) throw notFound('Đề thi');
    if (!t.isFree && !(await vipExams(req.user!.id)).includes(t.examType)) throw forbidden(`Đề này dành cho gói VIP ${t.examType}`);
    const wanted = q.parts ? q.parts.split(',').flatMap((p) => partsOf(p.trim())) : undefined;
    const links = await prisma.mockTestQuestion.findMany({
      where: { testId: t.id, ...(wanted ? { part: { in: wanted } } : {}) },
      orderBy: { questionNo: 'asc' },
      include: { question: { include: { passage: true } } },
    });
    const tags = await tagSlugMap();
    const sections = new Map<string, ReturnType<typeof toQuestion>[]>();
    for (const l of links) {
      const id = partId(l.part);
      sections.set(id, [...(sections.get(id) ?? []), { ...toQuestion(l.question, tags), questionNo: l.questionNo } as ReturnType<typeof toQuestion>]);
    }
    const ordered = sortPartIds([...sections.keys()]);
    return {
      id: t.id,
      slug: t.slug,
      title: t.title,
      examType: t.examType,
      targetLevel: t.level,
      durationMinutes: wanted ? 0 : t.durationMin,
      totalQuestions: links.length,
      isFree: t.isFree,
      sections: ordered.map((id, i) => {
        const qs = sections.get(id) ?? [];
        return { id: `${t.id}-${id}`, partId: id, name: PART_TITLE[id] ?? id, skillType: qs[0]?.skillType ?? 'READING', durationMins: null, orderIndex: i + 1, questions: qs };
      }),
    };
  })
);

// ================= Luyện tập =================

/**
 * GET /catalog/practice/questions?part=PART_5&skill=GRAMMAR&tag=<slug>&examType=TOEIC&limit=20
 * Lấy ngẫu nhiên câu đã duyệt (không kèm đáp án). Part theo nhóm (3,4,6,7, VSTEP Nghe/Đọc) lấy trọn passage.
 */
testsRouter.get(
  '/practice/questions',
  optionalAuth,
  handler(async (req) => {
    const q = parse(
      z.object({
        part: z.string().optional(),
        skill: z.enum(['LISTENING', 'READING', 'WRITING', 'SPEAKING', 'VOCABULARY', 'GRAMMAR']).optional(),
        tag: z.string().optional(),
        examType: examTypeQ,
        limit: z.coerce.number().int().min(1).max(100).default(20),
      }),
      req.query
    );
    const parts = q.part ? partsOf(q.part) : undefined;
    let tagId: string | undefined;
    if (q.tag) {
      const tag = await prisma.skillTag.findFirst({ where: isUuid(q.tag) ? { id: q.tag } : { slug: q.tag } });
      if (!tag) throw notFound('Chủ điểm');
      tagId = tag.id;
    }
    // Lọc theo Part mà không chỉ định kỹ năng → chỉ câu ĐÚNG DẠNG ĐỀ (Nghe / Đọc). TOEIC_P5 còn ~14.000 câu từ vựng / ngữ pháp phổ thông
    // (dạng "Chọn nghĩa đúng của từ…", không lời giải) — trước đây lẫn vào bộ học thử "Part 5 · Hoàn thành câu" của khách.
    const skill: Prisma.QuestionWhereInput['skill'] = q.skill ?? (parts ? { in: ['LISTENING', 'READING'] } : undefined);
    const base: Prisma.QuestionWhereInput = {
      ...PUBLISHED,
      examType: q.examType,
      skill,
      type: { notIn: ['ESSAY', 'SPEAKING_RESPONSE'] },
      ...(parts ? { part: { in: parts } } : {}),
      ...(tagId ? { tagIds: { has: tagId } } : {}),
    };
    const grouped = parts?.length && parts.every((p) => GROUPED.includes(p));
    const tags = await tagSlugMap();

    if (grouped) {
      // Chọn ngẫu nhiên passage rồi lấy tất cả câu của passage tới khi đủ số câu
      const ids = await prisma.$queryRaw<{ passage_id: string; n: bigint }[]>`
        SELECT q.passage_id, count(*) AS n FROM questions q JOIN passages p ON p.id = q.passage_id
        WHERE q.status = 'PUBLISHED' AND q.deleted_at IS NULL AND q.part::text = ANY(${parts as string[]})
          AND (${q.skill ?? null}::text IS NULL OR q.skill::text = ${q.skill ?? null}::text)
          AND (${q.skill ?? null}::text IS NOT NULL OR q.skill::text IN ('LISTENING', 'READING'))
          AND q.type::text NOT IN ('ESSAY', 'SPEAKING_RESPONSE')
          -- bỏ đoạn đã xoá và đoạn chỉ có bản dịch tiếng Việt (không có văn bản gốc tiếng Anh)
          AND p.deleted_at IS NULL AND COALESCE(p.content_md, '') NOT LIKE ${VI_ONLY_PREFIX + '%'}
        GROUP BY q.passage_id ORDER BY random() LIMIT ${q.limit}`;
      const pick: string[] = [];
      let total = 0;
      for (const r of ids) {
        if (total >= q.limit) break;
        pick.push(r.passage_id);
        total += Number(r.n);
      }
      const rows = await prisma.question.findMany({ where: { ...base, passageId: { in: pick } }, include: { passage: true }, orderBy: [{ passageId: 'asc' }, { orderInPassage: 'asc' }] });
      return (await withoutLocked(req, rows)).map((r) => toQuestion(r, tags));
    }

    const all = await prisma.question.findMany({ where: base, select: { id: true } });
    const chosen = shuffle(all.map((a) => a.id)).slice(0, q.limit);
    const rows = await prisma.question.findMany({ where: { id: { in: chosen } }, include: { passage: true } });
    const order = new Map(chosen.map((id, i) => [id, i]));
    return (await withoutLocked(req, rows)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)).map((r) => toQuestion(r, tags));
  })
);

const shuffle = <T>(a: T[]) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

const answerOf = (correct: Prisma.JsonValue | null) => {
  const c = (correct ?? {}) as { keys?: string[]; text?: string[] };
  return { keys: (c.keys ?? []).map((k) => k.toUpperCase()), text: (c.text ?? []).map((t) => t.trim().toLowerCase()) };
};

/**
 * POST /catalog/practice/check { answers: [{ questionId, answer }] }
 * Chấm ngay từng câu ở chế độ luyện tập (không lưu lượt làm). Trả đáp án đúng + lời giải.
 */
/** Khách chỉ được xem đáp án một bộ câu nhỏ mỗi lần — trang Làm thử lấy trọn passage (VSTEP: 3 + 15 câu) nên để dư 30 */
const GUEST_CHECK_MAX = 30;

/** Bỏ câu người hỏi không xem được đáp án (đang trong bài thi của chính họ / chỉ có trong đề VIP) — không phát câu luyện mà không chấm được */
async function withoutLocked<T extends { id: string }>(req: Request, rows: T[]) {
  const locked = await lockedQuestionIds(rows.map((r) => r.id), await vipExams(req.user?.id), req.user?.id);
  return locked.size ? rows.filter((r) => !locked.has(r.id)) : rows;
}

/**
 * Câu không được lộ đáp án qua endpoint luyện tập:
 *  - đang nằm trong một lượt thi chưa nộp (FULL / PRACTICE / bài giao). Endpoint công khai (khách gọi được) → xét lượt
 *    của BẤT KỲ ai (`onlyUserId` bỏ trống); luồng đã đăng nhập (tạo phiên luyện, bookmark) → chỉ lượt của chính người đó. Chỉ tính lượt còn "sống" (bắt đầu trong 12 giờ) — lượt bỏ dở lâu không khoá câu mãi.
 *  - chỉ xuất hiện trong đề VIP (không nằm trong đề miễn phí nào) mà người hỏi không có gói VIP.
 */
export async function lockedQuestionIds(ids: string[], vip: boolean | ExamType[], onlyUserId?: string) {
  if (!ids.length) return new Set<string>();
  // true = mở VIP mọi kỳ thi (nhân sự / lời gọi cũ); mảng = các kỳ thi được mở (gói VIP theo kỳ thi)
  const open: string[] = vip === true ? ['TOEIC', 'VSTEP'] : vip === false ? [] : vip;
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT DISTINCT (e->>'questionId') AS id
    FROM exam_attempts a, jsonb_array_elements(a.question_order) e
    WHERE a.status = 'IN_PROGRESS' AND a.mode NOT IN ('PART_SESSION', 'DICTATION')
      AND a.started_at > now() - interval '12 hours'
      AND (${onlyUserId ?? null}::uuid IS NULL OR a.user_id = ${onlyUserId ?? null}::uuid)
      AND (e->>'questionId') = ANY(${ids}::text[])
    UNION
    SELECT m.question_id::text AS id
    FROM mock_test_questions m JOIN mock_tests t ON t.id = m.test_id
    WHERE m.question_id::text = ANY(${ids}::text[])
    GROUP BY m.question_id
    HAVING bool_and(NOT t.is_free AND NOT (t.exam_type::text = ANY(${open}::text[])))`;
  return new Set(rows.map((r) => r.id));
}

testsRouter.post(
  '/practice/check',
  optionalAuth,
  // khách: theo IP, ít lượt; học viên: theo tài khoản — chặn script quét cả ngân hàng câu lấy đáp án
  rateLimit('practice-check-guest', limits.practiceCheckGuest, { onlyGuest: true }),
  rateLimit('practice-check', limits.practiceCheck, { key: (req) => req.user?.id ?? 'guest' }),
  handler(async (req) => {
    const body = parse(
      z.object({ answers: z.array(z.object({ questionId: z.string().uuid(), answer: z.union([z.string(), z.array(z.string())]).nullable() })).min(1).max(200) }),
      req.body
    );
    if (!req.user && body.answers.length > GUEST_CHECK_MAX) throw forbidden('Đăng nhập để luyện tập nhiều câu hơn');
    const rows = await prisma.question.findMany({ where: { id: { in: body.answers.map((a) => a.questionId) }, deletedAt: null, status: 'PUBLISHED' }, include: { passage: { select: { transcript: true } } } });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const vip = await vipExams(req.user?.id);
    // đã đăng nhập: chỉ khoá câu trong bài thi CHÍNH MÌNH đang làm (khoá theo lượt thi của mọi người làm hỏng luyện tập của người khác);
    // khách: xét mọi lượt thi đang diễn ra (người đang thi mở tab ẩn danh tra đáp án)
    const locked = await lockedQuestionIds(rows.map((r) => r.id), vip, req.user?.id);
    const tagResults: TagResult[] = [];
    const out = body.answers.map((a) => {
      const qn = byId.get(a.questionId);
      if (!qn || locked.has(qn.id)) return { questionId: a.questionId, isCorrect: false, correctAnswer: null, explanation: null };
      const ans = answerOf(qn.correctAnswer);
      const given = (Array.isArray(a.answer) ? a.answer : a.answer ? [a.answer] : []).map((x) => x.trim());
      const isCorrect = ans.keys.length
        ? given.length === ans.keys.length && given.every((g) => ans.keys.includes(g.toUpperCase()))
        : ans.text.length
          ? given.some((g) => typedAnswerMatches(g, ans.text))
          : false;
      if (given.length && qn.tagIds.length) tagResults.push({ tagIds: qn.tagIds, examType: qn.examType, skill: qn.skill, ok: isCorrect });
      return {
        questionId: qn.id,
        isCorrect,
        correctAnswer: ans.keys.length === 1 ? ans.keys[0] : ans.keys.length ? ans.keys : ans.text,
        explanation: qn.explanationMd,
        translationVi: qn.translationVi,
        // Script nghe theo từng câu trong audio (Part 1–4) — hiện cùng lời giải
        script: isListeningPart(qn.part) ? scriptOf(qn) : null,
      };
    });
    // luyện tập ngữ pháp / câu lẻ: cập nhật độ thành thạo chủ điểm (khách không lưu)
    if (req.user) await recordTagResults(req.user.id, tagResults);
    return out;
  })
);

/** Đề Viết/Nói: GET /catalog/practice/writing | /speaking?examType=&part=&limit= */
for (const [path, type] of [
  ['/practice/writing', 'ESSAY'],
  ['/practice/speaking', 'SPEAKING_RESPONSE'],
] as const) {
  testsRouter.get(
    path,
    handler(async (req) => {
      const q = parse(z.object({ examType: examTypeQ, part: z.string().optional(), limit: z.coerce.number().int().min(1).max(500).default(100) }), req.query);
      const parts = q.part ? partsOf(q.part) : undefined;
      const rows = await prisma.question.findMany({
        where: { ...PUBLISHED, type, examType: q.examType, ...(parts ? { part: { in: parts } } : {}) },
        include: { passage: true, rubric: true },
        orderBy: [{ examType: 'asc' }, { part: 'asc' }, { createdAt: 'asc' }],
        take: q.limit,
      });
      const tags = await tagSlugMap();
      return rows.map((r: QuestionWithPassage & { rubric: { code: string; name: string; criteria: Prisma.JsonValue; scaleMax: Prisma.Decimal } | null }) => ({
        ...toQuestion(r, tags),
        sampleAnswer: (r.taskConfig as { sampleAnswer?: string } | null)?.sampleAnswer,
        rubric: r.rubric ? { code: r.rubric.code, name: r.rubric.name, scaleMax: Number(r.rubric.scaleMax), criteria: r.rubric.criteria } : undefined,
      }));
    })
  );
}

/** Bài chép chính tả qua video: audio_url là link YouTube → trình phát nhúng IFrame player (segments có startMs/endMs) */
export const youtubeIdOf = (url?: string | null) => url?.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1];
/** Kênh của bài video: content_md dạng "<Tên kênh> — <mô tả>" (seed youtube-dictation) */
const channelOf = (p: { audioUrl: string | null; contentMd: string | null }) => (youtubeIdOf(p.audioUrl) ? p.contentMd?.split(' — ')[0]?.trim() || 'YouTube' : undefined);

/** Bài chép chính tả có âm thanh gốc (file nghe của bài / video / file riêng từng câu) — bài chỉ có chữ thì ẩn, không đọc bằng giọng máy */
const hasRealAudio = (p: { audioUrl: string | null; segments: unknown }) =>
  !!p.audioUrl || (Array.isArray(p.segments) && p.segments.some((s) => !!(s as { audioUrl?: string }).audioUrl));

// GET /catalog/practice/dictation → danh sách bài chép chính tả
testsRouter.get(
  '/practice/dictation',
  handler(async () => {
    const rows = await prisma.passage.findMany({ where: { ...PUBLISHED, purpose: 'DICTATION' }, orderBy: { createdAt: 'asc' } });
    return rows.filter(hasRealAudio).map((p) => ({
      id: p.id,
      title: p.title ?? 'Bài nghe',
      level: p.level ?? undefined,
      examType: p.examType ?? undefined,
      // phần thi VSTEP (VSTEP_L1..L3) với bài cắt từ đề; null = bài theo cấp độ
      part: p.part ?? undefined,
      description: p.contentMd ?? undefined,
      audioUrl: p.audioUrl ?? undefined,
      sentences: Array.isArray(p.segments) ? p.segments.length : 0,
      isFree: p.isFree,
      youtubeId: youtubeIdOf(p.audioUrl),
      channel: channelOf(p),
    }));
  })
);

// GET /catalog/practice/dictation/:id → bài chép chính tả (segments [{startMs,endMs,text}], transcript)
testsRouter.get(
  '/practice/dictation/:id',
  handler(async (req) => {
    if (!isUuid(String(req.params.id))) throw notFound('Bài chép chính tả');
    const p = await prisma.passage.findFirst({ where: { id: String(req.params.id), ...PUBLISHED, purpose: 'DICTATION' } });
    if (!p || !hasRealAudio(p)) throw notFound('Bài chép chính tả');
    // segments [{ text, textVi, startMs, endMs, audioUrl? }] — audioUrl: file nghe riêng của câu (đề ETS); youtubeId: phát đoạn startMs–endMs của video
    return { ...toPassage(p), examType: p.examType ?? undefined, part: p.part ?? undefined, level: p.level ?? undefined, transcript: p.transcript ?? '', segments: (p.segments as unknown[]) ?? [], youtubeId: youtubeIdOf(p.audioUrl), channel: channelOf(p) };
  })
);
