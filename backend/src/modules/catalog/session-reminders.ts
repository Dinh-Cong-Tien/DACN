/**
 * Nhắc lịch học/dạy: buổi học sắp bắt đầu (≤ SESSION_REMINDER_MINUTES phút) → thông báo trong app + Web Push
 * cho giáo viên phụ trách và học viên đang học. Nhắc đúng 1 lần/buổi (claim nguyên tử bằng reminded_at; đổi giờ thì đặt lại).
 * Giờ buổi học lưu theo giờ Việt Nam (session_date + start_time).
 * Thêm: danh sách buổi sắp tới của tôi (cho app Android đặt lịch thông báo ngay trên máy).
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { env } from '../../config/env';
import { pushToUsers } from '../../lib/push';

const TZ = 'Asia/Ho_Chi_Minh';
const hhmm = (t: Date) => t.toISOString().slice(11, 16);
const vnDate = (d: Date) => d.toISOString().slice(0, 10).split('-').reverse().join('/');

type DueRow = { id: string };

/** Quét 1 lần: trả số buổi đã nhắc */
export async function remindDueSessions(now = new Date()) {
  const minutes = env.SESSION_REMINDER_MINUTES;
  const due = await prisma.$queryRaw<DueRow[]>`
    SELECT s.id::text AS id FROM class_sessions s JOIN classes c ON c.id = s.class_id
    WHERE s.status = 'UPCOMING' AND s.reminded_at IS NULL AND c.deleted_at IS NULL AND c.is_archived = false
      AND ((s.session_date + s.start_time) AT TIME ZONE ${TZ}) > ${now}
      AND ((s.session_date + s.start_time) AT TIME ZONE ${TZ}) <= ${new Date(now.getTime() + minutes * 60_000)}
    ORDER BY s.session_date, s.start_time LIMIT 100`;
  let done = 0;
  for (const { id } of due) {
    // claim: nhiều tiến trình (Render + máy dev dùng chung DB) chỉ 1 nơi gửi
    const claim = await prisma.classSession.updateMany({ where: { id, remindedAt: null, status: 'UPCOMING' }, data: { remindedAt: now } });
    if (!claim.count) continue;
    try {
      await remindSession(id);
      done++;
    } catch (e) {
      await prisma.classSession.update({ where: { id }, data: { remindedAt: null } }).catch(() => undefined);
      logger.warn({ sessionId: id, err: (e as Error).message }, 'session reminder failed');
    }
  }
  return done;
}

async function remindSession(id: string) {
  const s = await prisma.classSession.findUniqueOrThrow({
    where: { id },
    include: { class: { select: { id: true, name: true, teacherId: true, room: true, classMemberClasss: { where: { status: 'ACTIVE' }, select: { studentId: true } } } } },
  });
  const teacherId = s.teacherId ?? s.class.teacherId;
  const students = s.class.classMemberClasss.map((m) => m.studentId);
  const at = `${hhmm(s.startTime)}–${hhmm(s.endTime)} ${vnDate(s.sessionDate)}`;
  const where = s.room ?? s.class.room ?? 'Online';
  const detail = `${at}${where ? ` · ${where}` : ''}${s.topic ? ` · ${s.topic}` : ''}`;
  const tag = `session-${s.id}`;
  const studentMsg = { title: `Sắp tới giờ học: ${s.class.name}`, body: detail };
  const teacherMsg = { title: `Sắp tới giờ dạy: ${s.class.name}`, body: `${detail} · ${students.length} học viên` };
  await prisma.notification.createMany({
    data: [
      ...students.map((userId) => ({ userId, type: 'CLASS' as const, title: studentMsg.title, message: studentMsg.body, link: '/app/classes', refType: 'SESSION_REMIND', refId: s.id })),
      ...(teacherId ? [{ userId: teacherId, type: 'CLASS' as const, title: teacherMsg.title, message: teacherMsg.body, link: `/teacher/classes/${s.class.id}?tab=sessions`, refType: 'SESSION_REMIND', refId: s.id }] : []),
    ],
  });
  await Promise.all([
    pushToUsers(students, { ...studentMsg, url: '/app/classes', tag }),
    teacherId ? pushToUsers([teacherId], { ...teacherMsg, url: `/teacher/classes/${s.class.id}?tab=sessions`, tag }) : 0,
  ]);
}

export function startSessionReminders() {
  if (process.env.NODE_ENV === 'test' || !env.SESSION_REMINDERS) return;
  let busy = false;
  const tick = () => {
    if (busy) return;
    busy = true;
    remindDueSessions()
      .catch((e) => logger.warn({ err: (e as Error).message }, 'session reminders tick failed'))
      .finally(() => (busy = false));
  };
  setTimeout(tick, 15_000);
  setInterval(tick, 60_000).unref();
}

export type UpcomingSession = { id: string; className: string; role: 'TEACHER' | 'STUDENT'; startsAt: string; endsAt: string; where?: string; topic?: string; url: string };

/** Buổi học/dạy sắp tới của tôi trong N ngày (giáo viên phụ trách + lớp đang học) */
export async function upcomingSessionsFor(userId: string, days = 14): Promise<UpcomingSession[]> {
  const rows = await prisma.$queryRaw<{ id: string; class_id: string; class_name: string; teacher: boolean; starts_at: Date; ends_at: Date; room: string | null; topic: string | null }[]>`
    SELECT s.id::text AS id, c.id::text AS class_id, c.name AS class_name,
      (COALESCE(s.teacher_id, c.teacher_id) = ${userId}::uuid) AS teacher,
      ((s.session_date + s.start_time) AT TIME ZONE ${TZ}) AS starts_at,
      ((s.session_date + s.end_time) AT TIME ZONE ${TZ}) AS ends_at,
      COALESCE(s.room, c.room) AS room, s.topic
    FROM class_sessions s JOIN classes c ON c.id = s.class_id
    WHERE s.status = 'UPCOMING' AND c.deleted_at IS NULL AND c.is_archived = false
      AND ((s.session_date + s.start_time) AT TIME ZONE ${TZ}) > now()
      AND s.session_date <= (now() AT TIME ZONE ${TZ})::date + ${days}::int
      AND (COALESCE(s.teacher_id, c.teacher_id) = ${userId}::uuid
           OR EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = c.id AND m.student_id = ${userId}::uuid AND m.status = 'ACTIVE'))
    ORDER BY starts_at LIMIT 60`;
  return rows.map((r) => ({
    id: r.id,
    className: r.class_name,
    role: r.teacher ? 'TEACHER' : 'STUDENT',
    startsAt: r.starts_at.toISOString(),
    endsAt: r.ends_at.toISOString(),
    where: r.room ?? 'Online',
    topic: r.topic ?? undefined,
    url: r.teacher ? `/teacher/classes/${r.class_id}?tab=sessions` : '/app/classes',
  }));
}
