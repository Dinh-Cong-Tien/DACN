/**
 * SLA phiếu hỗ trợ / phúc khảo:
 *  - hạn xử lý = due_at (nếu đặt) hoặc created_at + SLA: ưu tiên HIGH 24 giờ · phúc khảo / học thuật (ACADEMIC) 72 giờ · còn lại 48 giờ
 *  - quá hạn mà chưa xử lý xong → LEO THANG một lần: escalated_at = now, priority = HIGH, báo quản trị viên
 *    (phúc khảo: báo thêm trưởng bộ môn của khoa có lớp đó; không xác định được khoa → mọi trưởng bộ môn)
 * Job 15 phút / lần; UPDATE … RETURNING có điều kiện escalated_at IS NULL → không báo trùng khi chạy nhiều tiến trình.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { notify } from '../../modules/admin/audit';

export const SLA_HOURS = { HIGH: 24, ACADEMIC: 72, DEFAULT: 48 } as const;
/** Chỉ tự leo thang phiếu tạo từ ngày bật SLA — tồn đọng cũ (DB dùng chung với app cũ) chỉ hiện nhãn quá hạn, không tự đổi ưu tiên / báo hàng loạt */
export const SLA_START = new Date(process.env.TICKET_SLA_START ?? '2026-12-05T00:00:00+07:00');
const OPEN = ['OPEN', 'IN_REVIEW', 'PENDING'];

export function slaHours(t: { category: string; priority: string }) {
  return t.priority === 'HIGH' ? SLA_HOURS.HIGH : t.category === 'ACADEMIC' ? SLA_HOURS.ACADEMIC : SLA_HOURS.DEFAULT;
}
/** Hạn xử lý hiệu lực */
export const slaDueOf = (t: { dueAt: Date | null; createdAt: Date; category: string; priority: string }) => t.dueAt ?? new Date(t.createdAt.getTime() + slaHours(t) * 3600_000);
/** Trường SLA cho DTO phiếu */
export function slaFields(t: { dueAt: Date | null; createdAt: Date; category: string; priority: string; status: string; escalatedAt: Date | null }, now = Date.now()) {
  const due = slaDueOf(t);
  return { dueAt: due.toISOString(), overdue: OPEN.includes(t.status) && due.getTime() < now, escalatedAt: t.escalatedAt?.toISOString() };
}

export async function escalateOverdueTickets() {
  const rows = await prisma.$queryRaw<{ id: string; category: string; subject: string; department_id: string | null }[]>`
    UPDATE tickets t SET escalated_at = now(), priority = 'HIGH', updated_at = now()
    WHERE t.status::text IN ('OPEN', 'IN_REVIEW', 'PENDING') AND t.escalated_at IS NULL AND t.created_at >= ${SLA_START}
      AND COALESCE(t.due_at, t.created_at + (CASE WHEN t.priority = 'HIGH' THEN ${SLA_HOURS.HIGH} WHEN t.category::text = 'ACADEMIC' THEN ${SLA_HOURS.ACADEMIC} ELSE ${SLA_HOURS.DEFAULT} END) * interval '1 hour') < now()
    RETURNING t.id::text, t.category::text, t.subject,
      (SELECT c.department_id::text FROM assignment_submissions s JOIN assignments a ON a.id = s.assignment_id JOIN classes c ON c.id = a.class_id WHERE s.id = t.submission_id) AS department_id`;
  if (!rows.length) return 0;
  const admins = (await prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE', deletedAt: null }, select: { id: true } })).map((u) => u.id);
  for (const r of rows) {
    const academic = r.category === 'ACADEMIC';
    const heads = academic
      ? (await prisma.user.findMany({ where: { role: 'HEAD_TEACHER', status: 'ACTIVE', deletedAt: null, ...(r.department_id ? { departmentId: r.department_id } : {}) }, select: { id: true } })).map((u) => u.id)
      : [];
    await notify([...new Set([...admins, ...heads])], {
      type: 'SYSTEM',
      title: academic ? 'Phúc khảo / khiếu nại quá hạn xử lý' : 'Phiếu hỗ trợ quá hạn xử lý',
      message: `"${r.subject.slice(0, 120)}" đã quá hạn SLA — đã nâng ưu tiên CAO`,
      link: academic ? '/head/complaints' : '/admin/support',
      refType: 'TICKET',
      refId: r.id,
    });
  }
  return rows.length;
}

export function startTicketSla() {
  if (process.env.NODE_ENV === 'test') return;
  const tick = () =>
    void escalateOverdueTickets()
      .then((n) => n && logger.info({ n }, 'ticket SLA escalation'))
      .catch((e) => logger.error({ err: e }, 'ticket SLA escalation'));
  setTimeout(tick, 90_000).unref();
  setInterval(tick, 15 * 60_000).unref();
}
