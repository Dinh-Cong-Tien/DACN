/**
 * Vào lớp có duyệt (dùng chung học viên ↔ giáo viên).
 * - Mã mời / "Xin vào lớp" chỉ tạo class_join_requests (PENDING) — mã bị chia sẻ cho người ngoài cũng không tự vào được.
 * - Giáo viên duyệt → admitToClass (ghi danh khoá, tạo bài TODO cho bài đang mở) → học viên được báo.
 * - Mở lớp mới → báo học viên đã đăng ký khoá mà chưa có lớp của khoá đó (họ bấm "Xin vào lớp", không cần mã).
 */
import type { Class, Prisma } from '@prisma/client';
import type { ClassCandidateDto, ClassJoinRequestDto, JoinRequestStatus, JoinVia, OpenClassDto, TeacherJoinRequestDto } from '@toeic-vstep/shared';
import { prisma } from '../../lib/prisma';
import { iso, ymd } from '../../core/dto';
import { vipExamsMany } from '../../core/entitlements';
import { enrollClassCourse } from './class-track';

type ClassLite = Pick<Class, 'id' | 'name' | 'teacherId' | 'courseId' | 'examType' | 'maxStudents'>;

/** Nhận học viên vào lớp: thành viên ACTIVE + ghi danh khoá + bài TODO cho bài đang mở & chưa quá hạn */
export async function admitToClass(tx: Prisma.TransactionClient, c: ClassLite, studentId: string) {
  const member = await tx.classMember.upsert({
    where: { classId_studentId: { classId: c.id, studentId } },
    create: { classId: c.id, studentId },
    update: { status: 'ACTIVE', joinedAt: new Date() },
  });
  await enrollClassCourse(tx, c.courseId, [studentId]);
  const open = await tx.assignment.findMany({ where: { classId: c.id, deletedAt: null, status: 'OPEN', OR: [{ dueAt: null }, { dueAt: { gt: new Date() } }] }, select: { id: true } });
  if (open.length) await tx.assignmentSubmission.createMany({ data: open.map((a) => ({ assignmentId: a.id, studentId })), skipDuplicates: true });
  return member;
}

export const activeCount = (classId: string) => prisma.classMember.count({ where: { classId, status: 'ACTIVE' } });

const requestInclude = { class: { select: { id: true, name: true, teacher: { select: { fullName: true } }, course: { select: { title: true } } } } } as const;
type RequestRow = Prisma.ClassJoinRequestGetPayload<{ include: typeof requestInclude }>;

export const toJoinRequest = (r: RequestRow): ClassJoinRequestDto => ({
  id: r.id,
  classId: r.classId,
  className: r.class.name,
  courseTitle: r.class.course?.title ?? undefined,
  teacherName: r.class.teacher.fullName,
  status: r.status as JoinRequestStatus,
  via: r.via as JoinVia,
  note: r.note ?? undefined,
  reason: r.reason ?? undefined,
  createdAt: iso(r.createdAt)!,
  decidedAt: iso(r.decidedAt) ?? undefined,
});

export const myJoinRequests = async (studentId: string) =>
  (
    await prisma.classJoinRequest.findMany({
      // đang chờ + kết quả 30 ngày gần đây (để học viên thấy bị từ chối vì sao)
      where: { studentId, OR: [{ status: 'PENDING' }, { status: { in: ['REJECTED', 'APPROVED'] }, decidedAt: { gt: new Date(Date.now() - 30 * 86400_000) } }] },
      include: requestInclude,
      orderBy: { createdAt: 'desc' },
      take: 20,
    })
  ).map(toJoinRequest);

/** Tạo yêu cầu vào lớp (đã kiểm tra lớp mở, chưa là thành viên). Đã có yêu cầu chờ → trả lại yêu cầu đó. */
export async function createJoinRequest(c: ClassLite, studentId: string, via: JoinVia, note?: string) {
  const existing = await prisma.classJoinRequest.findFirst({ where: { classId: c.id, studentId, status: 'PENDING' }, include: requestInclude });
  if (existing) return { request: toJoinRequest(existing), created: false };
  const student = await prisma.user.findUniqueOrThrow({ where: { id: studentId }, select: { fullName: true, email: true } });
  const r = await prisma.$transaction(async (tx) => {
    const row = await tx.classJoinRequest.create({ data: { classId: c.id, studentId, via, note: note?.trim() || null }, include: requestInclude });
    await tx.notification.create({
      data: {
        userId: c.teacherId,
        type: 'CLASS',
        title: `Yêu cầu vào lớp ${c.name}`,
        message: `${student.fullName} (${student.email}) xin vào lớp${via === 'CODE' ? ' bằng mã mời' : ''}. Duyệt trong tab "Yêu cầu vào lớp".`,
        link: `/teacher/classes/${c.id}?tab=requests`,
        refType: 'CLASS_JOIN',
        refId: row.id,
      },
    });
    return row;
  });
  return { request: toJoinRequest(r), created: true };
}

/** Yêu cầu chờ duyệt của 1 lớp, kèm căn cứ: VIP kỳ thi của lớp, đã đăng ký khoá, lớp khác cùng khoá */
export async function classJoinRequests(c: ClassLite): Promise<TeacherJoinRequestDto[]> {
  const rows = await prisma.classJoinRequest.findMany({
    where: { classId: c.id, status: 'PENDING' },
    include: { student: { select: { id: true, fullName: true, email: true, avatarUrl: true, role: true } } },
    orderBy: { createdAt: 'asc' },
  });
  if (!rows.length) return [];
  const ids = rows.map((r) => r.studentId);
  const [vip, enrolled, others] = await Promise.all([
    vipExamsMany(rows.map((r) => ({ id: r.student.id, role: r.student.role }))),
    c.courseId ? prisma.courseEnrollment.findMany({ where: { courseId: c.courseId, userId: { in: ids } }, select: { userId: true } }) : [],
    c.courseId
      ? prisma.classMember.findMany({ where: { studentId: { in: ids }, status: 'ACTIVE', class: { courseId: c.courseId, deletedAt: null, id: { not: c.id } } }, select: { studentId: true, class: { select: { name: true } } } })
      : [],
  ]);
  const en = new Set(enrolled.map((e) => e.userId));
  return rows.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    name: r.student.fullName,
    email: r.student.email,
    avatarUrl: r.student.avatarUrl ?? undefined,
    via: r.via as JoinVia,
    note: r.note ?? undefined,
    createdAt: iso(r.createdAt)!,
    vip: !!c.examType && (vip.get(r.studentId) ?? []).includes(c.examType),
    enrolledCourse: en.has(r.studentId),
    otherClasses: others.filter((o) => o.studentId === r.studentId).map((o) => o.class.name),
  }));
}

/** Học viên đã đăng ký khoá của lớp nhưng chưa ở lớp nào (đang mở) của khoá đó */
async function candidateRows(courseId: string, take = 200) {
  return prisma.courseEnrollment.findMany({
    where: {
      courseId,
      user: { role: 'STUDENT', deletedAt: null, status: 'ACTIVE', classMemberStudents: { none: { status: 'ACTIVE', class: { courseId, deletedAt: null, isArchived: false } } } },
    },
    include: { user: { select: { id: true, fullName: true, email: true, avatarUrl: true, role: true } } },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

export async function classCandidates(c: ClassLite): Promise<ClassCandidateDto[]> {
  if (!c.courseId) return [];
  const rows = await candidateRows(c.courseId);
  const [vip, pending] = await Promise.all([
    vipExamsMany(rows.map((r) => ({ id: r.user.id, role: r.user.role }))),
    prisma.classJoinRequest.findMany({ where: { classId: c.id, status: 'PENDING' }, select: { studentId: true } }),
  ]);
  const p = new Set(pending.map((x) => x.studentId));
  return rows.map((r) => ({
    id: r.user.id,
    name: r.user.fullName,
    email: r.user.email,
    avatarUrl: r.user.avatarUrl ?? undefined,
    vip: !!c.examType && (vip.get(r.userId) ?? []).includes(c.examType),
    enrolledAt: iso(r.createdAt)!,
    progressPct: Number(r.progressPct),
    pending: p.has(r.userId),
  }));
}

/** Mở lớp mới → báo học viên đã đăng ký khoá mà chưa có lớp (tối đa 500 người / lần) */
export async function announceNewClass(c: ClassLite & { scheduleText?: string | null }) {
  if (!c.courseId) return 0;
  const rows = await candidateRows(c.courseId, 500);
  if (!rows.length) return 0;
  const teacher = await prisma.user.findUnique({ where: { id: c.teacherId }, select: { fullName: true } });
  await prisma.notification.createMany({
    data: rows.map((r) => ({
      userId: r.userId,
      type: 'CLASS' as const,
      title: `Lớp mới mở: ${c.name}`,
      message: `Khoá bạn đang học vừa mở lớp ${c.name}${teacher ? ` (GV ${teacher.fullName})` : ''}${c.scheduleText ? ` · ${c.scheduleText}` : ''}. Bấm "Xin vào lớp" để giáo viên duyệt.`,
      link: '/app/classes#open-classes',
      refType: 'CLASS',
      refId: c.id,
    })),
  });
  return rows.length;
}

/** Lớp đang mở của các khoá học viên đã đăng ký, học viên chưa ở lớp nào của khoá đó */
export async function openClassesFor(studentId: string): Promise<OpenClassDto[]> {
  const enrolls = await prisma.courseEnrollment.findMany({ where: { userId: studentId }, select: { courseId: true } });
  if (!enrolls.length) return [];
  const courseIds = enrolls.map((e) => e.courseId);
  const inClass = new Set(
    (await prisma.classMember.findMany({ where: { studentId, status: 'ACTIVE', class: { courseId: { in: courseIds }, deletedAt: null } }, select: { class: { select: { courseId: true } } } })).map((m) => m.class.courseId)
  );
  const free = courseIds.filter((id) => !inClass.has(id));
  if (!free.length) return [];
  const classes = await prisma.class.findMany({
    where: { courseId: { in: free }, deletedAt: null, isArchived: false, OR: [{ endDate: null }, { endDate: { gte: new Date() } }] },
    include: { teacher: { select: { fullName: true } }, course: { select: { id: true, slug: true, title: true } }, _count: { select: { classMemberClasss: { where: { status: 'ACTIVE' } } } } },
    orderBy: [{ startDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
    take: 30,
  });
  const reqs = await prisma.classJoinRequest.findMany({ where: { studentId, classId: { in: classes.map((c) => c.id) } }, orderBy: { createdAt: 'desc' }, select: { classId: true, status: true } });
  const mine = new Map<string, string>();
  for (const r of reqs) if (!mine.has(r.classId)) mine.set(r.classId, r.status);
  return classes
    .filter((c) => !c.maxStudents || c._count.classMemberClasss < c.maxStudents)
    .map((c) => ({
      id: c.id,
      name: c.name,
      examType: c.examType,
      course: c.course ?? undefined,
      teacherName: c.teacher.fullName,
      schedule: c.scheduleText ?? '',
      room: c.room ?? undefined,
      level: c.level ?? undefined,
      startDate: ymd(c.startDate) ?? undefined,
      studentsCount: c._count.classMemberClasss,
      maxStudents: c.maxStudents ?? undefined,
      myRequest: mine.get(c.id) as JoinRequestStatus | undefined,
    }));
}
