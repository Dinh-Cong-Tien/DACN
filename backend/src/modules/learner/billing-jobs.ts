/**
 * Vòng đời gói trả phí (chạy nền mỗi 15 phút, idempotent — nhiều tiến trình chạy cùng lúc không gửi trùng):
 *  - Gói ACTIVE đã qua ends_at → EXPIRED + thông báo "Gói đã hết hạn" (quyền VIP vốn đã tắt theo ends_at, nay trạng thái cũng đúng).
 *  - Gói còn ≤ 3 ngày → nhắc gia hạn 1 lần / gói.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';

/** Đã gia hạn = còn gói ACTIVE khác của cùng người kéo dài quá thời điểm gói này hết (gói mới xếp nối tiếp khi mua sớm) */
const RENEWED = (alias: string) =>
  `EXISTS (SELECT 1 FROM user_subscriptions r WHERE r.user_id = ${alias}.user_id AND r.id <> ${alias}.id AND r.status = 'ACTIVE' AND (r.ends_at IS NULL OR r.ends_at > ${alias}.ends_at))`;

export async function expireSubscriptions(now = new Date()) {
  const rows = await prisma.$queryRawUnsafe<{ id: string; user_id: string; name: string; renewed: boolean }[]>(
    `UPDATE user_subscriptions s SET status = 'EXPIRED', updated_at = now()
     FROM subscription_plans p
     WHERE p.id = s.plan_id AND s.status = 'ACTIVE' AND s.ends_at IS NOT NULL AND s.ends_at <= $1
     RETURNING s.id::text, s.user_id::text, p.name, ${RENEWED('s')} AS renewed`,
    now
  );
  // đã gia hạn → quyền VIP vẫn liền mạch, không báo "đã khoá"
  for (const r of rows.filter((x) => !x.renewed))
    await prisma.notification.create({
      data: { userId: r.user_id, type: 'PAYMENT', title: `Gói ${r.name} đã hết hạn`, message: 'Nội dung VIP đã khoá lại. Gia hạn để tiếp tục làm đề VIP và dùng không giới hạn.', link: '/pricing', refType: 'SUB_EXPIRED', refId: r.id },
    });
  return rows.length;
}

export async function remindExpiring(now = new Date(), days = 3) {
  // 1 thông báo / gói: chèn khi chưa có thông báo SUB_EXPIRING cho gói đó (một câu lệnh → không trùng khi chạy song song)
  // khoá theo giao dịch: nhiều instance backend chạy cùng lúc → chỉ 1 cái chèn (NOT EXISTS đơn lẻ vẫn có thể trùng khi song song)
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('billing:remind-expiring'))`;
    return tx.$executeRawUnsafe(
      `INSERT INTO notifications (user_id, type, title, message, link, ref_type, ref_id, updated_at)
       SELECT s.user_id, 'PAYMENT', 'Gói ' || p.name || ' sắp hết hạn',
              'Gói hết hạn ngày ' || to_char(s.ends_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY') || '. Gia hạn sớm để không gián đoạn việc học.',
              '/pricing', 'SUB_EXPIRING', s.id, now()
       FROM user_subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
       WHERE s.status = 'ACTIVE' AND p.price > 0 AND s.ends_at > $1 AND s.ends_at <= $2
         AND NOT ${RENEWED('s')}
         AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.ref_type = 'SUB_EXPIRING' AND n.ref_id = s.id)`,
      now,
      new Date(now.getTime() + days * 86400_000)
    );
  });
}

export function startBillingJobs() {
  if (process.env.NODE_ENV === 'test' || process.env.PLAN_JOBS_ENABLED === 'false') return;
  const tick = () =>
    void (async () => {
      await expireSubscriptions();
      await remindExpiring();
    })().catch((e) => logger.error({ err: e }, 'billing jobs'));
  setTimeout(tick, 45_000).unref();
  setInterval(tick, 15 * 60_000).unref();
}
