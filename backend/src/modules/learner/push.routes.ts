/** Nhắc lịch học: đăng ký Web Push của trình duyệt + buổi học/dạy sắp tới (mọi vai trò đã đăng nhập). */
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { handler, me, parse } from '../../core/http';
import { env } from '../../config/env';
import { pushEnabled, pushToUsers } from '../../lib/push';
import { upcomingSessionsFor } from '../catalog/session-reminders';

export const pushRouter = Router();

pushRouter.get('/push/key', handler(async () => ({ publicKey: pushEnabled() ? env.VAPID_PUBLIC_KEY : null, minutes: env.SESSION_REMINDER_MINUTES })));

const subBody = z.object({ endpoint: z.string().url().max(1000), keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }) });

pushRouter.post(
  '/push/subscribe',
  handler(async (req) => {
    const b = parse(subBody, req.body);
    const userId = me(req).id;
    // cùng trình duyệt đăng nhập tài khoản khác → chuyển đăng ký sang tài khoản hiện tại
    await prisma.pushSubscription.upsert({
      where: { endpoint: b.endpoint },
      create: { userId, endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth, userAgent: req.get('user-agent')?.slice(0, 300) },
      update: { userId, p256dh: b.keys.p256dh, auth: b.keys.auth, userAgent: req.get('user-agent')?.slice(0, 300) },
    });
    return { ok: true };
  })
);

pushRouter.post(
  '/push/unsubscribe',
  handler(async (req) => {
    const { endpoint } = parse(z.object({ endpoint: z.string().max(1000) }), req.body);
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: me(req).id } });
    return { ok: true };
  })
);

/** Gửi thử 1 thông báo tới các trình duyệt đã bật nhắc của tôi */
pushRouter.post('/push/test', handler(async (req) => ({ sent: await pushToUsers([me(req).id], { title: 'OrbiLingo · Nhắc lịch học đã bật', body: `Bạn sẽ nhận thông báo ${env.SESSION_REMINDER_MINUTES} phút trước mỗi buổi học/dạy.`, url: '/', tag: 'push-test' }) })));

pushRouter.get('/reminders/upcoming', handler(async (req) => upcomingSessionsFor(me(req).id)));
