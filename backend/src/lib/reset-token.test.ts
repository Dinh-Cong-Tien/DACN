import { describe, expect, it } from 'vitest';
import { checkResetToken, makeResetToken, resetTokenUser } from './reset-token';

const UID = '7d3c191e-47d6-4251-8923-664f7ef7784e';
describe('reset token', () => {
  it('hợp lệ trong 30 phút, hết hạn sau đó', () => {
    const now = Date.UTC(2026, 11, 15);
    const t = makeResetToken('k', UID, 'hash1', now);
    expect(resetTokenUser(t)).toBe(UID);
    expect(checkResetToken('k', t, 'hash1', now + 29 * 60_000)).toBe('OK');
    expect(checkResetToken('k', t, 'hash1', now + 31 * 60_000)).toBe('EXPIRED');
  });
  it('đổi mật khẩu → token cũ vô hiệu (dùng 1 lần)', () => {
    const t = makeResetToken('k', UID, 'hash1');
    expect(checkResetToken('k', t, 'hash2')).toBe('INVALID');
  });
  it('sai khoá máy chủ / sửa user hoặc hạn → INVALID', () => {
    const t = makeResetToken('k', UID, 'hash1');
    expect(checkResetToken('other', t, 'hash1')).toBe('INVALID');
    const [, exp, s] = t.split('.');
    expect(checkResetToken('k', `${UID}.${Number(exp) + 3600}.${s}`, 'hash1')).toBe('INVALID');
    expect(checkResetToken('k', `5cdd0c40-995f-4410-9c8f-9f0a9f166bcc.${exp}.${s}`, 'hash1')).toBe('INVALID');
    expect(checkResetToken('k', 'rác', 'hash1')).toBe('INVALID');
    expect(resetTokenUser('rác')).toBeNull();
  });
});
