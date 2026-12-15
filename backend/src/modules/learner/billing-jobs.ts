/**
 * Vòng đời gói trả phí (chạy nền mỗi 15 phút, idempotent — nhiều tiến trình chạy cùng lúc không gửi trùng):
 *  - Gói ACTIVE đã qua ends_at → EXPIRED + thông báo "Gói đã hết hạn" (quyền VIP vốn đã tắt theo ends_at, nay trạng thái cũng đúng).
 *  - Gói còn ≤ 3 ngày → nhắc gia hạn 1 lần / gói.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';

export async function expireSubscriptions(now = new Date()) {
  const rows = await prisma.$queryRaw<{ id: string; user_id: string; name: string }[]>`
    UPDATE user_subscriptions s SET status = 'EXPIRED', updated_at = now()
    FROM subscription_plans p
    WHERE p.id = s.plan_id AND s.status = 'ACTIVE' AND s.ends_at IS NOT NULL AND s.ends_at <= ${now}
    RETURNING s.id::text, s.user_id::text, p.name`;
  for (const r of rows)
    await prisma.notification.create({
      data: { userId: r.user_id, type: 'PAYMENT', title: `Gói ${r.name} đã hết hạn`, message: 'Nội dung VIP đã khoá lại. Gia hạn để tiếp tục làm đề VIP và dùng không giới hạn.', link: '/pricing', refType: 'SUB_EXPIRED', refId: r.id },
    });
  return rows.length;
}

export async function remindExpiring(now = new Date(), days = 3) {
  // 1 thông báo / gói: chèn khi chưa có thông báo SUB_EXPIRING cho gói đó (một câu lệnh → không trùng khi chạy song song)
  const n = await prisma.$executeRaw`
    INSERT INTO notifications (user_id, type, title, message, link, ref_type, ref_id, updated_at)
    SELECT s.user_id, 'PAYMENT', 'Gói ' || p.name || ' sắp hết hạn',
           'Gói hết hạn ngày ' || to_char(s.ends_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY') || '. Gia hạn sớm để không gián đoạn việc học.',
           '/pricing', 'SUB_EXPIRING', s.id, now()
    FROM user_subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
    WHERE s.status = 'ACTIVE' AND p.price > 0 AND s.ends_at > ${now} AND s.ends_at <= ${new Date(now.getTime() + days * 86400_000)}
      AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.ref_type = 'SUB_EXPIRING' AND n.ref_id = s.id)`;
  return n;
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
