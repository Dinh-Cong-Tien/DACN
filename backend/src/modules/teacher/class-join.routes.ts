/** Giáo viên duyệt yêu cầu vào lớp + mời học viên đã đăng ký khoá chưa có lớp. */
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { badRequest, conflict, handler, me, notFound, parse } from '../../core/http';
import { syncRiskCache } from '../../core/metrics';
import { activeCount, admitToClass, classCandidates, classJoinRequests } from '../catalog/class-join';
import { assertClass, notifyUsers } from './teacher.service';

export const classJoinRouter = Router();
const uuid = z.string().uuid();

classJoinRouter.get(
  '/classes/:id/requests',
  handler(async (req) => classJoinRequests(await assertClass(me(req), parse(uuid, req.params.id))))
);

classJoinRouter.get(
  '/classes/:id/candidates',
  handler(async (req) => classCandidates(await assertClass(me(req), parse(uuid, req.params.id))))
);

async function pendingOf(classId: string, requestId: string) {
  const r = await prisma.classJoinRequest.findFirst({ where: { id: requestId, classId }, include: { student: { select: { id: true, fullName: true, status: true, deletedAt: true } } } });
  if (!r) throw notFound('Yêu cầu vào lớp');
  if (r.status !== 'PENDING') throw conflict(r.status === 'CANCELLED' ? 'Học viên đã huỷ yêu cầu' : 'Yêu cầu đã được xử lý', 'REQUEST_CLOSED');
  return r;
}

classJoinRouter.post(
  '/classes/:id/requests/:requestId/approve',
  handler(async (req) => {
    const u = me(req);
    const c = await assertClass(u, parse(uuid, req.params.id));
    if (c.isArchived) throw badRequest('Lớp đã lưu trữ — mở lại lớp trước khi nhận học viên');
    const r = await pendingOf(c.id, parse(uuid, req.params.requestId));
    if (r.student.deletedAt || r.student.status !== 'ACTIVE') throw badRequest('Tài khoản học viên không còn hoạt động');
    if (c.maxStudents && (await activeCount(c.id)) >= c.maxStudents) throw badRequest(`Lớp đã đủ ${c.maxStudents} học viên`, 'CLASS_FULL');
    await prisma.$transaction(async (tx) => {
      // khoá theo trạng thái: 2 lần bấm duyệt cùng lúc chỉ 1 lần có hiệu lực
      const claim = await tx.classJoinRequest.updateMany({ where: { id: r.id, status: 'PENDING' }, data: { status: 'APPROVED', decidedById: u.id, decidedAt: new Date() } });
      if (!claim.count) throw conflict('Yêu cầu đã được xử lý', 'REQUEST_CLOSED');
      await admitToClass(tx, c, r.studentId);
    });
    await notifyUsers([r.studentId], { type: 'CLASS', title: `Đã vào lớp ${c.name}`, message: `Giáo viên đã duyệt yêu cầu vào lớp ${c.name}. Xem bảng tin, lịch học và bài tập trong mục Lớp của tôi.`, link: '/app/classes', refType: 'CLASS', refId: c.id });
    await syncRiskCache([c.id]).catch(() => undefined);
    return { ok: true };
  })
);

classJoinRouter.post(
  '/classes/:id/requests/:requestId/reject',
  handler(async (req) => {
    const u = me(req);
    const c = await assertClass(u, parse(uuid, req.params.id));
    const r = await pendingOf(c.id, parse(uuid, req.params.requestId));
    const { reason } = parse(z.object({ reason: z.string().trim().max(500).optional() }), req.body ?? {});
    const claim = await prisma.classJoinRequest.updateMany({ where: { id: r.id, status: 'PENDING' }, data: { status: 'REJECTED', reason: reason || null, decidedById: u.id, decidedAt: new Date() } });
    if (!claim.count) throw conflict('Yêu cầu đã được xử lý', 'REQUEST_CLOSED');
    await notifyUsers([r.studentId], { type: 'CLASS', title: `Chưa được vào lớp ${c.name}`, message: reason ? `Giáo viên từ chối: ${reason}` : 'Giáo viên chưa duyệt yêu cầu vào lớp. Liên hệ giáo viên hoặc trung tâm để biết thêm.', link: '/app/classes', refType: 'CLASS', refId: c.id });
    return { ok: true };
  })
);
