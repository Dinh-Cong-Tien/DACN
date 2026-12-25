/**
 * /api/v1/head — Trưởng bộ môn (giám sát chuyên môn trong phạm vi bộ môn của mình).
 * Luồng 10.7: #8 kiểm định chấm, #11 duyệt nội dung.
 */
import fs from 'node:fs';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { Prisma, type ContentStatus, type ExamPart, type SkillType } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { allow, auth, forgetLiveUser, refreshLiveAfterWrite } from '../../core/auth';
import { badRequest, conflict, forbidden, handler, me, notFound, pageQuery, paged, parse, httpUrl } from '../../core/http';
import { audit, notify } from '../admin/audit';
import {
  classInclude,
  classStats,
  classWhere,
  deptScope,
  deptStudents,
  gradeOf,
  hhmm,
  lastMonths,
  teacherSummaries,
  ticketInclude,
  toClassRoom,
  toComplaint,
} from './shared';
import { oversightRouter } from './head.oversight';
import { recomputeVstep } from '../learner/attempts';
import { summaryRouter } from './head.summary';
import { CLASS_TRACK, classCourseData, classCourseProgress, classTrackData, enrollClassCourse, nextClassCode, newJoinCode, fillJoinCodes, CLASS_LEVEL, codeWithLevel } from '../catalog/class-track';
import { bFromDifficulty } from '../admin/question-difficulty';
import { correctKeyOf, resolveMistakesForNewKey } from '../learner/learner.shared';
import { KIND_LABEL, afterVideoChange, applyLessonChange, localVideoFile } from '../teacher/lesson-change';
import { removeFile } from '../../lib/storage';
import { LIST_CAP, openPlusRecent } from '../../core/list-cap';
import { withBands } from '../../core/rubric-bands';
import { byOrder, fuzzyWhere } from '../../lib/fuzzy';

export const headRouter = Router();
headRouter.use(auth, allow('HEAD_TEACHER'), refreshLiveAfterWrite);
headRouter.use(oversightRouter);
headRouter.use(summaryRouter);

const scopeOf = (req: Request) => deptScope(me(req));
const uuid = z.string().uuid();
const idParam = (req: Request) => parse(uuid, req.params.id);

async function scopedClass(req: Request, id: string) {
  const scope = await scopeOf(req);
  const c = await prisma.class.findFirst({ where: { id, ...classWhere(scope) }, include: classInclude });
  if (!c) throw notFound('Lớp học');
  return c;
}

// ======================= Tổng quan =======================
headRouter.get(
  '/dashboard',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const classes = await prisma.class.findMany({ where: { ...classWhere(scope), isArchived: false }, include: { teacher: { select: { fullName: true, status: true, deletedAt: true } } } });
    const stats = await classStats(classes);
    const [pendingApprovals, pendingReviews, newComplaints, upcomingObs, teachers] = await Promise.all([
      scopedQueue(req).then((r) => r.length),
      prisma.grading.count({ where: { reviewStatus: 'PENDING', ...gradingScope(scope) } }),
      complaintWhere(req).then((w) => prisma.ticket.count({ where: { ...w, status: 'OPEN' } })),
      prisma.classSession.count({ where: { observerId: me(req).id, sessionDate: { gte: startOfToday() }, class: classWhere(scope) } }),
      prisma.user.findMany({ where: { deletedAt: null, role: { in: ['TEACHER', 'HEAD_TEACHER'] }, ...(scope ? { departmentId: { in: scope } } : {}) }, select: { status: true } }),
    ]);
    const conflicts = await roomConflicts(scope, startOfWeek(), addDays(startOfWeek(), 7));
    const ss = [...stats.values()];
    return {
      classesCount: classes.length,
      // Học viên KHÁC NHAU trong bộ môn (học viên học 2 lớp chỉ tính 1)
      studentsCount: new Set(ss.flatMap((s) => s.studentIds)).size,
      teachersCount: teachers.length,
      activeTeachers: teachers.filter((t) => t.status === 'ACTIVE').length,
      pendingApprovals,
      pendingReviews,
      newComplaints,
      upcomingObservations: upcomingObs,
      roomConflicts: conflicts.length,
      lowAttendanceClasses: classes.filter((c) => { const s = stats.get(c.id); return !!s && s.attendanceMarks > 0 && s.attendanceRate < 80; }).length,
      classesNeedTeacher: classes.filter((c) => c.teacher.status !== 'ACTIVE' || c.teacher.deletedAt).map((c) => ({ id: c.id, name: c.name, teacherName: c.teacher.fullName })),
    };
  })
);

// ======================= Môn học (bộ môn) =======================
const subjectBody = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20),
  examType: z.enum(['TOEIC', 'VSTEP']),
  description: z.string().max(2000).nullish(),
  /** Chỉ ADMIN được chỉ định trưởng bộ môn; trưởng bộ môn tạo môn thì tự phụ trách */
  headId: z.string().uuid().nullish(),
});

/** headId phải là tài khoản trưởng bộ môn đang hoạt động */
async function resolveHead(req: Request, headId: string | null | undefined) {
  if (me(req).role !== 'ADMIN') return undefined;
  if (headId === undefined || headId === null) return headId;
  const u = await prisma.user.findFirst({ where: { id: headId, deletedAt: null, role: 'HEAD_TEACHER' }, select: { id: true } });
  if (!u) throw badRequest('Người phụ trách phải là tài khoản trưởng bộ môn', 'INVALID_HEAD');
  return u.id;
}

async function toSubjects(where: Prisma.DepartmentWhereInput) {
  const deps = await prisma.department.findMany({
    where: { deletedAt: null, ...where },
    include: {
      head: { select: { fullName: true } },
      userDepartments: { where: { deletedAt: null, role: { in: ['TEACHER', 'HEAD_TEACHER'] } }, select: { id: true } },
      classDepartments: { where: { deletedAt: null, isArchived: false }, select: { id: true } },
    },
    orderBy: { code: 'asc' },
  });
  const qCount = await prisma.question.groupBy({ by: ['examType'], where: { deletedAt: null, status: 'PUBLISHED' }, _count: true });
  return deps.map((d) => ({
    id: d.id,
    name: d.name,
    code: d.code,
    examType: d.examType,
    teachersCount: d.userDepartments.length,
    classesCount: d.classDepartments.length,
    questionsCount: qCount.find((q) => q.examType === d.examType)?._count ?? 0,
    lead: d.head?.fullName ?? '',
    headId: d.headId ?? undefined,
    description: d.description ?? undefined,
  }));
}

headRouter.get(
  '/subjects',
  handler(async (req) => {
    const scope = await scopeOf(req);
    return toSubjects(scope ? { id: { in: scope } } : {});
  })
);
headRouter.post(
  '/subjects',
  handler(async (req) => {
    // Trưởng bộ môn tự tạo bộ môn = tự mở rộng phạm vi (vd. TBM TOEIC tạo bộ môn VSTEP → sửa được mọi câu VSTEP)
    if (me(req).role !== 'ADMIN') throw forbidden('Chỉ quản trị viên được mở bộ môn mới');
    const { headId, ...body } = parse(subjectBody, req.body);
    const head = await resolveHead(req, headId);
    const d = await prisma.department.create({ data: { ...body, headId: me(req).role === 'ADMIN' ? (head ?? null) : me(req).id } });
    await audit(req, 'DEPARTMENT_CREATE', 'department', d.id, { after: body });
    return (await toSubjects({ id: d.id }))[0];
  })
);
headRouter.patch(
  '/subjects/:id',
  handler(async (req) => {
    const id = idParam(req);
    if (!(await prisma.department.findFirst({ where: { id, deletedAt: null }, select: { id: true } }))) throw notFound('Bộ môn');
    const scope = await scopeOf(req);
    if (scope && !scope.includes(id)) throw forbidden('Bộ môn này không thuộc phạm vi bạn phụ trách');
    const { headId, ...body } = parse(subjectBody.partial(), req.body);
    const before = await prisma.department.findUnique({ where: { id }, select: { examType: true, headId: true, name: true, code: true } });
    if (me(req).role !== 'ADMIN' && body.examType !== undefined && body.examType !== before?.examType) throw forbidden('Chỉ quản trị viên được đổi kỳ thi của bộ môn');
    const head = await resolveHead(req, headId);
    await prisma.department.update({ where: { id }, data: { ...body, ...(head !== undefined ? { headId: head } : {}) } });
    // chỉ ghi "đổi trưởng bộ môn" khi trưởng bộ môn thật sự đổi (form luôn gửi headId); đổi tên / mã ghi DEPARTMENT_UPDATE
    if (head !== undefined && head !== before?.headId) await audit(req, 'DEPARTMENT_HEAD_CHANGE', 'department', id, { before: { headId: before?.headId ?? null }, after: { headId: head } });
    const renamed = (['name', 'code'] as const).filter((k) => body[k] !== undefined && body[k] !== before?.[k]);
    if (renamed.length) await audit(req, 'DEPARTMENT_UPDATE', 'department', id, { before: Object.fromEntries(renamed.map((k) => [k, before?.[k]])), after: Object.fromEntries(renamed.map((k) => [k, body[k]])) });
    if (body.examType !== undefined && body.examType !== before?.examType) await audit(req, 'DEPARTMENT_EXAM_CHANGE', 'department', id, { severity: 'WARN', before: { examType: before?.examType }, after: { examType: body.examType } });
    return (await toSubjects({ id }))[0];
  })
);
headRouter.delete(
  '/subjects/:id',
  handler(async (req) => {
    if (me(req).role !== 'ADMIN') throw forbidden('Chỉ quản trị viên được xoá bộ môn');
    const id = idParam(req);
    if (!(await prisma.department.findFirst({ where: { id, deletedAt: null }, select: { id: true } }))) throw notFound('Bộ môn');
    const scope = await scopeOf(req);
    if (scope && !scope.includes(id)) throw forbidden('Bộ môn này không thuộc phạm vi bạn phụ trách');
    const inUse = await prisma.class.count({ where: { departmentId: id, deletedAt: null } });
    if (inUse) throw badRequest('Bộ môn còn lớp học, không thể xoá', 'IN_USE');
    await prisma.department.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(req, 'DEPARTMENT_DELETE', 'department', id, { severity: 'WARN' });
    return { ok: true };
  })
);

// ======================= Giáo viên =======================
headRouter.get(
  '/teachers',
  handler(async (req) => {
    const scope = await scopeOf(req);
    return teacherSummaries(scope ? { departmentId: { in: scope } } : {});
  })
);

headRouter.get(
  '/teachers/:id',
  handler(async (req) => {
    const id = idParam(req);
    const scope = await scopeOf(req);
    const [summary] = await teacherSummaries({ id, ...(scope ? { departmentId: { in: scope } } : {}) });
    if (!summary) throw notFound('Giáo viên');
    // lớp đã lưu trữ không tính (khớp danh sách giáo viên / tổng quan — trước đây 5 lớp ở đây, 4 lớp ở danh sách)
    const classes = await prisma.class.findMany({ where: { teacherId: id, deletedAt: null, isArchived: false }, include: classInclude, orderBy: { name: 'asc' } });
    const stats = await classStats(classes);
    const from = startOfWeek();
    const sessions = await prisma.classSession.findMany({
      where: { OR: [{ teacherId: id }, { class: { teacherId: id } }], sessionDate: { gte: from, lt: addDays(from, 14) } },
      include: { class: { select: { id: true, name: true } } },
      orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }],
    });
    const observations = await prisma.classSession.findMany({
      where: { class: { teacherId: id }, observation: { not: Prisma.DbNull }, observerId: { not: null } },
      include: { class: { select: { id: true, teacher: { select: { fullName: true } } } } },
      orderBy: { sessionDate: 'desc' },
    });
    const reviews = await prisma.grading.findMany({ where: { graderId: id, reviewStatus: { not: null } }, select: { reviewStatus: true, totalScore: true, reviewTotal: true } });
    // Chỉ số chấm bài 90 ngày: thời gian trả bài (nộp → chấm chính thức, trung vị), bài nộp chờ > 72 giờ, đồng thuận với AI
    const since = new Date(Date.now() - 90 * 86_400_000);
    const [[turn], [backlog], [ai]] = await Promise.all([
      prisma.$queryRaw<{ n: number; p50: number | null }[]>`
        SELECT count(*)::int AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM g.graded_at - s.submitted_at) / 3600)::float8 AS p50
        FROM gradings g JOIN assignment_submissions s ON s.id = g.submission_id
        WHERE g.grader_id = ${id}::uuid AND g.grader_type = 'TEACHER' AND g.is_final AND g.graded_at >= ${since} AND s.submitted_at IS NOT NULL`,
      prisma.$queryRaw<{ n: number }[]>`
        SELECT count(*)::int AS n FROM assignment_submissions s JOIN assignments a ON a.id = s.assignment_id JOIN classes c ON c.id = a.class_id
        WHERE c.teacher_id = ${id}::uuid AND c.deleted_at IS NULL AND a.deleted_at IS NULL AND a.type::text IN ('ESSAY', 'SPEAKING')
          AND s.status::text IN ('SUBMITTED', 'LATE') AND s.submitted_at < now() - interval '72 hours'`,
      prisma.$queryRaw<{ n: number; mae: number | null; within1: number | null }[]>`
        WITH t AS (SELECT COALESCE(answer_id, submission_id) AS k, total_score::float8 AS ts FROM gradings
                   WHERE grader_id = ${id}::uuid AND grader_type = 'TEACHER' AND is_final AND graded_at >= ${since}),
             a AS (SELECT DISTINCT ON (COALESCE(answer_id, submission_id)) COALESCE(answer_id, submission_id) AS k, total_score::float8 AS ai
                   FROM gradings WHERE grader_type = 'AI' AND COALESCE(answer_id, submission_id) IN (SELECT k FROM t)
                   ORDER BY COALESCE(answer_id, submission_id), graded_at DESC)
        SELECT count(*)::int AS n, avg(abs(ts - ai))::float8 AS mae, avg((abs(ts - ai) < 1)::int)::float8 AS within1 FROM t JOIN a USING (k)`,
    ]);
    const r2 = (x: number | null | undefined) => (x === null || x === undefined ? null : Math.round(x * 100) / 100);
    return {
      teacher: summary,
      metrics: { graded90d: turn?.n ?? 0, medianTurnaroundHours: r2(turn?.p50), backlogOver72h: backlog?.n ?? 0, aiPairs: ai?.n ?? 0, aiMae: r2(ai?.mae), aiWithin1: r2(ai?.within1) },
      classes: classes.map((c) => toClassRoom(c, stats.get(c.id))),
      sessions: sessions.map(toSessionRow),
      observations: observations.filter((o) => o.observation).map(toObservation),
      review: {
        total: reviews.length,
        agreed: reviews.filter((r) => r.reviewStatus === 'AGREED').length,
        adjusted: reviews.filter((r) => r.reviewStatus === 'ADJUSTED').length,
        pending: reviews.filter((r) => r.reviewStatus === 'PENDING').length,
        avgDeviation: avg(reviews.filter((r) => r.reviewTotal !== null).map((r) => Math.abs(Number(r.reviewTotal) - Number(r.totalScore)))),
      },
    };
  })
);

/** Gửi nhận xét chuyên môn cho giáo viên (thông báo) */
headRouter.post(
  '/teachers/:id/note',
  handler(async (req) => {
    const id = idParam(req);
    const scope = await scopeOf(req);
    const { text } = parse(z.object({ text: z.string().trim().min(2).max(2000) }), req.body);
    const t = await prisma.user.findFirst({ where: { id, deletedAt: null, role: { in: ['TEACHER', 'HEAD_TEACHER'] }, ...(scope ? { departmentId: { in: scope } } : {}) }, select: { id: true, fullName: true } });
    if (!t) throw notFound('Giáo viên');
    await notify([t.id], { type: 'REVIEW', title: 'Nhận xét từ trưởng bộ môn', message: text, link: '/teacher/dashboard', refType: 'USER', refId: t.id });
    await audit(req, 'TEACHER_NOTE', 'user', t.id, { after: { target: t.fullName, text: text.slice(0, 200) } });
    return { ok: true };
  })
);

/** Duyệt hồ sơ giáo viên (PENDING → ACTIVE) hoặc tạm khoá trong bộ môn */
headRouter.patch(
  '/teachers/:id',
  handler(async (req) => {
    const id = idParam(req);
    const scope = await scopeOf(req);
    const body = parse(z.object({ status: z.enum(['ACTIVE', 'LOCKED']), reason: z.string().max(500).optional() }), req.body);
    const t = await prisma.user.findFirst({ where: { id, deletedAt: null, role: 'TEACHER', ...(scope ? { departmentId: { in: scope } } : {}) } });
    if (!t) throw notFound('Giáo viên');
    await prisma.user.update({
      where: { id },
      data: {
        status: body.status,
        lockedReason: body.status === 'LOCKED' ? (body.reason ?? null) : null,
        // trưởng bộ môn duyệt hồ sơ (chờ duyệt → hoạt động) = đã xác minh → lần đăng nhập Google sau không bị coi là tài khoản lạ (xoá mật khẩu)
        ...(t.status === 'PENDING' && body.status === 'ACTIVE' && !t.emailVerifiedAt ? { emailVerifiedAt: new Date() } : {}),
      },
    });
    if (body.status === 'LOCKED') await prisma.userToken.updateMany({ where: { userId: id, type: 'REFRESH', revokedAt: null }, data: { revokedAt: new Date() } });
    forgetLiveUser(id);
    await audit(req, body.status === 'LOCKED' ? 'USER_LOCK' : 'USER_ACTIVATE', 'user', id, { severity: 'WARN', before: { status: t.status }, after: body });
    return (await teacherSummaries({ id }))[0];
  })
);

// ======================= Lớp học bộ môn =======================
headRouter.get(
  '/classes',
  handler(async (req) => {
    const scope = await scopeOf(req);
    // Lớp đã lưu trữ không còn "đang mở" (đếm lệch với tổng quan / báo cáo, thẻ lớp vẫn báo động đỏ)
    const classes = await prisma.class.findMany({ where: { ...classWhere(scope), isArchived: false }, include: classInclude, orderBy: { createdAt: 'asc' } });
    await fillJoinCodes(classes);
    const stats = await classStats(classes);
    return classes.map((c) => toClassRoom(c, stats.get(c.id)));
  })
);

/** Mở khoá sổ điểm lớp (giáo viên khoá; sửa điểm sau khoá cần trưởng bộ môn mở) */
headRouter.post(
  '/classes/:id/gradebook/unlock',
  handler(async (req) => {
    const c = await scopedClass(req, idParam(req));
    const cfg = (c.gradebook ?? {}) as { lockedAt?: string | null };
    if (!cfg.lockedAt) return { ok: true, lockedAt: null };
    await prisma.class.update({ where: { id: c.id }, data: { gradebook: { ...(c.gradebook as object), lockedAt: null, lockedBy: null, snapshot: null } } });
    await audit(req, 'GRADEBOOK_UNLOCK', 'CLASS', c.id, {});
    await notify(c.teacherId ? [c.teacherId] : [], { type: 'CLASS', title: 'Sổ điểm đã được mở khoá', message: `Trưởng bộ môn đã mở khoá sổ điểm lớp ${c.name}`, link: '/teacher/gradebook' });
    return { ok: true, lockedAt: null };
  })
);

headRouter.get(
  '/classes/:id',
  handler(async (req) => {
    const c = await scopedClass(req, idParam(req));
    const stats = (await classStats([c])).get(c.id);
    const [students, sessions, assignments] = await Promise.all([
      deptStudents([c]),
      prisma.classSession.findMany({ where: { classId: c.id }, include: { class: { select: { id: true, name: true } } }, orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }] }),
      prisma.assignment.findMany({
        where: { classId: c.id, deletedAt: null },
        include: { assignmentSubmissionAssignments: { select: { status: true, score: true } } },
        orderBy: { dueAt: 'desc' },
      }),
    ]);
    return {
      class: toClassRoom(c, stats),
      analytics: await classAnalytics(c.id, c.examType),
      students,
      // tiến độ khoá học của lớp (cùng số liệu giáo viên thấy)
      courseProgress: c.courseId ? await classCourseProgress(c.courseId, students.map((s) => s.id)) : undefined,
      sessions: sessions.map(toSessionRow),
      observations: sessions.filter((s) => s.observation).map((s) => toObservation({ ...s, class: { id: c.id, teacher: { fullName: c.teacher.fullName } } })),
      assignments: assignments.map((a) => {
        const subs = a.assignmentSubmissionAssignments;
        const graded = subs.filter((s) => s.score !== null);
        return {
          id: a.id,
          title: a.title,
          type: a.type,
          dueAt: a.dueAt?.toISOString(),
          status: a.status,
          submitted: subs.filter((s) => ['SUBMITTED', 'LATE', 'GRADED'].includes(s.status)).length,
          total: subs.length,
          avgScore: graded.length ? avg(graded.map((s) => Number(s.score))) : null,
          maxScore: Number(a.maxScore),
        };
      }),
    };
  })
);

/** Xu hướng điểm thi thử theo tháng + tỷ lệ đúng theo Part của học viên trong lớp (dữ liệu thật) */
async function classAnalytics(classId: string, examType: 'TOEIC' | 'VSTEP') {
  const ids = (await prisma.classMember.findMany({ where: { classId, status: 'ACTIVE' }, select: { studentId: true } })).map((m) => m.studentId);
  if (!ids.length) return { trend: { labels: [] as string[], values: [] as number[] }, accuracy: [] as { part: string; rate: number; total: number }[] };
  const ms = lastMonths(6);
  const attempts = await prisma.examAttempt.findMany({
    where: { userId: { in: ids }, status: 'COMPLETED', mode: 'FULL', scoreTotal: { not: null }, submittedAt: { gte: ms[0].start }, test: { examType } },
    select: { scoreTotal: true, submittedAt: true },
  });
  const trend = {
    labels: ms.map((m) => m.label),
    values: ms.map((m) => avg(attempts.filter((a) => a.submittedAt! >= m.start && a.submittedAt! < m.end).map((a) => Number(a.scoreTotal)))),
  };
  const rows = await prisma.$queryRaw<{ part: string; total: bigint; correct: bigint }[]>`
    SELECT q.part::text AS part, count(*)::bigint AS total, count(*) FILTER (WHERE a.is_correct)::bigint AS correct
    FROM attempt_answers a JOIN questions q ON q.id = a.question_id JOIN exam_attempts e ON e.id = a.attempt_id
    WHERE e.user_id = ANY(${ids}::uuid[]) AND a.is_correct IS NOT NULL AND a.selected IS NOT NULL AND q.exam_type = ${examType}::exam_type
    GROUP BY q.part ORDER BY q.part`;
  return { trend, accuracy: rows.map((r) => ({ part: r.part, total: Number(r.total), rate: Math.round((Number(r.correct) / Number(r.total)) * 100) })) };
}

/** Gửi nhận xét của trưởng bộ môn cho giáo viên phụ trách lớp */
headRouter.post(
  '/classes/:id/note',
  handler(async (req) => {
    const c = await scopedClass(req, idParam(req));
    const { text } = parse(z.object({ text: z.string().trim().min(2).max(2000) }), req.body);
    await notify([c.teacherId], { type: 'REVIEW', title: `Nhận xét về lớp ${c.name}`, message: text, link: `/teacher/classes/${c.id}`, refType: 'CLASS', refId: c.id });
    await audit(req, 'CLASS_NOTE', 'class', c.id, { after: { target: c.name, text: text.slice(0, 200) } });
    return { ok: true };
  })
);

const classBody = z.object({
  /** không gửi khi mở lớp → tự đặt "<khoá> · Lớp N" */
  name: z.string().trim().min(2).max(160).optional(),
  code: z.string().trim().min(3).max(16).optional(),
  /** Khoá học của lớp (id hoặc slug) */
  courseId: z.string().trim().min(1).max(140).optional(),
  track: CLASS_TRACK.optional(),
  examType: z.enum(['TOEIC', 'VSTEP']).optional(),
  teacherId: uuid,
  departmentId: uuid.optional(),
  level: z.string().max(20).nullish(),
  description: z.string().max(2000).nullish(),
  room: z.string().max(80).nullish(),
  scheduleText: z.string().max(120).nullish(),
  coverUrl: httpUrl().nullish(),
  startDate: z.coerce.date().nullish(),
  endDate: z.coerce.date().nullish(),
  maxStudents: z.number().int().min(1).max(500).nullish(),
});

/** Mở lớp mới trong bộ môn */
headRouter.post(
  '/classes',
  handler(async (req) => {
    const body = parse(classBody, req.body);
    const scope = await scopeOf(req);
    const departmentId = body.departmentId ?? scope?.[0];
    if (scope && departmentId && !scope.includes(departmentId)) throw forbidden();
    await assertTeacherInScope(body.teacherId, scope);
    if (!body.courseId) throw badRequest('Chọn khoá học của lớp', 'COURSE_REQUIRED');
    const cc = await classCourseData(body.courseId);
    // mã lớp = tên lớp (T203A1…), cũng là mã mời
    const level = CLASS_LEVEL.safeParse(body.level);
    if (!level.success) throw badRequest('Chọn trình độ của lớp (A1, A2, B1, B2, C1, C2)', 'LEVEL_REQUIRED');
    const code = await nextClassCode(prisma, cc.courseId, level.data);
    const c = await prisma.class.create({ data: { ...body, ...cc, name: code, departmentId, code, joinCode: await newJoinCode() }, include: classInclude });
    await audit(req, 'CLASS_CREATE', 'class', c.id, { after: { name: c.name, teacherId: c.teacherId } });
    await notify([c.teacherId], { type: 'CLASS', title: 'Bạn được phân công lớp mới', message: `${c.name} · mã mời ${c.joinCode}`, link: `/teacher/classes/${c.id}`, refType: 'CLASS', refId: c.id });
    return toClassRoom(c);
  })
);

/** Đổi giáo viên phụ trách / cập nhật thông tin lớp / lưu trữ */
headRouter.patch(
  '/classes/:id',
  handler(async (req) => {
    const c = await scopedClass(req, idParam(req));
    const body = parse(classBody.partial().extend({ isArchived: z.boolean().optional() }), req.body);
    const scope = await scopeOf(req);
    if (body.teacherId) await assertTeacherInScope(body.teacherId, scope);
    // chuyển lớp sang bộ môn khác: phải là bộ môn mình phụ trách (không đẩy lớp ra ngoài / vào bộ môn người khác)
    if (body.departmentId !== undefined && scope && !scope.includes(body.departmentId)) throw forbidden('Bộ môn đích không thuộc phạm vi bạn phụ trách');
    const cc = body.courseId ? await classCourseData(body.courseId) : null;
    const { courseId: _cid, ...rest } = body;
    const updated = await prisma.$transaction(async (tx) => {
      // lớp thuộc khoá: tên = mã lớp; đổi trình độ → đổi phần trình độ của mã
      const code = c.courseId && rest.level && CLASS_LEVEL.safeParse(rest.level).success ? codeWithLevel(c.code, rest.level) : c.code;
      const row = await tx.class.update({ where: { id: c.id }, data: { ...rest, ...classTrackData(rest), ...(cc ?? {}), ...(c.courseId ? { name: code, code } : {}) }, include: classInclude });
      if (cc && cc.courseId !== c.courseId) await enrollClassCourse(tx, cc.courseId, (await tx.classMember.findMany({ where: { classId: c.id, status: 'ACTIVE' }, select: { studentId: true } })).map((m) => m.studentId));
      return row;
    });
    if (body.departmentId && body.departmentId !== c.departmentId) await audit(req, 'CLASS_MOVE_DEPARTMENT', 'class', c.id, { severity: 'WARN', before: { departmentId: c.departmentId }, after: { departmentId: body.departmentId } });
    if (body.teacherId && body.teacherId !== c.teacherId) {
      await audit(req, 'CLASS_REASSIGN', 'class', c.id, { severity: 'WARN', before: { teacherId: c.teacherId }, after: { teacherId: body.teacherId } });
      await notify([body.teacherId], { type: 'CLASS', title: 'Bạn được phân công phụ trách lớp', message: updated.name, link: `/teacher/classes/${c.id}`, refType: 'CLASS', refId: c.id });
      await prisma.classSession.updateMany({ where: { classId: c.id, sessionDate: { gte: startOfToday() }, teacherId: c.teacherId }, data: { teacherId: body.teacherId } });
    }
    return toClassRoom(updated, (await classStats([updated])).get(updated.id));
  })
);

async function assertTeacherInScope(teacherId: string, scope: string[] | null) {
  const t = await prisma.user.findFirst({ where: { id: teacherId, deletedAt: null, role: { in: ['TEACHER', 'HEAD_TEACHER'] }, status: 'ACTIVE', ...(scope ? { departmentId: { in: scope } } : {}) } });
  if (!t) throw badRequest('Giáo viên không thuộc bộ môn hoặc chưa hoạt động', 'INVALID_TEACHER');
}

// ======================= Học viên bộ môn =======================
headRouter.get(
  '/students',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const classes = await prisma.class.findMany({ where: { ...classWhere(scope), isArchived: false }, select: { id: true, examType: true } });
    return deptStudents(classes);
  })
);

/** Nhắc giáo viên chủ nhiệm về học viên có nguy cơ */
headRouter.post(
  '/students/:id/remind-teacher',
  handler(async (req) => {
    const studentId = idParam(req);
    const { classId, note } = parse(z.object({ classId: uuid, note: z.string().max(500).optional() }), req.body);
    const c = await scopedClass(req, classId);
    const member = await prisma.classMember.findUnique({ where: { classId_studentId: { classId: c.id, studentId } }, include: { student: { select: { fullName: true } } } });
    if (!member || member.status !== 'ACTIVE') throw notFound('Học viên trong lớp');
    const s = member.student;
    await notify([c.teacherId], { type: 'CLASS', title: `Theo dõi học viên ${s.fullName}`, message: note ?? `Trưởng bộ môn đề nghị liên hệ học viên ${s.fullName} (lớp ${c.name}).`, link: `/teacher/students?id=${studentId}`, refType: 'CLASS', refId: c.id });
    return { ok: true };
  })
);

// ======================= Lịch dạy bộ môn =======================
headRouter.get(
  '/schedule',
  handler(async (req) => {
    const q = parse(z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }), req.query);
    const scope = await scopeOf(req);
    const from = q.from ?? startOfWeek();
    const to = q.to ?? addDays(from, 7);
    const sessions = await prisma.classSession.findMany({
      where: { sessionDate: { gte: from, lt: to }, class: classWhere(scope) },
      include: { class: { select: { id: true, name: true, examType: true, teacher: { select: { fullName: true } } } }, teacher: { select: { fullName: true } } },
      orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }],
    });
    return {
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
      sessions: sessions.map((s) => ({ ...toSessionRow(s), teacher: s.teacher?.fullName ?? s.class.teacher.fullName, examType: s.class.examType })),
      conflicts: await roomConflicts(scope, from, to),
    };
  })
);

/** Trùng phòng (lớp online): 2 buổi của 2 lớp khác nhau cùng ngày, cùng link phòng học, khoảng giờ giao nhau */
async function roomConflicts(scope: string[] | null, from: Date, to: Date) {
  const sessions = await prisma.classSession.findMany({
    where: { sessionDate: { gte: from, lt: to }, status: { not: 'CANCELLED' }, class: classWhere(scope) },
    include: { class: { select: { id: true, name: true, room: true } } },
  });
  const out: { date: string; room: string; start: string; end: string; sessions: { id: string; classId: string; className: string; start: string; end: string }[] }[] = [];
  for (let i = 0; i < sessions.length; i++)
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i];
      const b = sessions[j];
      const roomA = (a.room ?? a.class.room ?? '').trim().toLowerCase();
      const roomB = (b.room ?? b.class.room ?? '').trim().toLowerCase();
      if (!/^https?:\/\//.test(roomA) || roomA !== roomB || a.class.id === b.class.id || a.sessionDate.getTime() !== b.sessionDate.getTime()) continue;
      if (a.startTime < b.endTime && b.startTime < a.endTime)
        out.push({
          date: a.sessionDate.toISOString().slice(0, 10),
          room: a.room ?? a.class.room ?? '',
          start: hhmm(a.startTime < b.startTime ? a.startTime : b.startTime),
          end: hhmm(a.endTime > b.endTime ? a.endTime : b.endTime),
          sessions: [a, b].map((s) => ({ id: s.id, classId: s.class.id, className: s.class.name, start: hhmm(s.startTime), end: hhmm(s.endTime) })),
        });
    }
  return out;
}

// ======================= Phê duyệt học liệu =======================
type QueueRow = { resource_type: string; id: string; title: string | null; author_id: string | null; updated_at: Date };

/**
 * Hàng chờ phê duyệt trong phạm vi bộ môn: nội dung do giáo viên thuộc bộ môn mình gửi lên.
 * Nội dung của admin/hệ thống (tác giả không thuộc bộ môn nào) hiện cho mọi trưởng bộ môn.
 */
async function scopedQueue(req: Request, id?: string): Promise<QueueRow[]> {
  const scope = await scopeOf(req);
  const viewRows = id
    ? await prisma.$queryRaw<QueueRow[]>`SELECT resource_type, id::text AS id, title, author_id::text AS author_id, updated_at FROM v_review_queue WHERE id = ${id}::uuid`
    : await prisma.$queryRaw<QueueRow[]>`SELECT resource_type, id::text AS id, title, author_id::text AS author_id, updated_at FROM v_review_queue ORDER BY updated_at ASC`;
  // Đề xuất sửa bài học khoá dùng chung (bảng riêng — không đổi view v_review_queue mà app gốc dùng chung DB đang đọc)
  const lc = await prisma.lessonChangeRequest.findMany({
    where: { status: 'PENDING_REVIEW', deletedAt: null, lesson: { deletedAt: null }, ...(id ? { id } : {}) },
    select: { id: true, kind: true, authorId: true, updatedAt: true, lesson: { select: { title: true } } },
    orderBy: { updatedAt: 'asc' },
  });
  const rows: QueueRow[] = [
    ...viewRows,
    ...lc.map((r) => ({ resource_type: 'LESSON_CHANGE', id: r.id, title: `${r.lesson.title} · ${KIND_LABEL[r.kind] ?? r.kind}`, author_id: r.authorId, updated_at: r.updatedAt })),
  ].sort((a, b) => a.updated_at.getTime() - b.updated_at.getTime());
  if (!scope) return rows;
  const authorIds = [...new Set(rows.map((r) => r.author_id).filter((x): x is string => !!x))];
  const authors = await prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, departmentId: true } });
  const deptOf = new Map(authors.map((a) => [a.id, a.departmentId]));
  return rows.filter((r) => {
    const d = r.author_id ? deptOf.get(r.author_id) : null;
    return !d || scope.includes(d);
  });
}
const APPROVAL_TYPE: Record<string, 'QUESTION' | 'TEST' | 'LESSON' | 'POST'> = {
  COURSE: 'LESSON',
  LESSON: 'LESSON',
  PASSAGE: 'QUESTION',
  QUESTION: 'QUESTION',
  TEST: 'TEST',
  GRAMMAR: 'POST',
  SPEAKING: 'POST',
  POST: 'POST',
  LESSON_CHANGE: 'LESSON',
};
const RESOURCE_TYPES = ['COURSE', 'LESSON', 'PASSAGE', 'QUESTION', 'TEST', 'GRAMMAR', 'SPEAKING', 'POST', 'LESSON_CHANGE'] as const;
type ResourceType = (typeof RESOURCE_TYPES)[number];

async function summaryOf(type: string, id: string): Promise<string> {
  switch (type) {
    case 'LESSON_CHANGE': {
      const r = await prisma.lessonChangeRequest.findUnique({ where: { id }, select: { kind: true, payload: true } });
      const p = (r?.payload ?? {}) as { videoUrl?: string | null; exercises?: unknown[]; passScorePct?: number | null; cues?: unknown[] | null };
      if (r?.kind === 'VIDEO') return p.videoUrl ? `Video mới: ${p.videoUrl}` : 'Gỡ video khỏi bài';
      if (r?.kind === 'TEST') return `${p.exercises?.length ?? 0} câu${p.passScorePct ? ` · đạt ${p.passScorePct}%` : ''}`;
      if (r?.kind === 'TRANSCRIPT') return p.cues?.length ? `${p.cues.length} câu thoại` : 'Gỡ phụ đề';
      return '';
    }
    case 'COURSE':
      return (await prisma.course.findUnique({ where: { id }, select: { description: true } }))?.description.slice(0, 200) ?? '';
    case 'LESSON':
      return (await prisma.lesson.findUnique({ where: { id }, select: { summary: true, type: true, durationMin: true } }).then((l) => (l ? `${l.type} · ${l.durationMin} phút${l.summary ? ` · ${l.summary}` : ''}` : ''))) ?? '';
    case 'QUESTION':
      return (await prisma.question.findUnique({ where: { id }, select: { part: true, stem: true } }).then((q) => (q ? `${partName(q.part)} · ${q.stem.slice(0, 160)}` : ''))) ?? '';
    case 'PASSAGE':
      return (await prisma.passage.findUnique({ where: { id }, select: { part: true, _count: { select: { questionPassages: true } } } }).then((p) => (p ? `${p.part ?? ''} · ${p._count.questionPassages} câu hỏi` : ''))) ?? '';
    case 'TEST':
      return (await prisma.mockTest.findUnique({ where: { id }, select: { totalQuestions: true, durationMin: true, examType: true } }).then((t) => (t ? `${t.examType} · ${t.totalQuestions} câu · ${t.durationMin} phút` : ''))) ?? '';
    case 'POST':
      return (await prisma.post.findUnique({ where: { id }, select: { excerpt: true } }))?.excerpt ?? '';
    case 'GRAMMAR':
      return (await prisma.grammarTopic.findUnique({ where: { id }, select: { summary: true } }))?.summary.slice(0, 200) ?? '';
    default:
      return '';
  }
}

headRouter.get(
  '/approvals',
  handler(async (req) => {
    const rows = await scopedQueue(req);
    const authors = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.author_id).filter((x): x is string => !!x))] } }, select: { id: true, fullName: true, avatarUrl: true } });
    const authorOf = new Map(authors.map((a) => [a.id, a]));
    // tóm tắt câu hỏi lấy 1 lần (hàng chờ có thể hàng nghìn câu — tránh N+1 truy vấn)
    const qIds = rows.filter((r) => r.resource_type === 'QUESTION').map((r) => r.id);
    const qSummary = new Map(
      (qIds.length ? await prisma.question.findMany({ where: { id: { in: qIds } }, select: { id: true, part: true, stem: true } }) : []).map((q) => [q.id, `${partName(q.part)} · ${q.stem.slice(0, 160)}`])
    );
    const pending = await Promise.all(
      rows.map(async (r) => {
        const a = r.author_id ? authorOf.get(r.author_id) : undefined;
        return {
          id: r.id,
          resourceType: r.resource_type,
          type: APPROVAL_TYPE[r.resource_type] ?? 'POST',
          title: r.title ?? '(không tiêu đề)',
          author: a?.fullName ?? 'Hệ thống',
          authorAvatar: a?.avatarUrl ?? undefined,
          submittedAt: r.updated_at.toISOString(),
          status: 'PENDING' as const,
          summary: r.resource_type === 'QUESTION' ? qSummary.get(r.id) ?? '' : await summaryOf(r.resource_type, r.id),
        };
      })
    );
    // Lịch sử duyệt lấy từ audit_logs (mọi thao tác duyệt đều được ghi)
    const logs = await prisma.auditLog.findMany({
      where: { action: { in: ['CONTENT_APPROVE', 'CONTENT_REJECT'] }, ...(me(req).role === 'ADMIN' ? {} : { actorId: me(req).id }) },
      include: { actor: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const history = logs.map((l) => {
      const after = (l.afterData ?? {}) as { title?: string; author?: string; note?: string; summary?: string };
      return {
        id: l.resourceId ?? l.id,
        resourceType: l.resourceType,
        type: APPROVAL_TYPE[l.resourceType] ?? 'POST',
        title: after.title ?? '',
        author: after.author ?? '',
        submittedAt: l.createdAt.toISOString(),
        status: (l.action === 'CONTENT_APPROVE' ? 'APPROVED' : 'REJECTED') as 'APPROVED' | 'REJECTED',
        summary: after.summary ?? '',
        reviewer: l.actor?.fullName,
        note: after.note,
      };
    });
    return [...pending, ...history];
  })
);

/** Đổi trạng thái nội dung chờ duyệt (luồng #11) */
async function review(req: Request, decision: 'APPROVE' | 'REJECT') {
  const type = parse(z.enum(RESOURCE_TYPES), String(req.params.type).toUpperCase()) as ResourceType;
  const id = idParam(req);
  const { note } = parse(z.object({ note: z.string().trim().max(2000).optional() }), req.body ?? {});
  if (decision === 'REJECT' && !note) throw badRequest('Cần ghi lý do từ chối', 'NOTE_REQUIRED');
  const status: ContentStatus = decision === 'APPROVE' ? 'PUBLISHED' : 'REJECTED';
  const reviewer = me(req).id;
  const row = (await scopedQueue(req, id))[0];
  if (!row || row.resource_type !== type) throw notFound('Nội dung chờ duyệt');
  // Nguyên tắc 4 mắt: người soạn không tự duyệt (quản trị viên vẫn duyệt được để không tắc khi bộ môn chỉ có 1 trưởng bộ môn)
  if (row.author_id === reviewer && me(req).role !== 'ADMIN') throw forbidden('Không tự duyệt nội dung do chính bạn soạn — cần trưởng bộ môn khác hoặc quản trị viên');
  const summary = await summaryOf(type, id);
  const data = { status, reviewNote: note ?? null };
  let videoChange: { lessonId: string; oldUrl: string | null | undefined; newUrl: string | null | undefined } | null = null;
  let rejectedVideo: string | null = null;
  await prisma.$transaction(async (tx) => {
    switch (type) {
      case 'LESSON_CHANGE': {
        // chỉ một kết luận (2 trưởng bộ môn / bấm đúp); claim TRƯỚC rồi mới đọc payload (khoá dòng → giáo viên không đổi payload giữa chừng)
        const claim = await tx.lessonChangeRequest.updateMany({ where: { id, status: 'PENDING_REVIEW' }, data: { ...data, reviewedById: reviewer } });
        if (!claim.count) throw conflict('Đề xuất vừa được xử lý', 'ALREADY_REVIEWED');
        const r = await tx.lessonChangeRequest.findUniqueOrThrow({ where: { id } });
        const p = r.payload as { baseUpdatedAt?: string; videoUrl?: string | null };
        if (status === 'PUBLISHED') {
          if (r.kind === 'TEST' && p.baseUpdatedAt) {
            const l = await tx.lesson.findUniqueOrThrow({ where: { id: r.lessonId }, select: { updatedAt: true } });
            if (l.updatedAt.toISOString() !== p.baseUpdatedAt) throw conflict('Đề đã được sửa sau khi giáo viên đề xuất — từ chối để giáo viên soạn lại trên bản mới', 'STALE_PROPOSAL');
          }
          const out = await applyLessonChange(tx, r.lessonId, r.kind, r.payload as never);
          if (r.kind === 'VIDEO') videoChange = { lessonId: r.lessonId, oldUrl: out.oldVideoUrl, newUrl: out.newVideoUrl };
        } else if (r.kind === 'VIDEO') rejectedVideo = p.videoUrl ?? null;
        break;
      }
      case 'COURSE':
        await tx.course.update({ where: { id }, data: { ...data, reviewedById: reviewer, publishedAt: status === 'PUBLISHED' ? new Date() : undefined } });
        break;
      case 'LESSON':
        await tx.lesson.update({ where: { id }, data: { ...data, reviewedById: reviewer } });
        break;
      case 'PASSAGE':
        await tx.passage.update({ where: { id }, data: { ...data, reviewedById: reviewer } });
        break;
      case 'QUESTION':
        await tx.question.update({ where: { id }, data: { ...data, reviewedById: reviewer } });
        break;
      case 'TEST': {
        // Chốt chặn: đề không được xuất bản khi còn câu nháp / bị từ chối / đã xoá / chờ duyệt của tác giả khác (học viên sẽ làm câu chưa duyệt)
        if (status === 'PUBLISHED') {
          const bad = await tx.mockTestQuestion.count({
            where: {
              testId: id,
              question: {
                OR: [
                  { deletedAt: { not: null } },
                  { status: { in: ['DRAFT', 'REJECTED', 'ARCHIVED'] } },
                  // đề không có tác giả (hệ thống / tác giả đã xoá) → mọi câu chờ duyệt đều chặn
                  row.author_id ? { status: 'PENDING_REVIEW' as const, OR: [{ authorId: { not: row.author_id } }, { authorId: null }] } : { status: 'PENDING_REVIEW' as const },
                ],
              },
            },
          });
          if (bad) throw conflict(`Đề có ${bad} câu chưa được duyệt / đang nháp / đã xoá — từ chối để giáo viên xử lý`, 'TEST_HAS_UNREVIEWED');
        }
        await tx.mockTest.update({ where: { id }, data: { ...data, reviewedById: reviewer } });
        // Câu hỏi mới của chính tác giả nằm trong đề được duyệt/từ chối cùng đề
        const own = row.author_id ? await tx.mockTestQuestion.findMany({ where: { testId: id, question: { status: 'PENDING_REVIEW', authorId: row.author_id, deletedAt: null } }, select: { questionId: true } }) : [];
        if (own.length) await tx.question.updateMany({ where: { id: { in: own.map((o) => o.questionId) } }, data: { ...data, reviewedById: reviewer } });
        break;
      }
      case 'POST':
        await tx.post.update({ where: { id }, data: { status, publishedAt: status === 'PUBLISHED' ? new Date() : undefined } });
        break;
      case 'GRAMMAR':
        await tx.grammarTopic.update({ where: { id }, data: { status } });
        break;
      case 'SPEAKING':
        await tx.speakingMaterial.update({ where: { id }, data: { status } });
        break;
    }
    const author = row.author_id ? await tx.user.findUnique({ where: { id: row.author_id }, select: { fullName: true } }) : null;
    await audit(req, decision === 'APPROVE' ? 'CONTENT_APPROVE' : 'CONTENT_REJECT', type, id, { tx, after: { title: row.title, author: author?.fullName, note, summary } });
    if (type === 'LESSON_CHANGE') {
      await notify([row.author_id], { type: 'REVIEW', title: decision === 'APPROVE' ? 'Đề xuất sửa bài học đã được duyệt' : 'Đề xuất sửa bài học bị từ chối', message: decision === 'APPROVE' ? `"${row.title}" đã áp dụng cho các lớp học khoá này.` : `"${row.title}": ${note}`, refType: type, refId: id }, tx);
      return;
    }
    await notify(
      [row.author_id],
      {
        type: 'REVIEW',
        title: decision === 'APPROVE' ? 'Học liệu đã được duyệt' : 'Học liệu bị từ chối',
        message: decision === 'APPROVE' ? `"${row.title}" đã được xuất bản tới học viên.` : `"${row.title}": ${note}`,
        refType: type,
        refId: id,
      },
      tx
    );
  });
  // sau commit: xoá tệp video cũ / tệp của đề xuất bị từ chối, báo học viên có video mới
  const vc = videoChange as { lessonId: string; oldUrl: string | null | undefined; newUrl: string | null | undefined } | null;
  if (vc) await afterVideoChange(vc.lessonId, vc.oldUrl, vc.newUrl).catch(() => undefined);
  if (rejectedVideo) {
    const f = localVideoFile(rejectedVideo);
    if (f) await removeFile(f).catch(() => undefined);
  }
  return { id, status };
}
/** Nội dung đầy đủ để thẩm định (lựa chọn, đáp án đúng, lời giải; đề → danh sách câu) — checklist yêu cầu xác nhận "có lời giải" */
headRouter.get(
  '/approvals/:type/:id/detail',
  handler(async (req) => {
    const type = parse(z.enum(RESOURCE_TYPES), String(req.params.type).toUpperCase()) as ResourceType;
    const id = idParam(req);
    const row = (await scopedQueue(req, id))[0];
    if (!row || row.resource_type !== type) throw notFound('Nội dung chờ duyệt');
    const inc = { passage: { select: { id: true, title: true } } } as const;
    if (type === 'QUESTION') {
      const q = await prisma.question.findUnique({ where: { id }, include: inc });
      return { questions: q ? [toQuestionRow(q)] : [] };
    }
    if (type === 'TEST') {
      const links = await prisma.mockTestQuestion.findMany({ where: { testId: id }, include: { question: { include: inc } }, orderBy: { questionNo: 'asc' }, take: 300 });
      return { questions: links.filter((l) => !l.question.deletedAt).map((l) => toQuestionRow(l.question)) };
    }
    if (type === 'PASSAGE') {
      const qs = await prisma.question.findMany({ where: { passageId: id, deletedAt: null }, include: inc, orderBy: { orderInPassage: 'asc' } });
      return { questions: qs.map(toQuestionRow) };
    }
    return { questions: [] };
  })
);

headRouter.post('/approvals/:type/:id/approve', handler((req) => review(req, 'APPROVE')));
headRouter.post('/approvals/:type/:id/reject', handler((req) => review(req, 'REJECT')));

// ======================= Ngân hàng câu hỏi (xem) =======================
/** VSTEP_R1 → "VSTEP Đọc · phần 1", TOEIC_P5 → "TOEIC Part 5" (thẻ duyệt hiển thị cho người, không hiện mã enum) */
const partName = (p: string) => {
  const t = /^TOEIC_P(\d)$/.exec(p);
  if (t) return `TOEIC Part ${t[1]}`;
  const v = /^VSTEP_([LRWS])(\d)$/.exec(p);
  return v ? `VSTEP ${({ L: 'Nghe', R: 'Đọc', W: 'Viết', S: 'Nói' } as const)[v[1] as 'L' | 'R' | 'W' | 'S']} · phần ${v[2]}` : p;
};
const EXAM_PARTS = ['TOEIC_P1', 'TOEIC_P2', 'TOEIC_P3', 'TOEIC_P4', 'TOEIC_P5', 'TOEIC_P6', 'TOEIC_P7', 'VSTEP_L1', 'VSTEP_L2', 'VSTEP_L3', 'VSTEP_R1', 'VSTEP_R2', 'VSTEP_R3', 'VSTEP_R4', 'VSTEP_W1', 'VSTEP_W2', 'VSTEP_S1', 'VSTEP_S2', 'VSTEP_S3'] as const;
const SKILLS = ['LISTENING', 'READING', 'WRITING', 'SPEAKING', 'VOCABULARY', 'GRAMMAR'] as const;
export const questionFilter = pageQuery.extend({
  examType: z.enum(['TOEIC', 'VSTEP']).optional(),
  part: z.enum(EXAM_PARTS).optional(),
  skill: z.enum(SKILLS).optional(),
  status: z.enum(['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'ARCHIVED']).optional(),
  type: z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE_NOT_GIVEN', 'FILL_IN_BLANK', 'MATCHING', 'ESSAY', 'SPEAKING_RESPONSE']).optional(),
});

/** Câu hỏi dạng gọn cho bảng (CrudEditor) */
export const toQuestionRow = (q: Prisma.QuestionGetPayload<{ include: { passage: { select: { id: true; title: true } } } }>) => ({
  id: q.id,
  examType: q.examType,
  part: q.part,
  skill: q.skill,
  type: q.type,
  level: q.level ?? undefined,
  stem: q.stem,
  options: (q.options ?? []) as { key: string; text: string }[],
  correctAnswer: ((q.correctAnswer as { keys?: string[] } | null)?.keys ?? [])[0] ?? '',
  explanation: q.explanationMd ?? '',
  translationVi: q.translationVi ?? undefined,
  audioUrl: q.audioUrl ?? undefined,
  imageUrl: q.imageUrl ?? undefined,
  // dạng bài Viết / Nói (TOEIC S&W chưa có part riêng trong enum → nhận diện qua task_config)
  taskConfig: (q.taskConfig as Record<string, unknown> | null) ?? undefined,
  passageId: q.passageId ?? undefined,
  passageTitle: q.passage?.title ?? undefined,
  tagIds: q.tagIds,
  status: q.status,
  reviewNote: q.reviewNote ?? undefined,
  authorId: q.authorId ?? undefined,
  source: q.source,
  version: q.version,
  difficulty: Number(q.irtB),
  correctRate: q.correctRate === null ? undefined : Number(q.correctRate),
  hasExplanation: !!q.explanationMd,
  createdAt: q.createdAt.toISOString(),
});

export async function listQuestions(raw: unknown, extra: Prisma.QuestionWhereInput = {}) {
  const f = parse(questionFilter, raw);
  const base: Prisma.QuestionWhereInput = {
    deletedAt: null,
    ...extra,
    ...(f.examType ? { examType: f.examType } : {}),
    ...(f.part ? { part: f.part as ExamPart } : {}),
    ...(f.skill ? { skill: f.skill as SkillType } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.type ? { type: f.type } : {}),
  };
  // gõ sai / thiếu dấu → câu hỏi có nội dung gần giống
  const s = await fuzzyWhere<Prisma.QuestionWhereInput>(f.q, { from: 'questions', id: 'id', cols: ['stem'], where: 'deleted_at IS NULL' }, { stem: { contains: f.q, mode: 'insensitive' } }, (w) => prisma.question.count({ where: { ...base, ...w } }));
  const where: Prisma.QuestionWhereInput = { ...base, ...s.where };
  const [items, total, byPart] = await Promise.all([
    prisma.question.findMany({ where, include: { passage: { select: { id: true, title: true } } }, orderBy: [{ part: 'asc' }, { createdAt: 'asc' }], skip: (f.page - 1) * f.pageSize, take: f.pageSize }),
    prisma.question.count({ where }),
    prisma.question.groupBy({ by: ['part'], where, _count: true }),
  ]);
  return { ...paged(byOrder(items, s.order).map(toQuestionRow), total, f), fuzzy: s.fuzzy, byPart: byPart.map((b) => ({ part: b.part, count: b._count })) };
}

async function scopedQuestion(req: Request) {
  const scope = await scopeOf(req);
  const examTypes = scope ? [...new Set((await prisma.department.findMany({ where: { id: { in: scope } }, select: { examType: true } })).map((d) => d.examType))] : null;
  const q = await prisma.question.findFirst({ where: { id: idParam(req), deletedAt: null, ...(examTypes ? { examType: { in: examTypes } } : {}) } });
  if (!q) throw notFound('Câu hỏi');
  return q;
}
const qEditBody = z.object({
  stem: z.string().trim().min(1).optional(),
  options: z.array(z.object({ key: z.string().max(4), text: z.string() })).nullish(),
  correctAnswer: z.string().max(4).nullish(),
  explanation: z.string().max(20000).nullish(),
  translationVi: z.string().max(20000).nullish(),
  /** độ khó ước lượng 1–5 (→ irt_b) */
  difficulty: z.number().int().min(1).max(5).optional(),
});
/** Hiệu đính câu hỏi (vd sau khiếu nại). Câu nằm trong đề đã xuất bản: trigger CSDL lưu phiên bản cũ; trưởng bộ môn tự sửa nên xuất bản lại ngay. */
headRouter.patch(
  '/question-bank/:id',
  handler(async (req) => {
    const q = await scopedQuestion(req);
    const b = parse(qEditBody, req.body);
    const data: Prisma.QuestionUpdateInput = {
      ...(b.stem !== undefined ? { stem: b.stem } : {}),
      ...(b.options !== undefined ? { options: b.options ?? Prisma.JsonNull } : {}),
      ...(b.correctAnswer !== undefined ? { correctAnswer: b.correctAnswer ? { keys: [b.correctAnswer.toUpperCase()] } : Prisma.JsonNull } : {}),
      ...(b.explanation !== undefined ? { explanationMd: b.explanation } : {}),
      ...(b.translationVi !== undefined ? { translationVi: b.translationVi } : {}),
      ...(b.difficulty !== undefined ? { irtB: bFromDifficulty(b.difficulty) } : {}),
    };
    const inc = { passage: { select: { id: true, title: true } } } as const;
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.question.update({ where: { id: q.id }, data, include: inc });
      if (b.correctAnswer !== undefined) await resolveMistakesForNewKey(tx, q.id, correctKeyOf(q), b.correctAnswer);
      const fixed = q.status === 'PUBLISHED' && u.status === 'PENDING_REVIEW' ? await tx.question.update({ where: { id: q.id }, data: { status: 'PUBLISHED', reviewedById: me(req).id }, include: inc }) : u;
      await audit(req, 'QUESTION_EDIT', 'question', q.id, { tx, before: { stem: q.stem, correctAnswer: q.correctAnswer, version: q.version }, after: { stem: fixed.stem, correctAnswer: fixed.correctAnswer, version: fixed.version } });
      return fixed;
    });
    return toQuestionRow(updated);
  })
);
/** Lưu trữ (ẩn khỏi học viên, bài làm cũ vẫn xem được) hoặc khôi phục câu hỏi */
headRouter.post(
  '/question-bank/:id/archive',
  handler(async (req) => {
    const q = await scopedQuestion(req);
    const { archived } = parse(z.object({ archived: z.boolean().default(true) }), req.body ?? {});
    if (archived && q.status === 'ARCHIVED') throw conflict('Câu hỏi đã được lưu trữ');
    // chỉ lưu trữ câu ĐÃ XUẤT BẢN: lưu trữ rồi khôi phục (→ PUBLISHED) câu nháp / chờ duyệt = xuất bản không qua duyệt 4 mắt
    if (archived && q.status !== 'PUBLISHED') throw conflict('Chỉ lưu trữ được câu đã xuất bản — câu nháp / chờ duyệt hãy dùng Duyệt / Từ chối', 'NOT_PUBLISHED');
    if (!archived && q.status !== 'ARCHIVED') throw conflict('Câu hỏi không ở trạng thái lưu trữ');
    const u = await prisma.question.update({ where: { id: q.id }, data: { status: archived ? 'ARCHIVED' : 'PUBLISHED', reviewedById: me(req).id }, include: { passage: { select: { id: true, title: true } } } });
    await audit(req, archived ? 'QUESTION_ARCHIVE' : 'QUESTION_RESTORE', 'question', q.id, { after: { title: q.stem.slice(0, 80) } });
    return toQuestionRow(u);
  })
);

headRouter.get(
  '/question-bank',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const deps = scope ? await prisma.department.findMany({ where: { id: { in: scope } }, select: { examType: true } }) : [];
    const examTypes = [...new Set(deps.map((d) => d.examType))];
    // Bản nháp là riêng của tác giả cho tới khi gửi duyệt
    return listQuestions(req.query, { NOT: { status: 'DRAFT' }, ...(scope ? { examType: { in: examTypes } } : {}) });
  })
);
headRouter.get(
  '/question-bank/:id',
  handler(async (req) => {
    const base = await scopedQuestion(req);
    const q = await prisma.question.findUniqueOrThrow({ where: { id: base.id }, include: { passage: true } });
    return { ...toQuestionRow(q), passage: q.passage ? { id: q.passage.id, title: q.passage.title, contentMd: q.passage.contentMd, transcript: q.passage.transcript, audioUrl: q.passage.audioUrl, imageUrl: q.passage.imageUrl } : null };
  })
);

// ======================= Kiểm định chấm bài =======================
type Criterion = { key: string; label: string; description?: string; weight?: number };
const gradingInclude = {
  rubric: true,
  grader: { select: { fullName: true } },
  answer: { include: { question: { select: { id: true, stem: true } }, attempt: { include: { user: true } } } },
  submission: { include: { student: true, assignment: { include: { class: { select: { id: true, name: true, teacher: { select: { fullName: true } } } } } } } },
} satisfies Prisma.GradingInclude;
type GradingFull = Prisma.GradingGetPayload<{ include: typeof gradingInclude }>;

function gradingScope(scope: string[] | null): Prisma.GradingWhereInput {
  if (!scope) return {};
  return { OR: [{ submission: { assignment: { class: { departmentId: { in: scope } } } } }, { grader: { departmentId: { in: scope } } }] };
}

/** Điểm AI gần nhất của cùng bài (answer / submission) → hiển thị cạnh điểm GV */
async function aiTotals(rows: { answerId: string | null; submissionId: string | null }[]) {
  const answerIds = rows.flatMap((r) => (r.answerId ? [r.answerId] : []));
  const submissionIds = rows.flatMap((r) => (r.submissionId ? [r.submissionId] : []));
  if (!answerIds.length && !submissionIds.length) return new Map<string, number>();
  const ai = await prisma.grading.findMany({
    where: { graderType: 'AI', OR: [{ answerId: { in: answerIds } }, { submissionId: { in: submissionIds } }] },
    orderBy: { gradedAt: 'asc' },
    select: { answerId: true, submissionId: true, totalScore: true },
  });
  const m = new Map<string, number>();
  for (const a of ai) m.set((a.answerId ?? a.submissionId)!, Number(a.totalScore)); // asc → bản cuối thắng
  return m;
}
const withAi = async (rows: GradingFull[]) => {
  const m = await aiTotals(rows);
  return rows.map((g) => toGradingReview(g, m.get((g.answerId ?? g.submissionId) ?? '')));
};

function toGradingReview(g: GradingFull, aiTotal?: number) {
  const student = g.submission?.student ?? g.answer?.attempt.user;
  const cls = g.submission?.assignment.class;
  return {
    id: g.id,
    classId: cls?.id ?? '',
    className: cls?.name ?? 'Luyện tập tự do',
    teacher: g.grader?.fullName ?? cls?.teacher.fullName ?? '',
    studentName: student?.fullName ?? '',
    avatarUrl: student?.avatarUrl ?? undefined,
    type: (g.rubric.skill === 'SPEAKING' ? 'SPEAKING' : 'ESSAY') as 'ESSAY' | 'SPEAKING',
    taskId: g.answer?.question.id ?? g.submission?.assignment.targetId ?? '',
    taskTitle: g.answer?.question.stem.slice(0, 160) ?? g.submission?.assignment.title ?? '',
    content: g.submission?.content ?? g.answer?.textAnswer ?? '',
    audioUrl: g.submission?.audioUrl ?? g.answer?.audioUrl ?? undefined,
    gradedAt: g.gradedAt.toISOString(),
    teacherCriteria: g.criteriaScores as Record<string, number>,
    teacherTotal: Number(g.totalScore),
    teacherFeedback: g.feedback ?? '',
    status: (g.reviewStatus ?? 'PENDING') as 'PENDING' | 'AGREED' | 'ADJUSTED',
    reviewReason: (g.reviewReason ?? undefined) as 'SAMPLE' | 'AI_GAP' | 'APPEAL' | undefined,
    aiTotal,
    headCriteria: (g.reviewScores as Record<string, number> | null) ?? undefined,
    headTotal: g.reviewTotal === null ? undefined : Number(g.reviewTotal),
    headNote: g.reviewNote ?? undefined,
    rubric: { code: g.rubric.code, name: g.rubric.name, scaleMax: Number(g.rubric.scaleMax), criteria: withBands(g.rubric.criteria as Criterion[]) },
  };
}

/**
 * Mức đồng thuận AI – giáo viên (bản chấm chính thức của GV so với bản AI chấm gần nhất cùng bài, thang 10):
 * MAE, tỉ lệ lệch < 1 điểm, độ lệch hệ thống (GV − AI; dương = GV chấm cao hơn AI), theo từng giáo viên.
 */
headRouter.get(
  '/ai-agreement',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const { days } = parse(z.object({ days: z.coerce.number().int().min(7).max(365).default(90) }), req.query);
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await prisma.$queryRaw<{ grader_id: string; name: string; n: number; mae: number; within1: number; bias: number }[]>`
      WITH t AS (
        SELECT g.grader_id, COALESCE(g.answer_id, g.submission_id) AS k, g.total_score::float8 AS ts
        FROM gradings g JOIN users u ON u.id = g.grader_id
        WHERE g.grader_type = 'TEACHER' AND g.is_final AND g.graded_at >= ${since}
          AND (${scope === null} OR u.department_id = ANY(${scope ?? []}::uuid[]))),
      a AS (
        SELECT DISTINCT ON (COALESCE(answer_id, submission_id)) COALESCE(answer_id, submission_id) AS k, total_score::float8 AS ai
        FROM gradings WHERE grader_type = 'AI' AND COALESCE(answer_id, submission_id) IN (SELECT k FROM t)
        ORDER BY COALESCE(answer_id, submission_id), graded_at DESC)
      SELECT t.grader_id::text, max(u.full_name) AS name, count(*)::int AS n,
        avg(abs(t.ts - a.ai))::float8 AS mae, avg((abs(t.ts - a.ai) < 1)::int)::float8 AS within1, avg(t.ts - a.ai)::float8 AS bias
      FROM t JOIN a USING (k) JOIN users u ON u.id = t.grader_id
      GROUP BY t.grader_id ORDER BY count(*) DESC`;
    const n = rows.reduce((s, r) => s + r.n, 0);
    const wavg = (f: (r: (typeof rows)[number]) => number) => (n ? rows.reduce((s, r) => s + f(r) * r.n, 0) / n : null);
    const r2 = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);
    return {
      days,
      n,
      mae: r2(wavg((r) => r.mae)),
      within1: r2(wavg((r) => r.within1)),
      bias: r2(wavg((r) => r.bias)),
      teachers: rows.map((r) => ({ id: r.grader_id, name: r.name, n: r.n, mae: r2(r.mae), within1: r2(r.within1), bias: r2(r.bias) })),
    };
  })
);

headRouter.get(
  '/grading-reviews',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const { status } = parse(z.object({ status: z.enum(['PENDING', 'AGREED', 'ADJUSTED']).optional() }), req.query);
    // PENDING chỉ tính bản còn hiệu lực (bản đã bị chấm lại thay thế không treo trong hàng); chờ kiểm định trả đủ, đã kết luận LIST_CAP gần nhất
    const pending = () => prisma.grading.findMany({ where: { ...gradingScope(scope), reviewStatus: 'PENDING', isFinal: true }, include: gradingInclude, orderBy: { gradedAt: 'desc' } });
    const reviewed = (take: number) =>
      prisma.grading.findMany({ where: { ...gradingScope(scope), reviewStatus: status && status !== 'PENDING' ? status : { in: ['AGREED', 'ADJUSTED'] } }, include: gradingInclude, orderBy: { gradedAt: 'desc' }, take });
    const rows = status === 'PENDING' ? await pending() : status ? await reviewed(LIST_CAP) : await openPlusRecent(pending, reviewed, (r) => r.gradedAt);
    return withAi(rows);
  })
);
headRouter.get(
  '/grading-reviews/:id',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const g = await prisma.grading.findFirst({ where: { id: idParam(req), reviewStatus: { not: null }, ...gradingScope(scope) }, include: gradingInclude });
    if (!g) throw notFound('Bài kiểm định');
    return (await withAi([g]))[0];
  })
);

/** Điểm tổng theo trọng số tiêu chí, làm tròn 0,5 như điểm giáo viên chấm */
function reviewTotalOf(criteria: Criterion[], scores: Record<string, number>) {
  const missing = criteria.filter((c) => scores[c.key] === undefined).map((c) => c.key);
  if (missing.length) throw badRequest(`Thiếu điểm tiêu chí: ${missing.join(', ')}`);
  const wSum = criteria.reduce((a, c) => a + (c.weight ?? 1), 0) || 1;
  return Math.round((criteria.reduce((a, c) => a + scores[c.key] * (c.weight ?? 1), 0) / wSum) * 2) / 2;
}
/** Điểm điều chỉnh → điểm bài nộp (quy thang bài giao) / điểm câu Viết-Nói (+ tính lại điểm VSTEP) */
async function applyAdjustedScore(tx: Prisma.TransactionClient, g: { submissionId: string | null; answerId: string | null; rubric: { scaleMax: Prisma.Decimal | number | null } }, reviewTotal: number) {
  if (g.submissionId) {
    const sub = await tx.assignmentSubmission.findUniqueOrThrow({ where: { id: g.submissionId }, select: { assignment: { select: { maxScore: true } } } });
    // điểm tiêu chí thang 0–10 (khớp công thức giáo viên chấm: avg10 / 10 × maxScore)
    await tx.assignmentSubmission.update({ where: { id: g.submissionId }, data: { score: Math.round((reviewTotal / 10) * Number(sub.assignment.maxScore) * 10) / 10 } });
  }
  if (g.answerId) {
    const upd = await tx.attemptAnswer.update({ where: { id: g.answerId }, data: { score: reviewTotal } });
    await recomputeVstep(tx, upd.attemptId);
  }
}

/** Kết luận kiểm định (luồng #8): AGREED giữ điểm GV; ADJUSTED ghi điểm mới + cập nhật điểm bài nộp */
headRouter.post(
  '/grading-reviews/:id',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const body = parse(
      z.object({ decision: z.enum(['AGREED', 'ADJUSTED']), scores: z.record(z.number().min(0).max(10)).optional(), note: z.string().trim().max(2000).optional() }),
      req.body
    );
    const g = await prisma.grading.findFirst({ where: { id: idParam(req), reviewStatus: { not: null }, ...gradingScope(scope) }, include: gradingInclude });
    if (!g) throw notFound('Bài kiểm định');
    if (g.reviewStatus !== 'PENDING') throw conflict('Bài này đã có kết luận kiểm định', 'ALREADY_REVIEWED');
    // Giáo viên đã chấm lại sau khi bài được chọn kiểm định → bản này không còn là điểm chính thức
    if (!g.isFinal) throw conflict('Giáo viên đã chấm lại bài này — bản chấm cũ không còn hiệu lực', 'SUPERSEDED');
    if (g.graderId === me(req).id && me(req).role !== 'ADMIN') throw forbidden('Không tự kiểm định bài do chính bạn chấm');
    const criteria = g.rubric.criteria as Criterion[];
    let reviewTotal: number | null = null;
    if (body.decision === 'ADJUSTED') {
      if (!body.scores || !body.note) throw badRequest('Điều chỉnh điểm cần điểm từng tiêu chí và lý do', 'NOTE_REQUIRED');
      reviewTotal = reviewTotalOf(criteria, body.scores);
    }
    await prisma.$transaction(async (tx) => {
      // chỉ một kết luận: 2 trưởng bộ môn / 2 tab gửi cùng lúc → lượt sau thấy count = 0
      const claim = await tx.grading.updateMany({
        where: { id: g.id, reviewStatus: 'PENDING', isFinal: true },
        data: {
          reviewStatus: body.decision,
          reviewerId: me(req).id,
          reviewScores: body.decision === 'ADJUSTED' ? body.scores : undefined,
          reviewTotal,
          reviewNote: body.note ?? null,
          reviewedAt: new Date(),
        },
      });
      if (!claim.count) throw conflict('Bài này vừa được kiểm định hoặc chấm lại', 'ALREADY_REVIEWED');
      if (body.decision === 'ADJUSTED' && reviewTotal !== null) await applyAdjustedScore(tx, g, reviewTotal);
      await audit(req, body.decision === 'ADJUSTED' ? 'SCORE_ADJUST' : 'GRADING_REVIEW_AGREE', 'grading', g.id, {
        tx,
        severity: body.decision === 'ADJUSTED' ? 'WARN' : 'INFO',
        before: { total: Number(g.totalScore), criteria: g.criteriaScores },
        after: { total: reviewTotal, criteria: body.scores, note: body.note },
      });
      const student = g.submission?.studentId ?? g.answer?.attempt.userId;
      await notify([g.graderId], { type: 'REVIEW', title: body.decision === 'AGREED' ? 'Kiểm định: đồng ý điểm chấm' : 'Kiểm định: điểm đã được điều chỉnh', message: body.note ?? 'Trưởng bộ môn đồng ý với điểm bạn chấm.', link: '/teacher/grading', refType: 'GRADING', refId: g.id }, tx);
      if (body.decision === 'ADJUSTED') await notify([student], { type: 'REVIEW', title: 'Điểm bài làm đã được điều chỉnh', message: `Điểm mới: ${reviewTotal}/10.`, refType: 'GRADING', refId: g.id }, tx);
    });
    const fresh = await prisma.grading.findUniqueOrThrow({ where: { id: g.id }, include: gradingInclude });
    return (await withAi([fresh]))[0];
  })
);

// ======================= Dự giờ =======================
type ObsJson = { status?: 'PLANNED' | 'DONE'; rating?: number; strengths?: string; improvements?: string };
type SessionWithClass = Prisma.ClassSessionGetPayload<{ include: { class: { select: { id: true; name: true } } } }>;
function presentRate(attendance: Prisma.JsonValue | null | undefined): number | null {
  // vắng có phép không tính (khớp chuyên cần ở mọi màn khác)
  const marks = Object.values((attendance ?? {}) as Record<string, { mark?: string } | string>).map((v) => (typeof v === 'string' ? v : v?.mark)).filter((m) => m && m !== 'EXCUSED');
  return marks.length ? Math.round((marks.filter((m) => m === 'PRESENT' || m === 'LATE').length / marks.length) * 100) : null;
}
function toSessionRow(s: SessionWithClass) {
  return {
    attendanceRate: presentRate(s.attendance),
    note: s.note ?? undefined,
    id: s.id,
    classId: s.class.id,
    className: s.class.name,
    date: s.sessionDate.toISOString().slice(0, 10),
    start: hhmm(s.startTime),
    end: hhmm(s.endTime),
    room: s.room ?? undefined,
    topic: s.topic ?? '',
    status: s.status,
    observerId: s.observerId ?? undefined,
  };
}
function toObservation(s: { id: string; sessionDate: Date; startTime: Date; topic: string | null; observation: Prisma.JsonValue; class: { id: string; teacher: { fullName: string } } }) {
  const o = (s.observation ?? {}) as ObsJson;
  return {
    id: s.id,
    classId: s.class.id,
    teacher: s.class.teacher.fullName,
    date: s.sessionDate.toISOString().slice(0, 10),
    start: hhmm(s.startTime),
    topic: s.topic ?? '',
    status: o.status ?? 'PLANNED',
    rating: o.rating,
    strengths: o.strengths,
    improvements: o.improvements,
  };
}

headRouter.get(
  '/observations',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const rows = await prisma.classSession.findMany({
      where: { observerId: { not: null }, observation: { not: Prisma.DbNull }, class: classWhere(scope) },
      include: { class: { select: { id: true, teacher: { select: { fullName: true } } } } },
      orderBy: { sessionDate: 'desc' },
      take: LIST_CAP,
    });
    return rows.filter((r) => r.observation).map(toObservation);
  })
);

/** Lên lịch dự giờ một buổi học sắp tới */
headRouter.post(
  '/observations',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const body = parse(z.object({ sessionId: uuid, topic: z.string().max(200).optional() }), req.body);
    const s = await prisma.classSession.findFirst({ where: { id: body.sessionId, class: classWhere(scope) }, include: { class: { select: { id: true, name: true, teacherId: true, teacher: { select: { fullName: true } } } } } });
    if (!s) throw notFound('Buổi học');
    if (s.sessionDate < startOfToday()) throw badRequest('Chỉ lên lịch dự giờ cho buổi học sắp tới');
    const updated = await prisma.classSession.update({
      where: { id: s.id },
      data: { observerId: me(req).id, observation: { status: 'PLANNED' }, topic: body.topic ?? s.topic },
      include: { class: { select: { id: true, teacher: { select: { fullName: true } } } } },
    });
    await notify([s.teacherId ?? s.class.teacherId], { type: 'CLASS', title: 'Lịch dự giờ', message: `Trưởng bộ môn sẽ dự giờ lớp ${s.class.name} ngày ${s.sessionDate.toISOString().slice(0, 10)} lúc ${hhmm(s.startTime)}.`, link: '/teacher/schedule', refType: 'SESSION', refId: s.id });
    return toObservation(updated);
  })
);

/** Ghi kết quả dự giờ */
headRouter.patch(
  '/observations/:id',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const body = parse(z.object({ rating: z.number().int().min(1).max(5), strengths: z.string().max(2000).optional(), improvements: z.string().max(2000).optional() }), req.body);
    const s = await prisma.classSession.findFirst({ where: { id: idParam(req), observerId: { not: null }, class: classWhere(scope) }, include: { class: { select: { teacherId: true, name: true } } } });
    if (!s) throw notFound('Buổi dự giờ');
    if (s.sessionDate > startOfToday()) throw badRequest('Chỉ ghi kết quả dự giờ khi buổi học đã diễn ra');
    if (s.status === 'CANCELLED') throw badRequest('Buổi học đã bị huỷ, không thể ghi kết quả dự giờ');
    const updated = await prisma.classSession.update({
      where: { id: s.id },
      data: { observation: { status: 'DONE', ...body } },
      include: { class: { select: { id: true, teacher: { select: { fullName: true } } } } },
    });
    await notify([s.teacherId ?? s.class.teacherId], { type: 'REVIEW', title: 'Kết quả dự giờ', message: `Lớp ${s.class.name}: ${body.rating}/5. ${body.strengths ?? ''}`.trim(), link: '/teacher/dashboard', refType: 'SESSION', refId: s.id });
    return toObservation(updated);
  })
);
headRouter.delete(
  '/observations/:id',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const s = await prisma.classSession.findFirst({ where: { id: idParam(req), observerId: me(req).id, class: classWhere(scope) } });
    if (!s) throw notFound('Buổi dự giờ');
    if ((s.observation as { status?: string } | null)?.status === 'DONE') throw conflict('Buổi dự giờ đã có kết quả, không thể huỷ');
    await prisma.classSession.update({ where: { id: s.id }, data: { observerId: null, observation: Prisma.DbNull } });
    return { ok: true };
  })
);

// ======================= Khiếu nại & phúc khảo =======================
/** Khiếu nại thuộc phạm vi: câu hỏi cùng kỳ thi với bộ môn mình phụ trách, hoặc bài nộp của lớp trong bộ môn, hoặc chưa gắn câu/bài */
async function complaintWhere(req: Request): Promise<Prisma.TicketWhereInput> {
  const scope = await scopeOf(req);
  if (!scope) return { category: 'ACADEMIC' };
  const exams = [...new Set((await prisma.department.findMany({ where: { id: { in: scope } }, select: { examType: true } })).map((d) => d.examType))];
  return {
    category: 'ACADEMIC',
    OR: [
      { question: { examType: { in: exams } } },
      { submission: { assignment: { class: classWhere(scope) } } },
      { questionId: null, submissionId: null },
    ],
  };
}
headRouter.get(
  '/complaints',
  handler(async (req) => {
    const where = await complaintWhere(req);
    const rows = await openPlusRecent(
      () => prisma.ticket.findMany({ where: { AND: [where, { status: { in: ['OPEN', 'IN_REVIEW', 'PENDING'] } }] }, include: ticketInclude, orderBy: { createdAt: 'desc' } }),
      (take) => prisma.ticket.findMany({ where: { AND: [where, { status: { in: ['RESOLVED', 'REJECTED'] } }] }, include: ticketInclude, orderBy: { createdAt: 'desc' }, take }),
      (r) => r.createdAt
    );
    return rows.map(toComplaint);
  })
);
headRouter.patch(
  '/complaints/:id',
  handler(async (req) => {
    const body = parse(z.object({ status: z.enum(['NEW', 'IN_REVIEW', 'RESOLVED']) }), req.body);
    const t = await prisma.ticket.findFirst({ where: { id: idParam(req), ...(await complaintWhere(req)) } });
    if (!t) throw notFound('Khiếu nại');
    const status = body.status === 'NEW' ? 'OPEN' : body.status === 'IN_REVIEW' ? 'IN_REVIEW' : 'RESOLVED';
    // Đã kết luận (RESOLVED / REJECTED) là đóng — mở lại sẽ cho phép kết luận lần 2 (cộng điểm đóng góp 2 lần, đổi kết quả không dấu vết)
    if ((t.status === 'RESOLVED' || t.status === 'REJECTED') && status !== t.status) throw conflict('Khiếu nại đã được giải quyết — không mở lại được', 'TICKET_CLOSED');
    if (status === t.status) return toComplaint((await prisma.ticket.findUniqueOrThrow({ where: { id: t.id }, include: ticketInclude })));
    if (status === 'RESOLVED' && t.submissionId) throw badRequest('Phúc khảo cần kết luận kèm điểm — dùng "Trả lời & kết luận"', 'USE_REPLY');
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.ticket.update({
        where: { id: t.id },
        data: { status, assigneeId: t.assigneeId ?? me(req).id, resolvedAt: status === 'RESOLVED' ? new Date() : null },
        include: ticketInclude,
      });
      await audit(req, 'COMPLAINT_STATUS', 'ticket', t.id, { tx, before: { status: t.status }, after: { status } });
      return u;
    });
    return toComplaint(updated);
  })
);
headRouter.post(
  '/complaints/:id/reply',
  handler(async (req) => {
    const body = parse(
      z.object({
        text: z.string().trim().min(1).max(5000),
        resolve: z.boolean().optional(),
        accepted: z.boolean().optional(),
        /** phúc khảo được chấp nhận: điểm từng tiêu chí do trưởng bộ môn chấm lại */
        scores: z.record(z.number().min(0).max(10)).optional(),
      }),
      req.body
    );
    const t = await prisma.ticket.findFirst({ where: { id: idParam(req), ...(await complaintWhere(req)) } });
    if (!t) throw notFound('Khiếu nại');
    if (body.resolve && (t.status === 'RESOLVED' || t.status === 'REJECTED')) throw conflict('Khiếu nại đã được giải quyết trước đó');
    // Phúc khảo chấp nhận → phải có điểm mới (nếu không, "chấp nhận" mà điểm học viên không đổi)
    const appealAccept = !!(body.resolve && body.accepted !== false && t.submissionId);
    const appealGrading = appealAccept
      ? await prisma.grading.findFirst({ where: { submissionId: t.submissionId!, graderType: 'TEACHER', isFinal: true }, orderBy: { gradedAt: 'desc' }, include: { rubric: true } })
      : null;
    let appealTotal: number | null = null;
    if (appealAccept) {
      if (!appealGrading) throw badRequest('Bài chưa có điểm chính thức của giáo viên — chưa thể chấp nhận phúc khảo', 'NOT_GRADED');
      if (appealGrading.graderId === me(req).id && me(req).role !== 'ADMIN') throw forbidden('Không tự phúc khảo bài do chính bạn chấm');
      const adjustedAfter = appealGrading.reviewStatus === 'ADJUSTED' && appealGrading.reviewedAt && appealGrading.reviewedAt > t.createdAt;
      if (body.scores) appealTotal = reviewTotalOf(appealGrading.rubric.criteria as Criterion[], body.scores);
      else if (!adjustedAfter) throw badRequest('Chấp nhận phúc khảo cần nhập điểm chấm lại từng tiêu chí', 'SCORES_REQUIRED');
    }
    const updated = await prisma.$transaction(async (tx) => {
      // Kết luận đúng 1 lần (khoá theo trạng thái trong transaction) → điểm đóng góp không cộng 2 lần khi bấm đúp / 2 người cùng xử lý
      if (body.resolve) {
        const claim = await tx.ticket.updateMany({ where: { id: t.id, status: { notIn: ['RESOLVED', 'REJECTED'] } }, data: { updatedAt: new Date() } });
        if (!claim.count) throw conflict('Khiếu nại đã được giải quyết trước đó');
      }
      if (appealGrading && appealTotal !== null) {
        const claim = await tx.grading.updateMany({
          where: { id: appealGrading.id, isFinal: true },
          data: { reviewStatus: 'ADJUSTED', reviewerId: me(req).id, reviewScores: body.scores, reviewTotal: appealTotal, reviewNote: `Phúc khảo: ${body.text.slice(0, 1900)}`, reviewedAt: new Date() },
        });
        if (!claim.count) throw conflict('Giáo viên vừa chấm lại bài này — tải lại để xem điểm mới', 'SUPERSEDED');
        await applyAdjustedScore(tx, appealGrading, appealTotal);
        await audit(req, 'SCORE_ADJUST', 'grading', appealGrading.id, {
          tx,
          severity: 'WARN',
          before: { total: Number(appealGrading.reviewTotal ?? appealGrading.totalScore), criteria: appealGrading.reviewScores ?? appealGrading.criteriaScores },
          after: { total: appealTotal, criteria: body.scores, ticketId: t.id },
        });
      }
      await tx.ticketMessage.create({ data: { ticketId: t.id, senderType: 'STAFF', senderId: me(req).id, text: body.text } });
      const u = await tx.ticket.update({
        where: { id: t.id },
        data: {
          assigneeId: t.assigneeId ?? me(req).id,
          // khiếu nại đã kết luận: trả lời thêm giữ nguyên trạng thái (không mở lại → không kết luận / cộng điểm đóng góp lần 2)
          status: body.resolve ? (body.accepted === false ? 'REJECTED' : 'RESOLVED') : t.status === 'RESOLVED' || t.status === 'REJECTED' ? t.status : 'IN_REVIEW',
          resolution: body.resolve ? body.text : undefined,
          resolvedAt: body.resolve ? new Date() : undefined,
        },
        include: ticketInclude,
      });
      const accepted = body.resolve && body.accepted !== false;
      await notify(
        [t.userId],
        {
          type: 'SYSTEM',
          title: body.resolve ? (accepted ? 'Khiếu nại được chấp nhận' : 'Khiếu nại không được chấp nhận') : 'Phản hồi khiếu nại',
          message:
            (accepted && t.questionId ? `Cảm ơn bạn đã báo lỗi, bạn được cộng ${CONTRIBUTION_XP} điểm ghi nhận đóng góp. ` : '') +
            (appealTotal !== null && appealGrading ? `Điểm mới: ${appealTotal}/10. ` : '') +
            body.text.slice(0, 300),
          refType: 'TICKET',
          refId: t.id,
        },
        tx
      );
      // Báo lỗi câu hỏi được chấp nhận → cộng điểm ghi nhận đóng góp (không tính là ngày học, không đổi streak)
      if (accepted && t.questionId && t.userId) {
        const today = new Date(new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10));
        await tx.dailyActivity.upsert({
          where: { userId_activityDate: { userId: t.userId, activityDate: today } },
          create: { userId: t.userId, activityDate: today, xp: CONTRIBUTION_XP },
          update: { xp: { increment: CONTRIBUTION_XP } },
        });
        await tx.user.update({ where: { id: t.userId }, data: { xpTotal: { increment: CONTRIBUTION_XP } } });
      }
      if (body.resolve && t.submissionId) {
        const sub = await tx.assignmentSubmission.findUnique({ where: { id: t.submissionId }, select: { assignment: { select: { title: true, class: { select: { teacherId: true } } } } } });
        if (sub) await notify([sub.assignment.class.teacherId], { type: 'REVIEW', title: accepted ? 'Phúc khảo được chấp nhận' : 'Phúc khảo không được chấp nhận', message: `"${sub.assignment.title}": ${body.text.slice(0, 240)}`, link: '/teacher/grading', refType: 'TICKET', refId: t.id }, tx);
      }
      if (body.resolve) await audit(req, 'COMPLAINT_RESOLVE', 'ticket', t.id, { tx, after: { accepted: body.accepted !== false } });
      return u;
    });
    return toComplaint(updated);
  })
);

/** Điểm ghi nhận khi báo lỗi câu hỏi được chấp nhận */
const CONTRIBUTION_XP = 20;

// ======================= Báo cáo =======================
headRouter.get(
  '/reports',
  handler(async (req) => {
    const scope = await scopeOf(req);
    const { months, departmentId } = parse(z.object({ months: z.coerce.number().int().min(1).max(12).default(6), departmentId: uuid.optional() }), req.query);
    const where = { ...classWhere(scope), isArchived: false, ...(departmentId ? { departmentId } : {}) };
    const classes = await prisma.class.findMany({ where, include: classInclude, orderBy: { name: 'asc' } });
    const stats = await classStats(classes);

    // Xu hướng: điểm TB lượt thi 30 ngày gần nhất so với 30 ngày trước đó
    const now = Date.now();
    const recent = new Date(now - 30 * 86400_000);
    const prev = new Date(now - 60 * 86400_000);
    const allStudents = [...new Set([...stats.values()].flatMap((s) => s.studentIds))];
    const attempts = allStudents.length
      ? await prisma.examAttempt.findMany({
          where: { userId: { in: allStudents }, status: 'COMPLETED', mode: 'FULL', scoreTotal: { not: null }, submittedAt: { gte: prev } },
          select: { userId: true, scoreTotal: true, submittedAt: true, test: { select: { examType: true } } },
        })
      : [];

    const reports = classes.map((c) => {
      const s = stats.get(c.id)!;
      const mine = attempts.filter((a) => a.test?.examType === c.examType && s.studentIds.includes(a.userId));
      const r = mine.filter((a) => a.submittedAt! >= recent).map((a) => Number(a.scoreTotal));
      const p = mine.filter((a) => a.submittedAt! < recent).map((a) => Number(a.scoreTotal));
      // Cần điểm ở cả 2 kỳ (30 ngày gần nhất và 30 ngày trước đó) mới có xu hướng; thiếu thì null
      const trend = r.length && p.length && avg(p) ? Math.round(((avg(r) - avg(p)) / avg(p)) * 1000) / 10 : null;
      return {
        classId: c.id,
        className: c.name,
        teacher: c.teacher.fullName,
        examType: c.examType,
        students: s.studentsCount,
        avgScore: s.avgScore,
        attendance: s.attendanceRate,
        completion: s.completionRate,
        // Chưa có điểm thi lẫn điểm danh thì chưa xếp loại
        hasAttendance: s.attendanceMarks > 0,
        hasScore: s.hasScore,
        grade: s.hasScore ? gradeOf(c.examType, s.avgScore, s.attendanceRate) : null, // chưa có điểm thi thử → chưa xếp loại (không xếp chỉ theo chuyên cần)
        trend,
      };
    });

    // Chuyên cần & hoàn thành bài tập theo tháng
    const ms = lastMonths(months);
    const ids = classes.map((c) => c.id);
    const [sessions, subs] = await Promise.all([
      prisma.classSession.findMany({ where: { classId: { in: ids }, status: 'DONE', sessionDate: { gte: ms[0].start } }, select: { sessionDate: true, attendance: true } }),
      prisma.assignmentSubmission.findMany({ where: { assignment: { classId: { in: ids }, deletedAt: null, dueAt: { gte: ms[0].start, lt: ms[ms.length - 1].end } } }, select: { status: true, assignment: { select: { dueAt: true } } } }),
    ]);
    const monthly = {
      labels: ms.map((m) => m.label),
      attendance: ms.map((m) => {
        let ok = 0;
        let all = 0;
        for (const s of sessions.filter((x) => x.sessionDate >= m.start && x.sessionDate < m.end))
          for (const v of Object.values((s.attendance ?? {}) as Record<string, { mark?: string }>)) {
            if (!v?.mark || v.mark === 'EXCUSED') continue; // vắng có phép không tính chuyên cần
            all++;
            if (v.mark === 'PRESENT' || v.mark === 'LATE') ok++;
          }
        return all ? Math.round((ok / all) * 100) : 0;
      }),
      completion: ms.map((m) => {
        const inMonth = subs.filter((x) => x.assignment.dueAt && x.assignment.dueAt >= m.start && x.assignment.dueAt < m.end);
        return inMonth.length ? Math.round((inMonth.filter((x) => ['SUBMITTED', 'LATE', 'GRADED'].includes(x.status)).length / inMonth.length) * 100) : 0;
      }),
    };
    const gradeDist = (['A', 'B', 'C', 'D'] as const).map((g) => ({ grade: g, count: reports.filter((r) => r.grade === g).length }));
    // Tổng hợp: học viên KHÁC NHAU, chuyên cần gộp theo lượt điểm danh (không lấy TB các %)
    const all = [...stats.values()];
    const marks = all.reduce((a, s) => a + s.attendanceMarks, 0);
    const summary = {
      students: new Set(all.flatMap((s) => s.studentIds)).size,
      attendanceRate: marks ? Math.round(all.reduce((a, s) => a + (s.attendanceRate / 100) * s.attendanceMarks, 0) / marks * 100) : null,
    };
    return { classes: reports, monthly, gradeDist, summary };
  })
);

// ======================= tiện ích =======================
function avg(xs: number[]) {
  return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0;
}
function startOfToday() {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}
function startOfWeek() {
  const t = startOfToday();
  const dow = (t.getUTCDay() + 6) % 7; // 0 = thứ Hai
  return addDays(t, -dow);
}
function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * 86400_000);
}
