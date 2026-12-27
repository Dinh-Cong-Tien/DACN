/**
 * Web Push (VAPID): đẩy thông báo hệ thống tới trình duyệt đã đăng ký — hiện như toast Windows / thanh thông báo điện thoại,
 * kể cả khi đã đóng tab (trình duyệt còn chạy nền). Thiếu VAPID key → tắt (no-op).
 */
import webpush from 'web-push';
import { env } from '../config/env';
import { prisma } from './prisma';
import { logger } from './logger';

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let ready: boolean | null = null;
export function pushEnabled() {
  if (ready === null) {
    ready = !!(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
    if (ready) webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  }
  return ready;
}

/** Gửi tới mọi trình duyệt đã đăng ký của các user; đăng ký hết hạn (404/410) → xoá */
export async function pushToUsers(userIds: string[], payload: PushPayload) {
  if (!userIds.length || !pushEnabled()) return 0;
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  const body = JSON.stringify(payload);
  let sent = 0;
  const dead: string[] = [];
  const used: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 3600, urgency: 'high', topic: payload.tag?.slice(0, 32) });
        sent++;
        used.push(s.id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.id);
        else logger.warn({ code, err: (e as Error).message }, 'web push failed');
      }
    })
  );
  if (dead.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: dead } } });
  if (used.length) await prisma.pushSubscription.updateMany({ where: { id: { in: used } }, data: { lastUsedAt: new Date() } });
  return sent;
}
