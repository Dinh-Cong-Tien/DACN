/** Lớp của tôi, bảng tin, tài liệu lớp, bài tập được giao (phía học viên). */
import { Router } from 'express';
import { pid } from './learner.shared';
import { z } from 'zod';
import { onlyStudent } from '../../core/auth';
import type { Assignment, AssignmentSubmission, Class, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, conflict, forbidden, handler, me, notFound, parse } from '../../core/http';
import { iso, vnYmd } from '../../core/dto';
import { classGradient, classMetrics, syncRiskCache } from '../../core/metrics';
import { assertActiveMember, assertWorkable, dueOf, openedWhere, visibleAssignmentWhere } from './assignment-rules';
import { classCourseSelect, courseOfClass, memberCode, trackOfClass } from '../catalog/class-track';
import { activeCount, createJoinRequest, myJoinRequests, openClassesFor } from '../catalog/class-join';
import type { JoinClassResult } from '@toeic-vstep/shared';
import { limits, rateLimit } from '../../middleware/rate-limit';

export const classesRouter = Router();


async function myMembership(classId: string, userId: string) {
  const m = await prisma.classMember.findUnique({ where: { classId_studentId: { classId, studentId: userId } }, include: { student: { select: { fullName: true } } } });
  if (!m || m.status !== 'ACTIVE') throw forbidden('Bạn không ở trong lớp này');
  return m;
}

/** ClassRoom — số liệu theo định nghĩa chung core/metrics.ts (khớp với giáo viên, trưởng bộ môn, admin) */
async function toClassRoom(c: Class & { teacher: { fullName: string }; course?: Parameters<typeof courseOfClass>[0]['course'] }, me?: { memberNo: number; fullName: string }) {
  const m = (await classMetrics([c])).get(c.id)!;
  return {
    id: c.id,
    name: c.name,
    code: c.code,
    // STT + mã học viên của tôi trong lớp (T203A1-07)
    myNo: me?.memberNo,
    myCode: me ? memberCode(c.code, me.memberNo, me.fullName) : undefined,
    examType: c.examType,
    track: trackOfClass(c),
    course: courseOfClass(c),
    teacherName: c.teacher.fullName,
    studentsCount: m.studentsCount,
    assignmentsCount: m.assignmentsCount,
    avgScore: m.avgScore,
    completionRate: m.completionRate,
    attendanceRate: m.attendanceRate,
    createdAt: vnYmd(c.createdAt)!,
    schedule: c.scheduleText ?? '',
    room: c.room ?? undefined,
    gradient: classGradient(c.id),
    coverUrl: c.coverUrl ?? undefined,
    level: c.level ?? undefined,
    description: c.description ?? undefined,
  };
}

/** AssignmentTarget: teacher module lưu nguyên AssignmentTarget trong target_config (có `kind`) */
function targetOf(a: Assignment) {
  const cfg = (a.targetConfig ?? {}) as Record<string, unknown>;
  if (cfg.kind) return cfg;
  switch (a.type) {
    case 'MOCK_TEST':
    case 'PRACTICE':
      return { kind: 'EXAM', testId: a.targetId, setup: { mode: a.type === 'MOCK_TEST' ? 'FULL' : 'PRACTICE', parts: (cfg.parts as string[]) ?? [], minutes: (cfg.minutes as number) ?? null } };
    case 'LESSON':
      return { kind: 'LESSON', courseId: a.targetId, lessonIds: (cfg.lessonIds as string[]) ?? [] };
    case 'GRAMMAR':
      return { kind: 'GRAMMAR', slug: (cfg.slug as string) ?? a.targetId };
    case 'VOCAB':
      return { kind: 'VOCAB', topicId: a.targetId };
    case 'ESSAY':
      return { kind: 'WRITING', taskId: a.targetId };
    default:
      return { kind: 'SPEAKING', partId: a.targetId };
  }
}

type AsgRow = Assignment & { class: { name: string } };
async function toAssignment(a: AsgRow) {
  const [total, submitted, avg] = await Promise.all([
    prisma.assignmentSubmission.count({ where: { assignmentId: a.id } }),
    prisma.assignmentSubmission.count({ where: { assignmentId: a.id, status: { in: ['SUBMITTED', 'LATE', 'GRADED'] } } }),
    prisma.assignmentSubmission.aggregate({ where: { assignmentId: a.id, status: 'GRADED' }, _avg: { score: true } }),
  ]);
  return {
    id: a.id,
    classId: a.classId,
    className: a.class.name,
    title: a.title,
    type: a.type,
    dueDate: iso(a.dueAt) ?? '',
    submitted,
    total,
    status: a.status as 'OPEN' | 'CLOSED' | 'DRAFT',
    avgScore: avg._avg.score ? Math.round(Number(avg._avg.score) * 10) / 10 : undefined,
    createdAt: vnYmd(a.createdAt)!,
    target: targetOf(a),
    note: a.note ?? undefined,
    maxScore: Number(a.maxScore),
  };
}

/** MyAssignmentState */
function myState(s: AssignmentSubmission | undefined, a: Assignment, appeal?: AppealState) {
  if (!s) return { status: 'TODO' as const };
  const due = dueOf(a, s);
  const overdue = !!due && due < new Date();
  const status = s.status === 'GRADED' ? 'GRADED' : s.status === 'SUBMITTED' || s.status === 'LATE' ? 'SUBMITTED' : s.status === 'MISSED' || (s.status === 'TODO' && overdue && !a.allowLate) ? 'MISSED' : 'TODO';
  return { status, extendedDueAt: iso(s.extendedDueAt) ?? undefined, submittedAt: iso(s.submittedAt), score: s.score === null ? undefined : Number(s.score), feedback: s.feedback ?? undefined, appeal, late: s.isLate || s.status === 'LATE' || undefined } as const;
}

// ---------------- Phúc khảo bài Viết / Nói đã chấm (ticket ACADEMIC gắn submission, trưởng bộ môn xử lý) ----------------
type AppealState = { status: 'OPEN' | 'RESOLVED' | 'REJECTED'; resolution?: string };
const OPEN_TICKET = ['OPEN', 'IN_REVIEW', 'PENDING'] as const;

/** Phúc khảo mới nhất của từng bài nộp */
async function appealsOf(submissionIds: string[]) {
  if (!submissionIds.length) return new Map<string, AppealState>();
  const rows = await prisma.ticket.findMany({ where: { submissionId: { in: submissionIds }, category: 'ACADEMIC' }, orderBy: { createdAt: 'asc' }, select: { submissionId: true, status: true, resolution: true } });
  return new Map(
    rows.map((t) => [
      t.submissionId!,
      { status: (OPEN_TICKET as readonly string[]).includes(t.status) ? 'OPEN' : t.status === 'REJECTED' ? 'REJECTED' : 'RESOLVED', resolution: t.resolution ?? undefined } as AppealState,
    ])
  );
}

classesRouter.get(
  '/classes',
  handler(async (req) => {
    const rows = await prisma.classMember.findMany({
      where: { studentId: me(req).id, status: 'ACTIVE', class: { deletedAt: null } },
      include: { student: { select: { fullName: true } }, class: { include: { teacher: { select: { fullName: true } }, course: classCourseSelect } } },
      orderBy: { joinedAt: 'desc' },
    });
    return Promise.all(rows.map((r) => toClassRoom(r.class, { memberNo: r.memberNo, fullName: r.student.fullName })));
  })
);

classesRouter.post(
  '/classes/join',
  onlyStudent,
  // chống dò mã mời: tối đa vài lần nhập / 10 phút / tài khoản
  rateLimit('join-class', limits.joinClass, { key: (req) => me(req).id, message: 'Bạn nhập mã lớp quá nhiều lần. Hỏi lại giáo viên mã mời rồi thử lại sau ít phút.' }),
  handler(async (req): Promise<JoinClassResult> => {
    const userId = me(req).id;
    const { code, note } = parse(z.object({ code: z.string().trim().min(3).max(16), note: z.string().trim().max(500).optional() }), req.body);
    // chỉ nhận MÃ MỜI (ngẫu nhiên) — mã lớp T203A1… đoán được nên không dùng để vào lớp
    const c = await prisma.class.findFirst({ where: { joinCode: code.toUpperCase(), deletedAt: null } });
    if (!c || c.isArchived) throw notFound('Lớp với mã này');
    await assertCanRequest(c, userId);
    // mã mời chỉ gửi YÊU CẦU — giáo viên duyệt mới vào lớp (mã bị chia sẻ cho người ngoài cũng không tự vào được)
    const { request } = await createJoinRequest(c, userId, 'CODE', note);
    return { status: 'PENDING', request };
  })
);

/** Đã là thành viên / lớp đủ sĩ số → chặn trước khi tạo yêu cầu */
async function assertCanRequest(c: Class, userId: string) {
  const existing = await prisma.classMember.findUnique({ where: { classId_studentId: { classId: c.id, studentId: userId } } });
  if (existing?.status === 'ACTIVE') throw conflict('Bạn đã ở trong lớp này', 'ALREADY_MEMBER');
  if (c.maxStudents && (await activeCount(c.id)) >= c.maxStudents) throw badRequest('Lớp đã đủ sĩ số', 'CLASS_FULL');
}

/** Lớp đang mở của các khoá tôi đã đăng ký (chưa có lớp) — xin vào không cần mã */
classesRouter.get('/classes/open', onlyStudent, handler((req) => openClassesFor(me(req).id)));
/** Yêu cầu vào lớp của tôi: đang chờ + kết quả 30 ngày gần đây */
classesRouter.get('/classes/requests', onlyStudent, handler((req) => myJoinRequests(me(req).id)));

classesRouter.post(
  '/classes/:id/request',
  onlyStudent,
  rateLimit('join-class', limits.joinClass, { key: (req) => me(req).id, message: 'Bạn gửi yêu cầu quá nhiều lần. Thử lại sau ít phút.' }),
  handler(async (req): Promise<JoinClassResult> => {
    const userId = me(req).id;
    const { note } = parse(z.object({ note: z.string().trim().max(500).optional() }), req.body ?? {});
    const c = await prisma.class.findFirst({ where: { id: pid(req), deletedAt: null, isArchived: false } });
    if (!c) throw notFound('Lớp học');
    // xin vào không cần mã: chỉ lớp thuộc khoá học viên đã đăng ký (lớp khác phải có mã mời của giáo viên)
    const enrolled = c.courseId ? await prisma.courseEnrollment.findFirst({ where: { courseId: c.courseId, userId }, select: { id: true } }) : null;
    if (!enrolled) throw forbidden('Lớp này chỉ dành cho học viên đã đăng ký khoá — hãy xin mã mời từ giáo viên');
    await assertCanRequest(c, userId);
    const { request } = await createJoinRequest(c, userId, 'BROWSE', note);
    return { status: 'PENDING', request };
  })
);

classesRouter.delete(
  '/classes/requests/:id',
  onlyStudent,
  handler(async (req) => {
    const r = await prisma.classJoinRequest.updateMany({ where: { id: pid(req), studentId: me(req).id, status: 'PENDING' }, data: { status: 'CANCELLED', decidedAt: new Date() } });
    if (!r.count) throw notFound('Yêu cầu đang chờ');
    return { ok: true };
  })
);

classesRouter.post(
  '/classes/:id/leave',
  handler(async (req) => {
    const m = await myMembership(pid(req), me(req).id);
    // rời lớp: bỏ các bài CHƯA làm (bài đã nộp / đã chấm giữ trong lịch sử) — như khi giáo viên xoá học viên khỏi lớp
    await prisma.$transaction([
      prisma.classMember.update({ where: { id: m.id }, data: { status: 'LEFT' } }),
      prisma.assignmentSubmission.deleteMany({ where: { studentId: m.studentId, status: 'TODO', assignment: { classId: m.classId } } }),
    ]);
    await syncRiskCache([m.classId]).catch(() => undefined);
    return { ok: true };
  })
);

classesRouter.get(
  '/classes/:id',
  handler(async (req) => {
    const userId = me(req).id;
    const mine = await myMembership(pid(req), userId);
    const c = await prisma.class.findUniqueOrThrow({ where: { id: pid(req) }, include: { teacher: { select: { fullName: true, avatarUrl: true, email: true } } } });
    const [announcements, materials, assignments, sessions] = await Promise.all([
      prisma.classAnnouncement.findMany({ where: { classId: c.id, deletedAt: null }, orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }] }),
      prisma.material.findMany({ where: { classId: c.id, deletedAt: null }, orderBy: { createdAt: 'desc' } }),
      // bài hẹn giờ mở: ẩn tới giờ mở
      prisma.assignment.findMany({ where: { classId: c.id, deletedAt: null, status: { not: 'DRAFT' }, ...openedWhere() }, include: { class: { select: { name: true } } }, orderBy: { dueAt: 'asc' } }),
      prisma.classSession.findMany({ where: { classId: c.id, status: { not: 'CANCELLED' }, sessionDate: { gte: new Date(Date.now() - 86400_000) } }, orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }], take: 10 }),
    ]);
    const [subs, done] = await Promise.all([
      prisma.assignmentSubmission.findMany({ where: { studentId: userId, assignmentId: { in: assignments.map((a) => a.id) } } }),
      prisma.classSession.findMany({ where: { classId: c.id, status: 'DONE' }, orderBy: [{ sessionDate: 'desc' }, { startTime: 'desc' }], select: { id: true, sessionDate: true, startTime: true, topic: true, attendance: true } }),
    ]);
    const smap = new Map(subs.map((s) => [s.assignmentId, s]));
    const appeals = await appealsOf(subs.map((s) => s.id));
    // Điểm danh của tôi: chỉ những buổi giáo viên đã điểm danh có tên mình
    const attendance = done
      .map((s) => {
        const v = (s.attendance as Record<string, { mark?: string; note?: string } | string> | null)?.[userId];
        const mark = typeof v === 'string' ? v : v?.mark;
        return mark ? { sessionId: s.id, date: s.sessionDate.toISOString().slice(0, 10), start: s.startTime.toISOString().slice(11, 16), topic: s.topic ?? '', mark, note: typeof v === 'object' ? v?.note : undefined } : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x);
    return {
      class: { ...(await toClassRoom(c, { memberNo: mine.memberNo, fullName: mine.student.fullName })), teacherAvatarUrl: c.teacher.avatarUrl ?? undefined, teacherEmail: c.teacher.email },
      announcements: announcements.map((a) => ({ id: a.id, classId: a.classId, title: a.title, body: a.body, createdAt: a.createdAt.toISOString(), pinned: a.isPinned, readCount: a.readCount })),
      materials: materials.map(toMaterial),
      assignments: await Promise.all(assignments.map(toAssignment)),
      myAssignments: Object.fromEntries(assignments.map((a) => [a.id, myState(smap.get(a.id), a, appeals.get(smap.get(a.id)?.id ?? ''))])),
      attendance,
      upcomingSessions: sessions.map((s) => ({
        id: s.id,
        classId: s.classId,
        date: s.sessionDate.toISOString().slice(0, 10),
        start: s.startTime.toISOString().slice(11, 16),
        end: s.endTime.toISOString().slice(11, 16),
        room: s.room ?? c.room ?? '',
        topic: s.topic ?? '',
        status: s.status as 'DONE' | 'UPCOMING' | 'CANCELLED',
      })),
    };
  })
);

const fmtSize = (b: bigint | null) => {
  if (b === null) return '';
  const n = Number(b);
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
};
const toMaterial = (m: Prisma.MaterialGetPayload<object>) => ({
  id: m.id,
  classId: m.classId ?? '',
  title: m.title,
  type: (m.type === 'LINK' ? 'DOC' : m.type) as 'VIDEO' | 'PDF' | 'DOC' | 'AUDIO',
  size: fmtSize(m.sizeBytes),
  uploadedAt: vnYmd(m.createdAt)!,
  downloads: m.downloadsCount,
  fileUrl: m.fileUrl ?? undefined,
  description: m.description ?? undefined,
});

/** Tất cả bài được giao cho tôi (trang "Bài tập của tôi") */
classesRouter.get(
  '/assignments',
  handler(async (req) => {
    const userId = me(req).id;
    const subs = await prisma.assignmentSubmission.findMany({
      where: { studentId: userId, assignment: visibleAssignmentWhere(userId) },
      include: { assignment: { include: { class: { select: { name: true } } } } },
      orderBy: { assignment: { dueAt: 'asc' } },
    });
    const appeals = await appealsOf(subs.filter((s) => s.status === 'GRADED').map((s) => s.id));
    return {
      assignments: await Promise.all(subs.map((s) => toAssignment(s.assignment))),
      states: Object.fromEntries(subs.map((s) => [s.assignmentId, myState(s, s.assignment, appeals.get(s.id))])),
    };
  })
);

/** Nộp bài tự luận (ESSAY / SPEAKING) hoặc đánh dấu đã hoàn thành (LESSON / GRAMMAR / VOCAB) */
classesRouter.post(
  '/assignments/:id/submit',
  handler(async (req) => {
    const userId = me(req).id;
    const body = parse(z.object({ content: z.string().max(20000).optional(), audioUrl: z.string().max(2000).optional() }), req.body);
    const sub = await prisma.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId: pid(req), studentId: userId } }, include: { assignment: { include: { class: true } } } });
    if (!sub || sub.assignment.deletedAt) throw notFound('Bài tập');
    const a = sub.assignment;
    if (sub.status === 'GRADED') throw conflict('Bài đã được chấm', 'ALREADY_GRADED');
    await assertActiveMember(prisma, a.classId, userId);
    const now = new Date();
    const { late } = assertWorkable(a, now, sub);
    if ((a.type === 'ESSAY' || a.type === 'SPEAKING') && !body.content && !body.audioUrl) throw badRequest('Bài nộp trống');
    if (a.type === 'MOCK_TEST' || a.type === 'PRACTICE') throw badRequest('Bài trắc nghiệm được nộp qua phòng thi', 'USE_EXAM');
    if (a.type === 'DICTATION') throw badRequest('Bài chép chính tả được nộp ở trang Chép chính tả', 'USE_DICTATION');
    if (a.type === 'LESSON') throw badRequest('Bài giảng tự chấm khi bạn học xong các bài được giao — không cần nộp tay', 'AUTO_GRADED');
    const kind = (a.targetConfig as { kind?: string } | null)?.kind;
    if (kind === 'TRANSLATION' || kind === 'FLASHCARD') throw badRequest('Bài này tự chấm khi bạn luyện đạt 80% — không cần nộp tay', 'AUTO_GRADED');
    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.assignmentSubmission.update({
        where: { id: sub.id },
        // dấu trễ theo lần nộp ĐẦU (nộp lại bản sửa sau hạn không biến bài đúng hạn thành trễ và ngược lại)
        data: { content: body.content, audioUrl: body.audioUrl, submittedAt: now, isLate: sub.submittedAt ? sub.isLate : late, status: (sub.submittedAt ? sub.isLate : late) ? 'LATE' : 'SUBMITTED' },
      });
      await tx.notification.create({
        data: { userId: a.class.teacherId, type: 'ASSIGNMENT', title: `Bài nộp mới: ${a.title}`, message: `${(await tx.user.findUniqueOrThrow({ where: { id: userId } })).fullName} vừa nộp bài${late ? ' (trễ hạn)' : ''}.`, link: '/teacher/grading', refType: 'ASSIGNMENT', refId: a.id },
      });
      return s;
    });
    return myState(updated, a);
  })
);

/**
 * Phúc khảo bài Viết / Nói đã có điểm: tạo khiếu nại học thuật gắn bài nộp (trưởng bộ môn xử lý ở "Khiếu nại & phúc khảo"),
 * đưa lượt chấm vào hàng kiểm định điểm để trưởng bộ môn giữ hoặc điều chỉnh, báo trưởng bộ môn và giáo viên chấm.
 */
classesRouter.post(
  '/assignments/:id/appeal',
  onlyStudent,
  handler(async (req) => {
    const userId = me(req).id;
    const { reason } = parse(z.object({ reason: z.string().trim().min(10, 'Nêu rõ lý do phúc khảo (ít nhất 10 ký tự)').max(2000) }), req.body);
    const sub = await prisma.assignmentSubmission.findUnique({
      where: { assignmentId_studentId: { assignmentId: pid(req), studentId: userId } },
      include: { assignment: { include: { class: { select: { id: true, name: true, teacherId: true, department: { select: { headId: true } } } } } } },
    });
    if (!sub || sub.assignment.deletedAt) throw notFound('Bài tập');
    const a = sub.assignment;
    if (a.type !== 'ESSAY' && a.type !== 'SPEAKING') throw badRequest('Chỉ phúc khảo bài Viết, Nói do giáo viên chấm', 'NOT_APPEALABLE');
    if (sub.status !== 'GRADED') throw badRequest('Bài chưa có điểm', 'NOT_GRADED');
    const open = await prisma.ticket.findFirst({ where: { submissionId: sub.id, status: { in: [...OPEN_TICKET] } }, select: { id: true } });
    if (open) throw conflict('Bài này đang được phúc khảo', 'APPEAL_OPEN');
    const student = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { fullName: true } });
    const ticket = await prisma.$transaction(async (tx) => {
      const t = await tx.ticket.create({
        data: {
          userId,
          channel: 'IN_APP',
          category: 'ACADEMIC',
          submissionId: sub.id,
          subject: `Phúc khảo · ${a.title}`.slice(0, 200),
          ticketMessageTickets: { create: { senderType: 'USER', senderId: userId, text: reason } },
        },
      });
      // Lượt chấm cuối của giáo viên vào hàng kiểm định (nếu chưa có kết luận đang chờ)
      const g = await tx.grading.findFirst({ where: { submissionId: sub.id, graderType: 'TEACHER', isFinal: true }, orderBy: { gradedAt: 'desc' } });
      // chỉ đưa vào hàng kiểm định khi CHƯA có kết luận — bản đã kiểm định không mở lại (trưởng bộ môn xử lý trong màn khiếu nại)
      if (g && g.reviewStatus === null) await tx.grading.update({ where: { id: g.id }, data: { reviewStatus: 'PENDING', reviewerId: null, reviewedAt: null } });
      const msg = `${student.fullName} xin phúc khảo "${a.title}" (lớp ${a.class.name}, điểm ${Number(sub.score)}/${Number(a.maxScore)}).`;
      const heads = a.class.department?.headId ? [a.class.department.headId] : [];
      if (heads.length) await tx.notification.createMany({ data: heads.map((h) => ({ userId: h, type: 'REVIEW' as const, title: 'Yêu cầu phúc khảo', message: msg, link: '/head/complaints', refType: 'TICKET', refId: t.id })) });
      await tx.notification.create({ data: { userId: a.class.teacherId, type: 'REVIEW', title: 'Yêu cầu phúc khảo', message: `${msg} Trưởng bộ môn sẽ xem lại điểm.`, link: '/teacher/grading', refType: 'TICKET', refId: t.id } });
      return t;
    });
    return { ticketId: ticket.id, appeal: { status: 'OPEN' } as AppealState };
  })
);
