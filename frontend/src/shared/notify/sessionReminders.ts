/**
 * Nhắc lịch học/dạy bằng thông báo hệ thống (toast Windows / thanh thông báo điện thoại).
 * - Web (máy tính, Chrome/Edge/Firefox Android, Safari iOS khi đã "Thêm vào MH chính"): Web Push qua sw.js — báo cả khi đã đóng tab.
 *   Tab đang mở còn đặt giờ dự phòng (cùng tag → hệ điều hành gộp, không báo trùng).
 * - App Android (Capacitor): @capacitor/local-notifications đặt lịch ngay trên máy — báo cả khi tắt app / mất mạng.
 * Bật/tắt theo từng thiết bị (localStorage), mặc định hỏi người dùng.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Capacitor } from '@capacitor/core';
import { api } from '@/shared/api/client';
import { useAuthStore } from '@/shared/stores/authStore';

export type UpcomingSession = { id: string; className: string; role: 'TEACHER' | 'STUDENT'; startsAt: string; endsAt: string; where?: string; topic?: string; url: string };

const PREF = 'orbi.session-reminders.v1';
export const isNative = () => Capacitor.isNativePlatform();
export const webPushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const remindersSupported = () => isNative() || webPushSupported() || (typeof window !== 'undefined' && 'Notification' in window);
export const remindersPref = () => (typeof localStorage === 'undefined' ? null : (localStorage.getItem(PREF) as 'on' | 'off' | null));
const setPref = (v: 'on' | 'off') => {
  localStorage.setItem(PREF, v);
  window.dispatchEvent(new Event('orbi:reminders'));
};

/** Trạng thái bật/tắt (cập nhật ngay khi đổi ở bất kỳ đâu trong trang) */
export const useRemindersPref = () =>
  useSyncExternalStore(
    (cb) => {
      window.addEventListener('orbi:reminders', cb);
      window.addEventListener('storage', cb);
      return () => {
        window.removeEventListener('orbi:reminders', cb);
        window.removeEventListener('storage', cb);
      };
    },
    remindersPref,
    () => null
  );

/** Quyền thông báo hiện tại của thiết bị */
export async function reminderPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const p = await LocalNotifications.checkPermissions();
    return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt';
  }
  if (!('Notification' in window)) return 'denied';
  return Notification.permission === 'default' ? 'prompt' : Notification.permission;
}

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

async function swRegistration() {
  // bản PROD đã đăng ký sw.js ở main.tsx; bản dev đăng ký khi bật nhắc
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'));
  return navigator.serviceWorker.ready.then(() => reg);
}

/** Bật nhắc: xin quyền + đăng ký Web Push (web) — trả lý do nếu không bật được */
export async function enableReminders(): Promise<{ ok: true; push: boolean } | { ok: false; reason: string }> {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const p = await LocalNotifications.requestPermissions();
    if (p.display !== 'granted') return { ok: false, reason: 'Bạn chưa cho phép OrbiLingo gửi thông báo. Mở Cài đặt điện thoại → Ứng dụng → OrbiLingo → Thông báo để bật.' };
    setPref('on');
    return { ok: true, push: false };
  }
  if (!('Notification' in window)) return { ok: false, reason: 'Trình duyệt này không hỗ trợ thông báo. Trên iPhone: mở bằng Safari → Chia sẻ → “Thêm vào MH chính” rồi mở OrbiLingo từ màn hình chính.' };
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return { ok: false, reason: 'Trình duyệt đang chặn thông báo của trang này. Bấm biểu tượng ổ khoá cạnh địa chỉ trang → Thông báo → Cho phép.' };
  let push = false;
  if (webPushSupported()) {
    try {
      const { publicKey } = await api.get<{ publicKey: string | null }>('/learner/push/key');
      if (publicKey) {
        const reg = await swRegistration();
        const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
        await api.post('/learner/push/subscribe', sub.toJSON());
        push = true;
      }
    } catch {
      // không đăng ký được push (trình duyệt riêng tư, chặn dịch vụ push…) → vẫn nhắc khi tab đang mở
    }
  }
  setPref('on');
  return { ok: true, push };
}

export async function disableReminders() {
  setPref('off');
  if (isNative()) {
    await cancelNative();
    return;
  }
  if (!webPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.post('/learner/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe().catch(() => undefined);
  }
}

export const sendTestReminder = async () => {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.schedule({ notifications: [{ id: 1, title: 'OrbiLingo · Nhắc lịch học đã bật', body: 'Bạn sẽ nhận thông báo trước mỗi buổi học/dạy.', schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true } }] });
    return 1;
  }
  const r = await api.post<{ sent: number }>('/learner/push/test', {});
  if (!r.sent) {
    // chưa có Web Push (thiếu key / trình duyệt không hỗ trợ) → hiện thông báo tại chỗ
    const reg = webPushSupported() ? await navigator.serviceWorker.getRegistration() : undefined;
    const opts = { body: 'Bạn sẽ nhận thông báo trước mỗi buổi học/dạy khi trang OrbiLingo đang mở.', tag: 'push-test' };
    if (reg) await reg.showNotification('OrbiLingo · Nhắc lịch học đã bật', opts);
    else new Notification('OrbiLingo · Nhắc lịch học đã bật', opts);
  }
  return r.sent;
};

// ---------------------------------------------------------------- đặt lịch
const titleOf = (s: UpcomingSession) => (s.role === 'TEACHER' ? `Sắp tới giờ dạy: ${s.className}` : `Sắp tới giờ học: ${s.className}`);
const bodyOf = (s: UpcomingSession) => {
  const t = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
  return [`${t(s.startsAt)}–${t(s.endsAt)} ${new Date(s.startsAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`, s.where, s.topic].filter(Boolean).join(' · ');
};
/** id số nguyên 31-bit ổn định theo buổi học (LocalNotifications cần id số) */
const numId = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return (h & 0x3fffffff) + 1000;
};

async function cancelNative() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const { notifications } = await LocalNotifications.getPending();
  const mine = notifications.filter((n) => (n.extra as { kind?: string } | undefined)?.kind === 'session');
  if (mine.length) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
}

async function syncNative(list: UpcomingSession[], minutes: number) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await cancelNative();
  const now = Date.now();
  const items = list
    .map((s) => ({ s, at: new Date(s.startsAt).getTime() - minutes * 60_000 }))
    .filter((x) => x.at > now + 5_000)
    .map(({ s, at }) => ({ id: numId(s.id), title: titleOf(s), body: bodyOf(s), schedule: { at: new Date(at), allowWhileIdle: true }, extra: { kind: 'session', url: s.url } }));
  if (items.length) await LocalNotifications.schedule({ notifications: items });
}

const timers = new Map<string, number>();
function syncWeb(list: UpcomingSession[], minutes: number) {
  timers.forEach((t) => window.clearTimeout(t));
  timers.clear();
  const now = Date.now();
  for (const s of list) {
    const at = new Date(s.startsAt).getTime() - minutes * 60_000;
    const start = new Date(s.startsAt).getTime();
    // tab mở muộn (đã qua mốc nhắc nhưng chưa vào học) → báo ngay
    const wait = at > now ? at - now : start > now ? 0 : -1;
    if (wait < 0 || wait > 24 * 3600_000) continue;
    timers.set(
      s.id,
      window.setTimeout(async () => {
        if (Notification.permission !== 'granted') return;
        const opts: NotificationOptions = { body: bodyOf(s), tag: `session-${s.id}`, data: { url: s.url } };
        const reg = webPushSupported() ? await navigator.serviceWorker.getRegistration() : undefined;
        if (reg) await reg.showNotification(titleOf(s), { ...opts, requireInteraction: true, icon: '/icons/icon-192.png' });
        else new Notification(titleOf(s), opts);
      }, wait)
    );
  }
}

/** Gắn ở layout của học viên / giáo viên / trưởng bộ môn: đã bật nhắc → đặt lịch cho các buổi sắp tới */
/** Đã bật trên trình duyệt này → gửi lại đăng ký push cho tài khoản đang đăng nhập (lần trước lỗi mạng / đổi tài khoản) */
async function resyncPush() {
  if (!webPushSupported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.getRegistration();
  let sub = await reg?.pushManager.getSubscription();
  if (!sub && reg) {
    const { publicKey } = await api.get<{ publicKey: string | null }>('/learner/push/key');
    if (publicKey) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  }
  if (sub) await api.post('/learner/push/subscribe', sub.toJSON());
}

export function useSessionReminders() {
  const userId = useAuthStore((s) => s.user?.id);
  const authed = !!userId;
  const on = authed && useRemindersPref() === 'on';
  const { data: cfg } = useQuery({ queryKey: ['push', 'key'], queryFn: () => api.get<{ publicKey: string | null; minutes: number }>('/learner/push/key'), enabled: on, staleTime: Infinity });
  const { data: list } = useQuery({ queryKey: ['reminders', 'upcoming'], queryFn: () => api.get<UpcomingSession[]>('/learner/reminders/upcoming'), enabled: on, refetchInterval: 15 * 60_000 });
  useEffect(() => {
    if (!on || !list || !cfg) return;
    const minutes = cfg.minutes || 30;
    if (isNative()) void syncNative(list, minutes).catch(() => undefined);
    else if ('Notification' in window && Notification.permission === 'granted') syncWeb(list, minutes);
  }, [on, list, cfg]);
  useEffect(() => {
    if (on && !isNative()) void resyncPush().catch(() => undefined);
  }, [on, userId]);
  useEffect(() => () => timers.forEach((t) => window.clearTimeout(t)), []);
  // bấm thông báo trên app Android → mở đúng trang
  useEffect(() => {
    if (!isNative()) return;
    let off: (() => void) | undefined;
    void import('@capacitor/local-notifications').then(({ LocalNotifications }) =>
      LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
        const url = (e.notification.extra as { url?: string } | undefined)?.url;
        if (url) window.location.assign(url);
      }).then((h) => (off = () => void h.remove()))
    );
    return () => off?.();
  }, []);
}
