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

export const authRouter = Router();

const meta = (req: { headers: Record<string, unknown>; ip?: string }) => ({ userAgent: String(req.headers['user-agent'] ?? ''), ip: req.ip?.replace('::ffff:', '') });

const registerBody = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự').max(100),
});
const loginBody = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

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
      data: { email: body.email, fullName: body.fullName, passwordHash: await hashPassword(body.password), role: 'STUDENT', status: 'ACTIVE', emailVerifiedAt: null }, // chưa xác minh email (chưa có gửi mail) — xem oauth.ts upsertOAuthUser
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
