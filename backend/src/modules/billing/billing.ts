/**
 * Kích hoạt gói trả phí — dùng chung cho:
 *  - admin xác nhận chuyển khoản thủ công (POST /admin/billing/:id/confirm)
 *  - webhook ngân hàng tự xác nhận khi tiền vào tài khoản (POST /billing/webhook/sepay)
 *  - admin cấp / đổi / gỡ gói trực tiếp cho người dùng (POST /admin/users/:id/plan)
 */
import crypto from 'node:crypto';
import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { badRequest, notFound } from '../../core/http';
import { audit, notify } from '../admin/audit';

type Tx = Prisma.TransactionClient;
const vnDay = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10).split('-').reverse().join('/');

/** Gói đang hiệu lực của người dùng (mới nhất trước) */
const activeSubs = (tx: Tx, userId: string) =>
  tx.userSubscription.findMany({ where: { userId, status: 'ACTIVE', OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }, include: { plan: true }, orderBy: { endsAt: 'desc' } });

/** PENDING → PAID + tạo gói (nối tiếp gói đang hiệu lực). Gọi trong transaction đã khoá dòng giao dịch. */
export async function activatePayment(tx: Tx, id: string, extra: Prisma.PaymentTransactionUpdateInput = {}) {
  const txn = await tx.paymentTransaction.update({ where: { id }, data: { status: 'PAID', paidAt: new Date(), ...extra }, include: { user: { select: { fullName: true, email: true, avatarUrl: true } }, plan: true } });
  // Gói mới bắt đầu khi gói đang hiệu lực (nếu có) kết thúc, tránh chồng thời gian
  const [active] = await activeSubs(tx, txn.userId);
  if (active && !active.endsAt) throw badRequest('Người dùng đang có gói vĩnh viễn', 'HAS_LIFETIME');
  const startsAt = active?.endsAt && active.endsAt > new Date() ? active.endsAt : new Date();
  const endsAt = txn.plan.durationDays ? new Date(startsAt.getTime() + txn.plan.durationDays * 86400_000) : null;
  await tx.userSubscription.create({ data: { userId: txn.userId, planId: txn.planId, status: 'ACTIVE', startsAt, endsAt, paymentId: txn.id } });
  if (txn.couponId) await tx.coupon.update({ where: { id: txn.couponId }, data: { redeemedCount: { increment: 1 } } });
  await notify([txn.userId], { type: 'PAYMENT', title: 'Thanh toán thành công', message: `Gói ${txn.plan.name} đã được kích hoạt${endsAt ? ` đến ${vnDay(endsAt)}` : ''}.`, link: '/app/settings', refType: 'PAYMENT', refId: txn.id }, tx);
  return txn;
}

/**
 * Admin đổi gói: huỷ các gói đang hiệu lực rồi cấp gói mới từ bây giờ (FREE = chỉ huỷ → về Miễn phí).
 * days: số ngày dùng (mặc định theo gói; gói không thời hạn + không nhập → vĩnh viễn).
 */
export async function grantPlan(tx: Tx, opts: { userId: string; planCode: string; days?: number | null; adminId: string }) {
  const user = await tx.user.findFirst({ where: { id: opts.userId, deletedAt: null }, select: { id: true, fullName: true, email: true, role: true } });
  if (!user) throw notFound('Tài khoản');
  if (user.role !== 'STUDENT') throw badRequest('Chỉ đổi gói cho tài khoản học viên (nhân sự đã có quyền theo vai trò)', 'NOT_STUDENT');
  const plan = await tx.subscriptionPlan.findFirst({ where: { code: opts.planCode } });
  if (!plan) throw notFound('Gói dịch vụ');
  const now = new Date();
  const before = await activeSubs(tx, user.id);
  if (before.length) await tx.userSubscription.updateMany({ where: { id: { in: before.map((s) => s.id) } }, data: { status: 'CANCELLED', cancelledAt: now } });
  let endsAt: Date | null = null;
  if (Number(plan.price) > 0) {
    const days = opts.days ?? plan.durationDays ?? null;
    endsAt = days ? new Date(now.getTime() + days * 86400_000) : null;
    await tx.userSubscription.create({ data: { userId: user.id, planId: plan.id, status: 'ACTIVE', startsAt: now, endsAt, grantedById: opts.adminId } });
    await notify([user.id], { type: 'PAYMENT', title: `Bạn đã được cấp gói ${plan.name}`, message: endsAt ? `Gói có hiệu lực đến ${vnDay(endsAt)}.` : 'Gói có hiệu lực không thời hạn.', link: '/app/settings' }, tx);
  } else if (before.some((s) => Number(s.plan.price) > 0)) {
    await notify([user.id], { type: 'PAYMENT', title: 'Tài khoản đã chuyển về gói Miễn phí', message: 'Quản trị viên đã gỡ gói trả phí của bạn.', link: '/pricing' }, tx);
  }
  return { user, plan, endsAt, before: before.map((s) => s.plan.code) };
}

// ---------------- Webhook ngân hàng (SePay) ----------------
/**
 * SePay theo dõi tài khoản ngân hàng nhận tiền và gọi webhook mỗi giao dịch:
 *   { id, gateway, transactionDate, accountNumber, content, transferType: 'in' | 'out', transferAmount, referenceCode, ... }
 * Xác thực: header "Authorization: Apikey <SEPAY_API_KEY>" (đặt cùng khoá ở trang cấu hình webhook của SePay).
 * Nội dung chuyển khoản chứa mã đơn ORB… → đơn PENDING đủ tiền → PAID + kích hoạt gói. Gọi lại cùng giao dịch → bỏ qua (idempotent).
 */
export const billingRouter = Router();

const sameKey = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

billingRouter.post('/webhook/sepay', async (req, res) => {
  const key = process.env.SEPAY_API_KEY?.trim();
  const got = String(req.headers.authorization ?? '').replace(/^Apikey\s+/i, '').trim();
  if (!key || !got || !sameKey(got, key)) return res.status(401).json({ success: false, message: 'Unauthorized' });
  const b = (req.body ?? {}) as { id?: number | string; transferType?: string; transferAmount?: number; content?: string; description?: string; code?: string | null; referenceCode?: string; accountNumber?: string };
  if (b.transferType !== 'in') return res.json({ success: true, ignored: 'not incoming' });
  // ngân hàng có thể bỏ dấu cách / thêm tiền tố → tìm mã đơn trong mọi trường nội dung
  const text = `${b.code ?? ''} ${b.content ?? ''} ${b.description ?? ''}`.toUpperCase();
  const orderCode = text.match(/ORB[0-9A-Z]{8,}/)?.[0];
  const ref = `sepay:${b.id ?? b.referenceCode ?? ''}`;
  const log = { at: new Date().toISOString(), source: 'sepay', id: b.id, amount: b.transferAmount, content: b.content, ref: b.referenceCode };
  try {
    const out = await prisma.$transaction(async (tx) => {
      if (!orderCode) return 'no order code';
      // mã đơn có thể bị ngân hàng cắt cuối → khớp đơn có mã là tiền tố của chuỗi tìm được
      const rows = await tx.$queryRaw<{ id: string; status: string; amount: bigint; order_code: string }[]>`
        SELECT id::text, status::text, amount, order_code FROM payment_transactions
        WHERE ${orderCode} LIKE order_code || '%' ORDER BY length(order_code) DESC LIMIT 1 FOR UPDATE`;
      const t = rows[0];
      if (!t) return 'order not found';
      if (await tx.paymentTransaction.findFirst({ where: { providerTxnId: ref }, select: { id: true } })) return 'duplicate';
      await tx.$executeRaw`UPDATE payment_transactions SET ipn_logs = ipn_logs || ${JSON.stringify([log])}::jsonb WHERE id = ${t.id}::uuid`;
      if (t.status !== 'PENDING') return `order ${t.status}`;
      if (Number(b.transferAmount ?? 0) < Number(t.amount)) return 'amount too low';
      const txn = await activatePayment(tx, t.id, { providerTxnId: ref });
      await audit(req, 'PAYMENT_AUTO_CONFIRM', 'payment_transaction', txn.id, { tx, severity: 'CRITICAL', before: { status: 'PENDING' }, after: { status: 'PAID', target: `${txn.orderCode} · ${txn.user.email}`, amount: b.transferAmount, ref: b.referenceCode } });
      return 'paid';
    });
    logger.info({ orderCode, result: out, amount: b.transferAmount }, 'sepay webhook');
    // SePay coi mọi phản hồi 200 + success:true là đã nhận (không gửi lại)
    return res.json({ success: true, result: out });
  } catch (e) {
    logger.error({ err: e, orderCode }, 'sepay webhook failed');
    return res.status(500).json({ success: false });
  }
});
