import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, codeAt, newSecret, openSecret, otpauthUrl, sealSecret, stepOf, verify } from './totp';

// RFC 6238 phụ lục B (SHA1, secret ASCII "12345678901234567890"), lấy 6 số cuối của mã 8 số
const RFC_KEY = Buffer.from('12345678901234567890');
const RFC: [number, string][] = [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037']];

describe('totp', () => {
  it('khớp vector chuẩn RFC 6238', () => {
    for (const [t, exp] of RFC) expect(codeAt(RFC_KEY, Math.floor(t / 30), 8)).toBe(exp);
  });
  it('base32 mã hoá / giải mã hai chiều', () => {
    expect(base32Encode(RFC_KEY)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(base32Decode('gezd gnbv-gy3tqojq gezdgnbvgy3tqojq')).toEqual(RFC_KEY);
    const s = newSecret();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Encode(base32Decode(s))).toBe(s);
  });
  it('verify: chấp nhận lệch ±1 bước, từ chối lệch 2 bước / sai định dạng', () => {
    const s = newSecret(), now = Date.UTC(2026, 11, 15, 12, 0, 10), st = stepOf(now);
    expect(verify(s, codeAt(s, st), { now })).toBe(st);
    expect(verify(s, codeAt(s, st - 1), { now })).toBe(st - 1);
    expect(verify(s, codeAt(s, st + 1), { now })).toBe(st + 1);
    expect(verify(s, codeAt(s, st - 2), { now })).toBeNull();
    expect(verify(s, '12a456', { now })).toBeNull();
    expect(verify(s, ` ${codeAt(s, st).slice(0, 3)} ${codeAt(s, st).slice(3)} `, { now })).toBe(st);
  });
  it('verify: chặn dùng lại mã đã dùng (afterStep)', () => {
    const s = newSecret(), now = Date.now(), st = stepOf(now);
    expect(verify(s, codeAt(s, st), { now, afterStep: st })).toBeNull();
    expect(verify(s, codeAt(s, st - 1), { now, afterStep: st - 1 })).toBeNull();
    expect(verify(s, codeAt(s, st), { now, afterStep: st - 1 })).toBe(st);
  });
  it('seal/open: giải đúng; sai khoá máy chủ hoặc bị sửa → lỗi', () => {
    const s = newSecret(), sealed = sealSecret(s, 'server-key');
    expect(sealed).not.toContain(s);
    expect(openSecret(sealed, 'server-key')).toBe(s);
    expect(() => openSecret(sealed, 'other-key')).toThrow();
    const parts = sealed.split('.'); parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith('A') ? 'BB' : 'AA');
    expect(() => openSecret(parts.join('.'), 'server-key')).toThrow();
  });
  it('otpauth URL đúng định dạng app xác thực', () => {
    expect(otpauthUrl('ABC', 'admin@x.vn')).toBe('otpauth://totp/OrbiLingo%3Aadmin%40x.vn?secret=ABC&issuer=OrbiLingo&algorithm=SHA1&digits=6&period=30');
  });
});
