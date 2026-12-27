import type { AppUser } from '@/shared/types';
import { api, tokenStore } from './client';

type Session = { user: AppUser; accessToken: string; refreshToken: string };

const keep = (s: Session) => {
  tokenStore.set({ accessToken: s.accessToken, refreshToken: s.refreshToken });
  return s;
};

export const authApi = {
  /** otp: mã 6 số khi tài khoản bật xác thực 2 lớp (thiếu → lỗi MFA_REQUIRED, sai → MFA_INVALID) */
  login: (email: string, password: string, otp?: string) => api.post<Session>('/auth/login', { email, password, ...(otp ? { otp } : {}) }).then(keep),
  register: (fullName: string, email: string, password: string, extra?: { phone?: string; marketingOptIn?: boolean }) =>
    api.post<Session>('/auth/register', { fullName, email, password, ...extra }).then(keep),
  /** Đăng nhập một chạm: gửi access token nhận từ cửa sổ Google/Facebook; isNew = tài khoản vừa được tạo */
  oauthConfig: () => api.get<{ googleClientId: string | null; facebookAppId: string | null }>('/auth/oauth/config'),
  oauth: (provider: 'google' | 'facebook', accessToken: string) => api.post<Session & { isNew: boolean }>(`/auth/oauth/${provider}`, { accessToken }).then((s) => ({ ...keep(s), isNew: s.isNew })),
  me: () => api.get<AppUser>('/auth/me'),
  updateMe: (patch: Partial<Pick<AppUser, 'fullName' | 'avatarUrl'>> & Record<string, unknown>) => api.patch<AppUser>('/auth/me', patch),
  twoFactor: {
    status: () => api.get<{ enabled: boolean; enabledAt: string | null }>('/auth/2fa'),
    /** tạo secret mới (chưa bật tới khi xác nhận mã) */
    setup: () => api.post<{ secret: string; otpauthUrl: string }>('/auth/2fa/setup'),
    enable: (code: string) => api.post<{ enabled: true }>('/auth/2fa/enable', { code }),
    disable: (password: string, code: string) => api.post<{ enabled: false }>('/auth/2fa/disable', { password, code }),
  },
  /** EMAIL: đã gửi liên kết (không tiết lộ email có tài khoản hay không); TICKET: máy chủ chưa cấu hình email */
  forgotPassword: (email: string) => api.post<{ mode: 'EMAIL' | 'TICKET' }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, newPassword: string) => api.post<{ ok: true }>('/auth/reset-password', { token, newPassword }),
  changePassword: (currentPassword: string, newPassword: string) => api.post<{ ok: true }>('/auth/change-password', { currentPassword, newPassword }),
  logout: async () => {
    const t = tokenStore.get();
    // gỡ nhắc lịch học (Web Push) của tài khoản này khỏi trình duyệt — người dùng sau không nhận nhắc của người trước
    const sub = t && typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().then((r) => r?.pushManager?.getSubscription()).catch(() => null) : null;
    if (sub) await api.post('/learner/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
    tokenStore.set(null);
    if (t?.refreshToken) await api.post('/auth/logout', { refreshToken: t.refreshToken }).catch(() => undefined);
  },
};
