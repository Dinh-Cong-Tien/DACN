import crypto from 'node:crypto';

/** TOTP (RFC 6238, HMAC-SHA1, 6 số, bước 30 s) — tương thích Google Authenticator / Microsoft Authenticator / Authy */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const STEP_SEC = 30;

export function base32Encode(buf: Buffer): string {
  let bits = 0, val = 0, out = '';
  for (const b of buf) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0, val = 0; const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error('Secret base32 không hợp lệ');
    val = (val << 5) | i; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

/** Secret 160 bit ngẫu nhiên (base32) */
export const newSecret = () => base32Encode(crypto.randomBytes(20));

export const stepOf = (ms = Date.now()) => Math.floor(ms / 1000 / STEP_SEC);

/** Mã HOTP tại bước `step` */
export function codeAt(secret: string | Buffer, step: number, digits = 6): string {
  const key = typeof secret === 'string' ? base32Decode(secret) : secret;
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', key).update(msg).digest();
  const off = h[h.length - 1] & 15;
  const bin = ((h[off] & 127) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}

/**
 * Kiểm mã: chấp nhận lệch ±1 bước (đồng hồ điện thoại lệch ≤ 30 s). Trả bước khớp (để chặn dùng lại) hoặc null.
 * `afterStep`: bước đã dùng gần nhất → mã cùng / cũ hơn bị từ chối (chống phát lại).
 */
export function verify(secret: string, code: string, opts: { now?: number; afterStep?: number | null; window?: number } = {}): number | null {
  const c = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return null;
  const cur = stepOf(opts.now), w = opts.window ?? 1;
  for (let d = -w; d <= w; d++) {
    const st = cur + d;
    if (opts.afterStep != null && st <= opts.afterStep) continue;
    const exp = codeAt(secret, st);
    if (crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(c))) return st;
  }
  return null;
}

/** URI cho app xác thực (mã hoá thành QR) */
export const otpauthUrl = (secret: string, account: string, issuer = 'OrbiLingo') =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SEC}`;

/** Mã hoá secret khi lưu DB (AES-256-GCM, khoá dẫn xuất từ khoá bí mật máy chủ) — lộ bản sao DB không lộ secret */
const keyOf = (serverSecret: string) => crypto.createHash('sha256').update(`totp:${serverSecret}`).digest();
export function sealSecret(secret: string, serverSecret: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyOf(serverSecret), iv);
  const enc = Buffer.concat([c.update(secret, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), enc.toString('base64url')].join('.');
}
export function openSecret(sealed: string, serverSecret: string): string {
  const [v, iv, tag, enc] = sealed.split('.');
  if (v !== 'v1' || !iv || !tag || !enc) throw new Error('Secret 2FA hỏng');
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(serverSecret), Buffer.from(iv, 'base64url'));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64url')), d.final()]).toString('utf8');
}
