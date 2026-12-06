/**
 * Kích hoạt bài giao theo giờ mở (open_at): tạo bài nộp TODO cho học viên đang học, thông báo, chấm sẵn bài giảng đã học.
 * Kích hoạt đúng 1 lần (claim nguyên tử bằng notified_at) — kể cả khi chạy nhiều tiến trình / bấm đúp.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { gradeLessonAssignments } from '../catalog/lesson-assignments';
import { activeStudentIds, notifyUsers } from './teacher.service';

/** Tạo bài nộp TODO cho học viên ACTIVE chưa có (bỏ qua người đã có) */
export async function ensureSubmissions(assignmentId: string, classId: string) {
  const ids = await activeStudentIds(classId);
  if (ids.length) await prisma.assignmentSubmission.createMany({ data: ids.map((studentId) => ({ assignmentId, studentId })), skipDuplicates: true });
  return ids;
}

/** Bài giao "Bài giảng": học viên đã học xong các bài này từ trước → có điểm ngay */
export async function gradeLearnedLessons(assignmentId: string, courseId: string, students: string[]) {
  for (const id of students) await prisma.$transaction((tx) => gradeLessonAssignments(tx, id, courseId, { assignmentId, notify: false }));
}

export async function notifyAssigned(id: string, title: string, className: string, dueAt: Date | null, students: string[]) {
  const due = dueAt ? ` · hạn ${new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(dueAt)}` : '';
  await notifyUsers(students, { type: 'ASSIGNMENT', title: `Bài tập mới: ${title}`, message: `Lớp ${className}${due}`, link: '/app/classes', refType: 'ASSIGNMENT', refId: id });
}

/** Bài OPEN đã tới giờ mở mà chưa kích hoạt → kích hoạt (no-op nếu chưa tới giờ / đã kích hoạt) */
export async function activateAssignment(id: string) {
  const now = new Date();
  const claimed = await prisma.assignment.updateMany({
    where: { id, status: 'OPEN', deletedAt: null, notifiedAt: null, OR: [{ openAt: null }, { openAt: { lte: now } }] },
    data: { notifiedAt: now },
  });
  if (!claimed.count) return false;
  try {
    const a = await prisma.assignment.findUniqueOrThrow({ where: { id }, include: { class: { select: { name: true } } } });
    const students = await ensureSubmissions(a.id, a.classId);
    await notifyAssigned(a.id, a.title, a.class.name, a.dueAt, students);
    if (a.type === 'LESSON' && a.targetId) await gradeLearnedLessons(a.id, a.targetId, students);
    return true;
  } catch (e) {
    // lỗi giữa chừng → bỏ mốc đã kích hoạt để lần quét sau làm lại (createMany skipDuplicates nên không tạo trùng)
    await prisma.assignment.update({ where: { id }, data: { notifiedAt: null } }).catch(() => undefined);
    throw e;
  }
}

export function startAssignmentScheduler() {
  if (process.env.NODE_ENV === 'test') return;
  let busy = false;
  const tick = () => {
    if (busy) return;
    busy = true;
    void (async () => {
      // chỉ bài HẸN GIỜ mở (open_at sau lúc tạo ≥ 1 phút): bài mở ngay đã kích hoạt lúc tạo; bài app gốc (dùng chung DB, không biết
      // notified_at) tạo xong đã tự thông báo → không thông báo lại
      const due = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id::text AS id FROM assignments
        WHERE status = 'OPEN' AND deleted_at IS NULL AND notified_at IS NULL
          AND open_at <= now() AND open_at > created_at + interval '1 minute'
        ORDER BY open_at LIMIT 200`;
      for (const d of due) await activateAssignment(d.id).catch((e) => logger.error({ err: e, id: d.id }, 'activate assignment'));
    })()
      .catch((e) => logger.error({ err: e }, 'assignment scheduler'))
      .finally(() => (busy = false));
  };
  setTimeout(tick, 5_000).unref();
  setInterval(tick, 60_000).unref();
}
