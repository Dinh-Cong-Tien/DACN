import { Router } from 'express';
import { settingBool } from '../../lib/settings';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { burnPasswordCheck, hashPassword, comparePassword } from '../../lib/password';
import { auth, forgetLiveUser, issueRefreshToken, revokeRefreshToken, rotateRefreshToken, signAccessToken } from '../../core/auth';
import { badRequest, conflict, forbidden, handler, HttpError, me, parse, unauthorized, httpUrl } from '../../core/http';
import { toAppUser } from '../../core/dto';
import { blockedFor, clearKey, hit, limits, loginGuard, rateLimit, recordLoginFailure, resetLoginFailures, tooMany } from '../../middleware/rate-limit';
import { audit } from '../admin/audit';
import { env } from '../../config/env';
import { upsertOAuthUser, verifyFacebook, verifyGoogle } from './oauth';
import { newSecret, openSecret, otpauthUrl, sealSecret, verify as verifyTotp } from '../../lib/totp';
import { mailEnabled, mailHtml, sendMail } from '../../lib/mailer';
import { RESET_TTL_MIN, checkResetToken, makeResetToken, resetTokenUser } from '../../lib/reset-token';

export const authRouter = Router();

const meta = (req: { headers: Record<string, unknown>; ip?: string }) => ({ userAgent: String(req.headers['user-agent'] ?? ''), ip: req.ip?.replace('::ffff:', '') });

const registerBody = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự').max(100),
  /** Tuỳ chọn: SĐT di động VN (0xxxxxxxxx / +84xxxxxxxxx, cho phép khoảng trắng/dấu chấm) → lưu dạng 0xxxxxxxxx */
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.-]/g, '').replace(/^\+84/, '0'))
    .refine((v) => v === '' || /^0[35789]\d{8}$/.test(v), 'Số điện thoại chưa đúng định dạng')
    .optional(),
  /** Tuỳ chọn: đồng ý nhận email ưu đãi & tin tức (= settings.notifyTypes.marketing) */
  marketingOptIn: z.boolean().optional(),
});
const loginBody = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1), otp: z.string().trim().max(10).optional() });

/** Kiểm mã TOTP + chặn dùng lại (cập nhật bước có điều kiện → 2 yêu cầu song song cùng mã chỉ 1 cái qua). Trả false nếu sai. */
async function consumeTotp(u: { id: string; totpSecret: string | null; totpLastStep: bigint | null }, code: string): Promise<boolean> {
  if (!u.totpSecret) return false;
  const st = verifyTotp(openSecret(u.totpSecret, env.JWT_SECRET), code, { afterStep: u.totpLastStep == null ? null : Number(u.totpLastStep) });
  if (st == null) return false;
  const r = await prisma.user.updateMany({ where: { id: u.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: BigInt(st) } }] }, data: { totpLastStep: BigInt(st) } });
  return r.count === 1;
}
const MFA_INVALID = () => new HttpError(401, 'MFA_INVALID', 'Mã xác thực không đúng hoặc đã dùng — đợi mã mới trong ứng dụng rồi thử lại.');

async function session(userId: string, req: Parameters<typeof meta>[0]) {
  const user = await prisma.user.update({ where: { id: userId }, data: { lastActiveAt: new Date() } });
  // mọi đường cấp phiên (mật khẩu / Google / Facebook / đăng ký) đều chặn tài khoản chưa kích hoạt
  if (user.status === 'LOCKED') throw forbidden(user.lockedReason ? `Tài khoản đã bị khoá: ${user.lockedReason}` : 'Tài khoản đã bị khoá');
  if (user.status !== 'ACTIVE') throw new HttpError(403, 'ACCOUNT_PENDING', 'Tài khoản đang chờ duyệt. Bạn sẽ đăng nhập được sau khi quản trị viên / trưởng bộ môn kích hoạt.');
  return {
    user: await toAppUser(user),
    accessToken: signAccessToken({ id: user.id, role: user.role, email: user.email }),
    refreshToken: await issueRefreshToken(user.id, meta(req)),
  };
}

/** Đăng ký học viên (luồng #1). Chưa có dịch vụ email nên kích hoạt ngay. */
authRouter.post(
  '/register',
  rateLimit('register', limits.register, { message: 'Bạn đã tạo quá nhiều tài khoản từ thiết bị này. Vui lòng thử lại sau.' }),
  handler(async (req) => {
    if (!(await settingBool('allow_register', true))) throw forbidden('Hệ thống đang tạm dừng đăng ký tài khoản mới.');
    const body = parse(registerBody, req.body);
    const exists = await prisma.user.findFirst({ where: { email: body.email, deletedAt: null }, select: { id: true } });
    if (exists) throw conflict('Email đã được sử dụng', 'EMAIL_TAKEN');
    const user = await prisma.user.create({
      data: {
        email: body.email,
        fullName: body.fullName,
        passwordHash: await hashPassword(body.password),
        role: 'STUDENT',
        status: 'ACTIVE',
        emailVerifiedAt: null,
        phone: body.phone || null,
        ...(body.marketingOptIn !== undefined && { settings: { notifyTypes: { marketing: body.marketingOptIn } } }),
      }, // chưa xác minh email (chưa có gửi mail) — xem oauth.ts upsertOAuthUser
    });
    return session(user.id, req);
  })
);

authRouter.post(
  '/login',
  loginGuard,
  handler(async (req, res) => {
    const body = parse(loginBody, req.body);
    // Sai nhiều lần trên CÙNG tài khoản từ CÙNG IP → tạm khoá cặp (tài khoản, IP) đó. Không khoá cả tài khoản:
    // kẻ xấu cố tình nhập sai để khoá admin / giáo viên ở nơi khác thì chủ tài khoản vẫn đăng nhập được (IP đổi liên tục đã có giới hạn theo IP)
    const accKey = `login-acc:${body.email}:${req.ip}`;
    const accSec = blockedFor(accKey, limits.loginAccount);
    if (accSec) return void tooMany(res, accSec, 'Bạn nhập sai mật khẩu tài khoản này quá nhiều lần — thử lại sau ít phút hoặc dùng "Quên mật khẩu".');
    const user = await prisma.user.findFirst({ where: { email: body.email, deletedAt: null } });
    // email không tồn tại / tài khoản mạng xã hội vẫn chạy bcrypt → thời gian phản hồi như nhau
    const ok = user?.passwordHash ? await comparePassword(body.password, user.passwordHash) : (await burnPasswordCheck(body.password), false);
    if (!ok) {
      recordLoginFailure(req);
      hit(accKey, limits.loginAccount);
      throw unauthorized('Email hoặc mật khẩu không đúng');
    }
    // xác thực 2 lớp: đúng mật khẩu mà thiếu mã → yêu cầu mã (chưa tính là lần sai); mã sai → tính như sai mật khẩu
    if (user!.totpEnabledAt) {
      if (!body.otp) throw new HttpError(401, 'MFA_REQUIRED', 'Nhập mã 6 số trong ứng dụng xác thực.');
      if (!(await consumeTotp(user!, body.otp))) {
        recordLoginFailure(req);
        hit(accKey, limits.loginAccount);
        throw MFA_INVALID();
      }
    }
    resetLoginFailures(req);
    clearKey(accKey);
    if (user!.status === 'LOCKED') throw forbidden(user!.lockedReason ? `Tài khoản đã bị khoá: ${user!.lockedReason}` : 'Tài khoản đã bị khoá');
    if (user!.status !== 'ACTIVE') throw new HttpError(403, 'ACCOUNT_PENDING', 'Tài khoản đang chờ duyệt. Bạn sẽ đăng nhập được sau khi quản trị viên / trưởng bộ môn kích hoạt.');
    return session(user!.id, req);
  })
);

/** Cấu hình công khai cho nút đăng nhập một chạm (client ID không phải bí mật) */
authRouter.get(
  '/oauth/config',
  handler(async () => ({ googleClientId: env.GOOGLE_CLIENT_ID || null, facebookAppId: env.FACEBOOK_APP_ID || null }))
);

/** Đăng nhập / đăng ký một chạm: body { accessToken } nhận từ cửa sổ Google/Facebook */
authRouter.post(
  '/oauth/:provider',
  rateLimit('oauth', limits.loginIp, { message: 'Bạn thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.' }),
  handler(async (req) => {
    const provider = req.params.provider;
    if (provider !== 'google' && provider !== 'facebook') throw badRequest('Nhà cung cấp đăng nhập không hỗ trợ');
    const { accessToken } = parse(z.object({ accessToken: z.string().min(10).max(4096) }), req.body);
    const profile = provider === 'google' ? await verifyGoogle(accessToken) : await verifyFacebook(accessToken);
    const { userId, isNew } = await upsertOAuthUser(profile);
    // đăng nhập một chạm bỏ qua mã 2 lớp → tài khoản đã bật 2FA chỉ vào bằng mật khẩu + mã
    if ((await prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true } }))?.totpEnabledAt)
      throw new HttpError(403, 'MFA_PASSWORD_ONLY', 'Tài khoản đã bật xác thực 2 lớp — hãy đăng nhập bằng email, mật khẩu và mã xác thực.');
    return { ...(await session(userId, req)), isNew };
  })
);

authRouter.post(
  '/refresh',
  rateLimit('refresh', limits.refresh),
  handler(async (req) => {
    const { refreshToken } = parse(z.object({ refreshToken: z.string().min(10) }), req.body);
    const r = await rotateRefreshToken(refreshToken, meta(req));
    return { accessToken: r.accessToken, refreshToken: r.refreshToken, user: await toAppUser(r.user) };
  })
);

authRouter.post(
  '/logout',
  handler(async (req) => {
    const { refreshToken } = parse(z.object({ refreshToken: z.string().optional() }), req.body ?? {});
    if (refreshToken) await revokeRefreshToken(refreshToken);
    return { ok: true };
  })
);

authRouter.get(
  '/me',
  auth,
  handler(async (req) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id } });
    return toAppUser(user);
  })
);

const profileBody = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  avatarUrl: httpUrl().nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
  bio: z.string().max(2000).nullable().optional(),
  organization: z.string().max(160).nullable().optional(),
  city: z.string().max(80).nullable().optional(),
  settings: z.record(z.unknown()).optional(),
});

authRouter.patch(
  '/me',
  auth,
  handler(async (req) => {
    const body = parse(profileBody, req.body);
    const cur = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id } });
    const user = await prisma.user.update({
      where: { id: cur.id },
      data: { ...body, settings: body.settings ? ({ ...(cur.settings as object), ...body.settings } as Prisma.InputJsonObject) : undefined },
    });
    return toAppUser(user);
  })
);

// ---------------- Quên mật khẩu qua email ----------------
/**
 * mode EMAIL: đã gửi (hoặc giả vờ đã gửi khi email không tồn tại — không lộ email nào có tài khoản).
 * mode TICKET: máy chủ chưa cấu hình SMTP → trình duyệt chuyển sang gửi phiếu hỗ trợ như cũ.
 */
authRouter.post(
  '/forgot-password',
  rateLimit('forgot', limits.register, { message: 'Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau.' }),
  handler(async (req) => {
    const { email } = parse(z.object({ email: z.string().trim().toLowerCase().email() }), req.body);
    if (!mailEnabled()) return { mode: 'TICKET' as const };
    const u = await prisma.user.findFirst({ where: { email, deletedAt: null, status: 'ACTIVE' }, select: { id: true, fullName: true, email: true, passwordHash: true } });
    if (u) {
      const url = `${env.FRONTEND_URL.replace(/\/$/, '')}/auth/reset-password?token=${encodeURIComponent(makeResetToken(env.JWT_SECRET, u.id, u.passwordHash))}`;
      const lines = [`Chào ${u.fullName},`, `Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu OrbiLingo cho ${u.email}. Liên kết có hiệu lực ${RESET_TTL_MIN} phút và chỉ dùng được một lần.`, 'Không phải bạn yêu cầu? Bỏ qua thư này — mật khẩu hiện tại vẫn giữ nguyên.'];
      // gửi nền: thời gian phản hồi như nhau dù email có tài khoản hay không
      void sendMail({ to: u.email, subject: 'Đặt lại mật khẩu OrbiLingo', text: `${lines.join('\n\n')}\n\nĐặt lại mật khẩu: ${url}`, html: mailHtml('Đặt lại mật khẩu', lines, { label: 'Đặt mật khẩu mới', url }) });
    }
    return { mode: 'EMAIL' as const };
  })
);

authRouter.post(
  '/reset-password',
  rateLimit('reset', limits.loginIp, { message: 'Bạn thử quá nhiều lần. Vui lòng thử lại sau.' }),
  handler(async (req) => {
    const body = parse(z.object({ token: z.string().min(20).max(300), newPassword: z.string().min(8, 'Mật khẩu mới cần ít nhất 8 ký tự').max(100) }), req.body);
    const uid = resetTokenUser(body.token);
    const u = uid ? await prisma.user.findFirst({ where: { id: uid, deletedAt: null } }) : null;
    const st = u ? checkResetToken(env.JWT_SECRET, body.token, u.passwordHash) : 'INVALID';
    if (st === 'EXPIRED') throw badRequest('Liên kết đã hết hạn — hãy yêu cầu liên kết mới', 'RESET_EXPIRED');
    if (st !== 'OK' || !u) throw badRequest('Liên kết không hợp lệ hoặc đã được dùng — hãy yêu cầu liên kết mới', 'RESET_INVALID');
    if (u.status === 'LOCKED') throw forbidden('Tài khoản đã bị khoá');
    await prisma.$transaction([
      prisma.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(body.newPassword), mustChangePassword: false, emailVerifiedAt: u.emailVerifiedAt ?? new Date() } }),
      // đặt lại = đăng xuất mọi thiết bị (phòng khi mật khẩu cũ bị lộ)
      prisma.userToken.updateMany({ where: { userId: u.id, type: 'REFRESH', revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    forgetLiveUser(u.id);
    await audit(req, 'PASSWORD_RESET_EMAIL', 'user', u.id, { severity: 'WARN', after: { target: u.email, via: 'email-link' } });
    return { ok: true };
  })
);

// ---------------- Xác thực 2 lớp (TOTP) ----------------
authRouter.get(
  '/2fa',
  auth,
  handler(async (req) => {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id }, select: { totpEnabledAt: true } });
    return { enabled: !!u.totpEnabledAt, enabledAt: u.totpEnabledAt?.toISOString() ?? null };
  })
);

/** Tạo secret mới (ghi đè secret đang thiết lập dở); chưa bật tới khi /2fa/enable xác nhận được mã */
authRouter.post(
  '/2fa/setup',
  auth,
  handler(async (req) => {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id }, select: { id: true, email: true, totpEnabledAt: true } });
    if (u.totpEnabledAt) throw conflict('Xác thực 2 lớp đang bật — tắt trước nếu muốn đổi điện thoại', 'MFA_ENABLED');
    const secret = newSecret();
    await prisma.user.update({ where: { id: u.id }, data: { totpSecret: sealSecret(secret, env.JWT_SECRET), totpLastStep: null } });
    return { secret, otpauthUrl: otpauthUrl(secret, u.email) };
  })
);

authRouter.post(
  '/2fa/enable',
  auth,
  rateLimit('2fa', limits.loginIp, { message: 'Bạn thử quá nhiều lần. Vui lòng thử lại sau.' }),
  handler(async (req) => {
    const { code } = parse(z.object({ code: z.string().trim().min(6).max(10) }), req.body);
    const u = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id }, select: { id: true, totpSecret: true, totpEnabledAt: true, totpLastStep: true } });
    if (u.totpEnabledAt) throw conflict('Xác thực 2 lớp đã bật', 'MFA_ENABLED');
    if (!u.totpSecret) throw badRequest('Bấm "Thiết lập" để lấy mã QR trước', 'MFA_NO_SETUP');
    if (!(await consumeTotp(u, code))) throw badRequest('Mã không đúng — kiểm tra giờ trên điện thoại và nhập mã đang hiển thị', 'MFA_INVALID');
    await prisma.user.update({ where: { id: u.id }, data: { totpEnabledAt: new Date() } });
    await audit(req, 'MFA_ENABLE', 'user', u.id, { severity: 'WARN' });
    return { enabled: true as const };
  })
);

/** Tắt: cần cả mật khẩu và mã hiện tại (lộ phiên đăng nhập không đủ để gỡ 2 lớp) */
authRouter.post(
  '/2fa/disable',
  auth,
  rateLimit('2fa', limits.loginIp, { message: 'Bạn thử quá nhiều lần. Vui lòng thử lại sau.' }),
  handler(async (req) => {
    const body = parse(z.object({ password: z.string().min(1), code: z.string().trim().min(6).max(10) }), req.body);
    const u = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id } });
    if (!u.totpEnabledAt) throw badRequest('Xác thực 2 lớp đang tắt');
    if (!u.passwordHash || !(await comparePassword(body.password, u.passwordHash))) throw badRequest('Mật khẩu hiện tại không đúng', 'WRONG_PASSWORD');
    if (!(await consumeTotp(u, body.code))) throw badRequest('Mã xác thực không đúng', 'MFA_INVALID');
    await prisma.user.update({ where: { id: u.id }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null } });
    await audit(req, 'MFA_DISABLE', 'user', u.id, { severity: 'CRITICAL' });
    return { enabled: false as const };
  })
);

authRouter.post(
  '/change-password',
  auth,
  handler(async (req) => {
    const body = parse(z.object({ currentPassword: z.string().default(''), newPassword: z.string().min(8, 'Mật khẩu mới cần ít nhất 8 ký tự').max(100) }), req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: me(req).id } });
    // Tài khoản tạo bằng Google/Facebook chưa có mật khẩu → được đặt mật khẩu lần đầu, không cần mật khẩu cũ
    if (user.passwordHash && !(await comparePassword(body.currentPassword, user.passwordHash))) throw badRequest('Mật khẩu hiện tại không đúng', 'WRONG_PASSWORD');
    if (body.currentPassword && body.newPassword === body.currentPassword) throw badRequest('Mật khẩu mới phải khác mật khẩu hiện tại', 'SAME_PASSWORD');
    await prisma.$transaction([
      // đổi xong → hết trạng thái mật khẩu tạm
      prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.newPassword), mustChangePassword: false } }),
      prisma.userToken.updateMany({ where: { userId: user.id, type: 'REFRESH', revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    forgetLiveUser(user.id);
    await audit(req, 'PASSWORD_CHANGE', 'user', user.id, {});
    return { ok: true };
  })
);
