import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

/** Chi phí bcrypt 12 (~250 ms) — mật khẩu cũ hash cost 10 vẫn so khớp bình thường */
const COST = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

/** Hash giả để so khi email không tồn tại → thời gian phản hồi như nhau, không dò được email nào có tài khoản */
let dummy: string | null = null;
export async function burnPasswordCheck(password: string) {
  dummy ??= await bcrypt.hash(crypto.randomBytes(16).toString('hex'), COST);
  await bcrypt.compare(password, dummy);
}

/** Mật khẩu tạm 12 ký tự từ nguồn ngẫu nhiên mật mã (không dùng Math.random), đủ chữ hoa / thường / số */
export function temporaryPassword() {
  const sets = ['ABCDEFGHJKMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789'];
  const all = sets.join('');
  const pick = (s: string) => s[crypto.randomInt(s.length)];
  const chars = [...sets.map(pick), ...Array.from({ length: 9 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
