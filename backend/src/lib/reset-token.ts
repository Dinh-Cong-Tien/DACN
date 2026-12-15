import crypto from 'node:crypto';

/**
 * Token đặt lại mật khẩu KHÔNG lưu DB: `<userId>.<hết hạn (s)>.<chữ ký>`; chữ ký HMAC gồm cả dấu vân tay mật khẩu hiện tại
 * → đổi mật khẩu xong token cũ tự vô hiệu (dùng 1 lần), không cần bảng / dọn dẹp.
 */
const fp = (passwordHash: string | null) => crypto.createHash('sha256').update(passwordHash ?? 'no-password').digest('base64url').slice(0, 16);
const sig = (secret: string, uid: string, exp: number, passwordHash: string | null) =>
  crypto.createHmac('sha256', `reset:${secret}`).update(`${uid}.${exp}.${fp(passwordHash)}`).digest('base64url');

export const RESET_TTL_MIN = 30;

export function makeResetToken(secret: string, uid: string, passwordHash: string | null, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + RESET_TTL_MIN * 60;
  return `${uid}.${exp}.${sig(secret, uid, exp, passwordHash)}`;
}

/** Tách userId (chưa xác thực) để tra người dùng */
export function resetTokenUser(token: string): string | null {
  const [uid, exp, s] = token.split('.');
  return uid && exp && s && /^[0-9a-f-]{36}$/i.test(uid) && /^\d+$/.test(exp) ? uid : null;
}

export function checkResetToken(secret: string, token: string, passwordHash: string | null, now = Date.now()): 'OK' | 'EXPIRED' | 'INVALID' {
  const [uid, expS, s] = token.split('.');
  if (!resetTokenUser(token)) return 'INVALID';
  const exp = Number(expS);
  const want = Buffer.from(sig(secret, uid, exp, passwordHash));
  const got = Buffer.from(s);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return 'INVALID';
  return exp * 1000 < now ? 'EXPIRED' : 'OK';
}
