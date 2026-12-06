/**
 * Học liệu do giáo viên soạn (vòng đời nội dung — mục II [CƠ BẢN] + luồng 10.7 #11):
 * DRAFT → gửi duyệt (PENDING_REVIEW) → trưởng bộ môn duyệt (PUBLISHED) / từ chối kèm góp ý (REJECTED) → sửa, gửi lại.
 * Chỉ tác giả thấy và sửa nội dung chưa xuất bản của mình; nội dung đã xuất bản do trưởng bộ môn hiệu đính.
 * Gắn dưới /api/v1/teacher/content (đã qua auth + allow TEACHER/HEAD_TEACHER).
 */
import { Router, type Request } from 'express';
import { z } from 'zod';
import type { ContentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, conflict, handler, me, notFound, parse } from '../../core/http';
import { listQuestions, toQuestionRow } from '../head/head.routes';
import { notify } from '../admin/audit';
import { questionBody, setTestQuestions, testRow, toQuestionData, uniqueSlug } from '../admin/admin.content';
import { pickByBlueprint } from './blueprint';
import { assertClass } from './teacher.service';
import { priorIrtB } from '../admin/question-difficulty';

export const contentRouter = Router();

const uuid = z.string().uuid();
const idOf = (req: Request) => parse(uuid, req.params.id);
/** Trạng thái tác giả còn được sửa/xoá */
const EDITABLE: ContentStatus[] = ['DRAFT', 'REJECTED'];
const qInclude = { passage: { select: { id: true, title: true } } } as const;

async function ownQuestion(req: Request) {
  const q = await prisma.question.findFirst({ where: { id: idOf(req), authorId: me(req).id, deletedAt: null } });
  if (!q) throw notFound('Câu hỏi');
  return q;
}
async function ownTest(req: Request) {
  const t = await prisma.mockTest.findFirst({ where: { id: idOf(req), authorId: me(req).id, deletedAt: null } });
  if (!t) throw notFound('Đề kiểm tra');
  return t;
}
const mustEditable = (status: ContentStatus) => {
  if (!EDITABLE.includes(status))
    throw conflict(status === 'PENDING_REVIEW' ? 'Nội dung đang chờ duyệt — rút lại trước khi sửa' : 'Nội dung đã xuất bản/lưu trữ — đề nghị trưởng bộ môn hiệu đính', 'NOT_EDITABLE');
};

/** Câu khách quan phải có phương án + đáp án đúng nằm trong phương án */
function validateQuestion(q: { type: string; stem: string; options: Prisma.JsonValue; correctAnswer: Prisma.JsonValue }) {
  if (q.type === 'ESSAY' || q.type === 'SPEAKING_RESPONSE') return;
  const opts = (q.options ?? []) as { key: string; text: string }[];
  const key = ((q.correctAnswer as { keys?: string[] } | null)?.keys ?? [])[0];
  if (opts.filter((o) => o.text.trim()).length < 2) throw badRequest('Câu trắc nghiệm cần ít nhất 2 phương án');
  if (!key || !opts.some((o) => o.key === key && o.text.trim())) throw badRequest('Chọn đáp án đúng nằm trong các phương án');
}

/** Báo trưởng bộ môn của giáo viên có học liệu mới chờ duyệt */
async function notifyHeads(tx: Prisma.TransactionClient, authorId: string, title: string, refType: string, refId: string) {
  const u = await tx.user.findUnique({ where: { id: authorId }, select: { fullName: true, department: { select: { headId: true } } } });
  if (!u?.department?.headId) return;
  await notify([u.department.headId], { type: 'REVIEW', title: 'Học liệu mới chờ duyệt', message: `${u.fullName} gửi "${title.slice(0, 120)}"`, link: '/head/approvals', refType, refId }, tx);
}

// ============================ CÂU HỎI ============================
contentRouter.get(
  '/questions',
  handler((req) => listQuestions(req.query, { authorId: me(req).id }))
);

/** Ngân hàng để ghép đề: câu đã xuất bản + câu của chính mình (chưa lưu trữ) */
contentRouter.get(
  '/bank',
  handler((req) => listQuestions(req.query, { OR: [{ status: 'PUBLISHED' }, { authorId: me(req).id, status: { not: 'ARCHIVED' } }] }))
);
/** Chi tiết 1 câu trong ngân hàng (kèm đoạn văn/hội thoại) để xem trước — chỉ câu đã xuất bản hoặc của chính mình */
contentRouter.get(
  '/bank/:id',
  handler(async (req) => {
    const q = await prisma.question.findFirst({
      where: { id: idOf(req), deletedAt: null, OR: [{ status: 'PUBLISHED' }, { authorId: me(req).id }] },
      include: { passage: { select: { id: true, title: true, contentMd: true, transcript: true, audioUrl: true, imageUrl: true } } },
    });
    if (!q) throw notFound('Câu hỏi');
    return { ...toQuestionRow(q), passage: q.passage ?? undefined };
  })
);

const teacherQuestionBody = questionBody.omit({ status: true, rubricId: true, tagIds: true, passageId: true, orderInPassage: true });

contentRouter.post(
  '/questions',
  handler(async (req) => {
    const b = parse(teacherQuestionBody, req.body);
    const q = await prisma.question.create({
      data: { irtB: priorIrtB(b), ...toQuestionData(b), authorId: me(req).id, status: 'DRAFT', source: 'ORIGINAL' } as Prisma.QuestionUncheckedCreateInput,
      include: qInclude,
    });
    return toQuestionRow(q);
  })
);
/** Câu nằm trong đề đang chờ duyệt / đã xuất bản: không rút / sửa / xoá lẻ (đề đã duyệt sẽ chứa nội dung chưa duyệt) */
async function assertNotInLockedTest(questionId: string) {
  const t = await prisma.mockTestQuestion.findFirst({
    where: { questionId, test: { deletedAt: null, status: { in: ['PENDING_REVIEW', 'PUBLISHED'] } } },
    select: { test: { select: { title: true, status: true } } },
  });
  if (t) throw conflict(`Câu đang nằm trong đề "${t.test.title}" ${t.test.status === 'PUBLISHED' ? 'đã xuất bản' : 'đang chờ duyệt'} — hãy rút lại cả đề`, 'IN_PENDING_TEST');
}

contentRouter.patch(
  '/questions/:id',
  handler(async (req) => {
    const cur = await ownQuestion(req);
    mustEditable(cur.status);
    await assertNotInLockedTest(cur.id);
    const b = parse(teacherQuestionBody.partial(), req.body);
    const q = await prisma.question.update({ where: { id: cur.id }, data: toQuestionData(b) as Prisma.QuestionUncheckedUpdateInput, include: qInclude });
    return toQuestionRow(q);
  })
);
contentRouter.delete(
  '/questions/:id',
  handler(async (req) => {
    const cur = await ownQuestion(req);
    mustEditable(cur.status);
    await assertNotInLockedTest(cur.id);
    const inTests = await prisma.mockTestQuestion.count({ where: { questionId: cur.id, test: { deletedAt: null } } });
    if (inTests) throw conflict(`Câu hỏi đang nằm trong ${inTests} đề, hãy bỏ khỏi đề trước khi xoá`, 'IN_USE');
    await prisma.question.update({ where: { id: cur.id }, data: { deletedAt: new Date() } });
    return { ok: true };
  })
);

// ============================ ĐỀ KIỂM TRA ============================
const teacherTestBody = z.object({
  title: z.string().trim().min(2).max(200),
  examType: z.enum(['TOEIC', 'VSTEP']),
  kind: z.enum(['MINI', 'QUIZ']).default('MINI'),
  level: z.string().max(20).nullish(),
  durationMin: z.number().int().min(5).max(240),
  isFree: z.boolean().default(true),
});
const testWithNote = (t: Prisma.MockTestGetPayload<object>) => ({ ...testRow(t), reviewNote: t.reviewNote ?? undefined, updatedAt: t.updatedAt.toISOString() });

contentRouter.get(
  '/tests',
  handler(async (req) => (await prisma.mockTest.findMany({ where: { authorId: me(req).id, deletedAt: null }, orderBy: { updatedAt: 'desc' } })).map(testWithNote))
);
contentRouter.get(
  '/tests/:id',
  handler(async (req) => {
    const t = await ownTest(req);
    const qs = await prisma.mockTestQuestion.findMany({ where: { testId: t.id }, orderBy: { questionNo: 'asc' }, include: { question: { include: qInclude } } });
    return { ...testWithNote(t), questions: qs.map((m) => ({ ...toQuestionRow(m.question), questionNo: m.questionNo, points: Number(m.points) })) };
  })
);
contentRouter.post(
  '/tests',
  handler(async (req) => {
    const b = parse(teacherTestBody, req.body);
    const t = await prisma.mockTest.create({ data: { ...b, slug: uniqueSlug(b.title), totalQuestions: 0, sections: [], authorId: me(req).id, status: 'DRAFT', year: new Date().getFullYear() } });
    return testWithNote(t);
  })
);
contentRouter.patch(
  '/tests/:id',
  handler(async (req) => {
    const cur = await ownTest(req);
    mustEditable(cur.status);
    const b = parse(teacherTestBody.partial(), req.body);
    if (b.examType && b.examType !== cur.examType && cur.totalQuestions) throw badRequest('Đề đã có câu hỏi, không đổi được kỳ thi');
    return testWithNote(await prisma.mockTest.update({ where: { id: cur.id }, data: b }));
  })
);
contentRouter.put(
  '/tests/:id/questions',
  handler(async (req) => {
    const cur = await ownTest(req);
    mustEditable(cur.status);
    const { questionIds } = parse(z.object({ questionIds: z.array(uuid).max(200) }), req.body);
    const count = await setTestQuestions(cur.id, questionIds, 1, { OR: [{ status: 'PUBLISHED' }, { authorId: me(req).id, status: { in: ['DRAFT', 'REJECTED', 'PENDING_REVIEW'] } }] });
    return { count };
  })
);
contentRouter.delete(
  '/tests/:id',
  handler(async (req) => {
    const cur = await ownTest(req);
    mustEditable(cur.status);
    await prisma.mockTest.update({ where: { id: cur.id }, data: { deletedAt: new Date() } });
    return { ok: true };
  })
);

/**
 * Tạo đề theo ma trận (xem trước, không lưu): mỗi dòng = Part + số câu + mức độ khó → danh sách câu từ ngân hàng
 * (câu đã duyệt + câu của giáo viên). avoidClassId: câu học viên lớp đó đã làm trong 90 ngày xếp sau câu mới.
 * Giáo viên xem / sửa danh sách rồi lưu bằng PUT /tests/:id/questions như bình thường.
 */
contentRouter.post(
  '/tests/:id/blueprint',
  handler(async (req) => {
    const cur = await ownTest(req);
    mustEditable(cur.status);
    const b = parse(
      z.object({
        items: z.array(z.object({ part: z.string().regex(/^(TOEIC_P[1-7]|VSTEP_[LRWS]\d)$/), count: z.number().int().min(1).max(100), level: z.enum(['EASY', 'MEDIUM', 'HARD', 'MIXED']) })).min(1).max(20),
        avoidClassId: uuid.optional(),
      }),
      req.body
    );
    const parts = [...new Set(b.items.map((i) => i.part))] as Prisma.QuestionWhereInput['part'][];
    const pool = await prisma.question.findMany({
      where: { examType: cur.examType, deletedAt: null, part: { in: parts as never }, OR: [{ status: 'PUBLISHED' }, { authorId: me(req).id, status: { in: ['DRAFT', 'REJECTED', 'PENDING_REVIEW'] } }] },
      include: qInclude,
    });
    let seen = new Set<string>();
    if (b.avoidClassId) {
      const c = await assertClass(me(req), b.avoidClassId);
      const rows = await prisma.$queryRaw<{ id: string }[]>`
        SELECT DISTINCT a.question_id::text AS id FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id
        JOIN class_members m ON m.student_id = e.user_id AND m.class_id = ${c.id}::uuid AND m.status = 'ACTIVE'
        WHERE e.started_at >= now() - interval '90 days'`;
      seen = new Set(rows.map((r) => r.id));
    }
    const byId = new Map(pool.map((q) => [q.id, q]));
    const { ids, rows } = pickByBlueprint(
      pool.map((q) => ({ id: q.id, part: q.part, passageId: q.passageId, orderInPassage: q.orderInPassage, b: Number(q.irtB), seen: seen.has(q.id) })),
      b.items
    );
    return { questions: ids.map((id) => toQuestionRow(byId.get(id)!)), rows, poolSize: pool.length };
  })
);

// ============================ GỬI DUYỆT / RÚT LẠI ============================
contentRouter.post(
  '/questions/:id/submit',
  handler(async (req) => {
    const cur = await ownQuestion(req);
    mustEditable(cur.status);
    validateQuestion(cur);
    return prisma.$transaction(async (tx) => {
      await tx.question.update({ where: { id: cur.id }, data: { status: 'PENDING_REVIEW' } });
      await notifyHeads(tx, cur.authorId!, cur.stem, 'QUESTION', cur.id);
      return { id: cur.id, status: 'PENDING_REVIEW' as const };
    });
  })
);
/** Gửi đề: các câu mới của chính giáo viên trong đề được gửi duyệt cùng đề */
contentRouter.post(
  '/tests/:id/submit',
  handler(async (req) => {
    const cur = await ownTest(req);
    mustEditable(cur.status);
    if (!cur.totalQuestions) throw badRequest('Đề chưa có câu hỏi nào, hãy thêm câu trước khi gửi duyệt');
    const own = await prisma.mockTestQuestion.findMany({ where: { testId: cur.id, question: { authorId: me(req).id, status: { in: EDITABLE } } }, include: { question: true } });
    own.forEach((m) => validateQuestion(m.question));
    return prisma.$transaction(async (tx) => {
      await tx.mockTest.update({ where: { id: cur.id }, data: { status: 'PENDING_REVIEW' } });
      if (own.length) await tx.question.updateMany({ where: { id: { in: own.map((m) => m.questionId) } }, data: { status: 'PENDING_REVIEW' } });
      await notifyHeads(tx, cur.authorId!, cur.title, 'TEST', cur.id);
      return { id: cur.id, status: 'PENDING_REVIEW' as const, questions: own.length };
    });
  })
);
contentRouter.post(
  '/:kind(questions|tests)/:id/withdraw',
  handler(async (req) => {
    const isTest = req.params.kind === 'tests';
    const cur = isTest ? await ownTest(req) : await ownQuestion(req);
    if (cur.status !== 'PENDING_REVIEW') throw conflict('Chỉ rút lại được nội dung đang chờ duyệt');
    if (!isTest) await assertNotInLockedTest(cur.id);
    await prisma.$transaction(async (tx) => {
      if (isTest) {
        await tx.mockTest.update({ where: { id: cur.id }, data: { status: 'DRAFT' } });
        // câu còn nằm trong đề khác đang chờ duyệt / đã xuất bản giữ nguyên trạng thái (không làm kẹt đề kia)
        const own = await tx.mockTestQuestion.findMany({
          where: { testId: cur.id, question: { authorId: me(req).id, status: 'PENDING_REVIEW', mockTestQuestionQuestions: { none: { testId: { not: cur.id }, test: { status: { in: ['PENDING_REVIEW', 'PUBLISHED'] }, deletedAt: null } } } } },
          select: { questionId: true },
        });
        if (own.length) await tx.question.updateMany({ where: { id: { in: own.map((o) => o.questionId) } }, data: { status: 'DRAFT' } });
      } else await tx.question.update({ where: { id: cur.id }, data: { status: 'DRAFT' } });
    });
    return { id: cur.id, status: 'DRAFT' as const };
  })
);
