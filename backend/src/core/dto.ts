/**
 * Mapper DB → DTO theo hợp đồng frontend (`frontend/src/shared/types/index.ts`).
 * Mapper dùng ở nhiều module đặt ở đây; mapper riêng của module đặt trong module đó.
 */
import type { ExamType, LearningGoal, Prisma, User } from '@prisma/client';
import { vipExams, vipExamsMany } from './entitlements';
import { prisma } from '../lib/prisma';
import { streakOf } from '../modules/learner/motivation';

export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : undefined);
export const ymd = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : undefined);
/** Ngày theo giờ Việt Nam của một MỐC THỜI GIAN (timestamptz). ymd() chỉ dùng cho cột @db.Date — dùng cho mốc thời gian
 *  thì việc làm lúc 00:00–07:00 bị ghi lùi 1 ngày. */
export const vnYmd = (d: Date | null | undefined) => (d ? new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10) : undefined);
export const num = (d: Prisma.Decimal | number | null | undefined) => (d === null || d === undefined ? undefined : Number(d));

/**
 * Gói hiện tại: VIP nếu có user_subscriptions ACTIVE còn hạn với gói giá > 0.
 * Nhân sự (giáo viên trở lên) luôn có quyền như VIP để xem trước / giao đề VIP cho lớp.
 */
export async function planOf(userId: string): Promise<'FREE' | 'VIP'> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (u && u.role !== 'STUDENT') return 'VIP';
  const sub = await prisma.userSubscription.findFirst({
    where: { userId, status: 'ACTIVE', OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }], plan: { price: { gt: 0 } } },
    select: { id: true },
  });
  return sub ? 'VIP' : 'FREE';
}

/** AppUser */
export async function toAppUser(u: User) {
  const goal = await prisma.learningGoal.findFirst({ where: { userId: u.id, isActive: true } });
  return appUserOf(u, goal, await planOf(u.id), await vipExams(u.id));
}

/** Danh sách người dùng (admin): cùng định dạng toAppUser nhưng truy vấn theo lô — tránh N+1 (~14 truy vấn / người) */
export async function toAppUsers(users: User[]) {
  if (!users.length) return [];
  const ids = users.map((u) => u.id);
  const [goals, paidSubs, vip] = await Promise.all([
    prisma.learningGoal.findMany({ where: { userId: { in: ids }, isActive: true }, orderBy: { updatedAt: 'desc' } }),
    prisma.userSubscription.findMany({
      where: { userId: { in: ids }, status: 'ACTIVE', OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }], plan: { price: { gt: 0 } } },
      select: { userId: true },
    }),
    vipExamsMany(users),
  ]);
  const goalOf = new Map<string, LearningGoal>();
  for (const g of goals) if (!goalOf.has(g.userId)) goalOf.set(g.userId, g);
  const paid = new Set(paidSubs.map((s) => s.userId));
  return users.map((u) => appUserOf(u, goalOf.get(u.id) ?? null, u.role !== 'STUDENT' || paid.has(u.id) ? 'VIP' : 'FREE', vip.get(u.id) ?? []));
}

function appUserOf(u: User, goal: LearningGoal | null, plan: 'FREE' | 'VIP', vipExamList: ExamType[]) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    mustChangePassword: u.mustChangePassword || undefined,
    twoFactorEnabled: !!u.totpEnabledAt || undefined,
    avatarUrl: u.avatarUrl,
    status: u.status,
    plan,
    /** Kỳ thi được mở đề VIP (gói VIP theo kỳ thi) */
    vipExams: vipExamList,
    target: goal
      ? { examType: goal.examType, score: goal.targetScore ? String(goal.targetScore) : (goal.targetLevel ?? ''), examDate: ymd(goal.targetDate) }
      : undefined,
    // chuỗi đã đứt (không học hôm qua, hết lượt bảo vệ) → 0, không hiện số cũ
    streak: streakOf(u),
    streakFreezes: Number((u.settings as { streakFreezes?: number } | null)?.streakFreezes ?? 0),
    effortPoints: u.xpTotal,
    joinedAt: u.createdAt.toISOString(),
    lastActiveAt: u.lastActiveAt?.toISOString() ?? null, // null = chưa từng hoạt động (không lấy ngày cập nhật thay thế)
    phone: u.phone ?? undefined,
    bio: u.bio ?? undefined,
    organization: u.organization ?? undefined,
    city: u.city ?? undefined,
    settings: u.settings,
    departmentId: u.departmentId ?? undefined,
  };
}
