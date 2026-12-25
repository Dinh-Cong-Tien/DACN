/**
 * Quyền lợi theo gói (subscription_plans.entitlements) — một nguồn sự thật cho mọi giới hạn đã quảng cáo ở trang Bảng giá.
 *  - Gói có exam_scope (VIP TOEIC / VSTEP Master) chỉ mở quyền lợi của kỳ thi đó; kỳ thi khác dùng như gói Miễn phí.
 *  - Quyền lợi không gắn kỳ thi (tra từ, thẻ SRS): có bất kỳ gói trả phí còn hạn là theo gói đó.
 *  - Nhân sự (giáo viên, tổ trưởng, admin) không giới hạn.
 * Giới hạn: limit = null → không giới hạn; period WEEK = 7 ngày gần nhất, DAY = ngày theo giờ VN, MONTH = 30 ngày.
 */
import type { ExamType } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from './http';
import { settingNum } from '../lib/settings';

export type EntKey = 'MOCK_TEST' | 'MOCK_TEST_VIP' | 'DICTIONARY' | 'SRS_WORDS' | 'TEACHER_GRADING';
export type Ent = { limit: number | null; period?: 'DAY' | 'WEEK' | 'MONTH'; exam?: ExamType };
type Entitlements = Partial<Record<EntKey, Ent>>;

const UNLIMITED: Ent = { limit: null };
/** Khi DB chưa có gói FREE — đúng như seed / trang Bảng giá */
const FREE_FALLBACK: Entitlements = {
  MOCK_TEST: { limit: 3, period: 'WEEK' },
  MOCK_TEST_VIP: { limit: 0 },
  DICTIONARY: { limit: 50, period: 'DAY' },
  SRS_WORDS: { limit: 200 },
  TEACHER_GRADING: { limit: 0 },
};

async function context(userId: string) {
  const [u, subs, free] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
    prisma.userSubscription.findMany({
      where: { userId, status: 'ACTIVE', OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }], plan: { price: { gt: 0 } } },
      select: { plan: { select: { examScope: true, entitlements: true } } },
    }),
    prisma.subscriptionPlan.findFirst({ where: { price: 0, isActive: true }, orderBy: { orderIndex: 'asc' }, select: { entitlements: true } }),
  ]);
  return {
    staff: !!u && u.role !== 'STUDENT',
    paid: subs.map((s) => ({ scope: s.plan.examScope, ent: (s.plan.entitlements ?? {}) as Entitlements })),
    free: await freeEntitlements((free?.entitlements ?? null) as Entitlements | null),
  };
}

/** Gói Miễn phí: admin chỉnh nhanh 2 giới hạn ở trang Cấu hình (free_mock_per_week, free_daily_dictionary) — ghi đè entitlements của gói */
async function freeEntitlements(base: Entitlements | null): Promise<Entitlements> {
  const e = { ...FREE_FALLBACK, ...(base ?? {}) };
  const mock = e.MOCK_TEST?.limit ?? null;
  const dict = e.DICTIONARY?.limit ?? null;
  return {
    ...e,
    MOCK_TEST: { ...e.MOCK_TEST, limit: await settingNum('free_mock_per_week', mock ?? 3, 0, 100), period: 'WEEK' },
    DICTIONARY: { ...e.DICTIONARY, limit: await settingNum('free_daily_dictionary', dict ?? 50, 0, 10_000), period: 'DAY' },
  };
}

/** limit lớn hơn thắng (null = vô hạn) */
const better = (a: Ent | undefined, b: Ent | undefined): Ent | undefined =>
  !a ? b : !b ? a : a.limit === null ? a : b.limit === null ? b : a.limit >= b.limit ? a : b;

/** Quyền lợi hiệu lực; exam = kỳ thi của tài nguyên (đề thi), bỏ trống = quyền lợi chung */
export async function entitlementOf(userId: string, key: EntKey, exam?: ExamType | null): Promise<Ent> {
  return resolveEnt(await context(userId), key, exam);
}

type Ctx = Awaited<ReturnType<typeof context>>;
function resolveEnt(c: Ctx, key: EntKey, exam?: ExamType | null): Ent {
  if (c.staff) return UNLIMITED;
  let best: Ent | undefined = c.free[key] ?? FREE_FALLBACK[key];
  for (const p of c.paid) {
    if (exam && p.scope && p.scope !== exam) continue;
    const e = p.ent[key];
    // gói có exam riêng cho quyền lợi (vd MOCK_TEST_VIP.exam = TOEIC)
    if (e && exam && e.exam && e.exam !== exam) continue;
    best = better(best, e);
  }
  return best ?? UNLIMITED;
}

/** vipExams theo lô cho danh sách người dùng (admin) — 2 truy vấn cho cả trang thay vì ~10 truy vấn mỗi người */
export async function vipExamsMany(users: { id: string; role: string }[]): Promise<Map<string, ExamType[]>> {
  const all: ExamType[] = ['TOEIC', 'VSTEP'];
  const ids = users.filter((u) => u.role === 'STUDENT').map((u) => u.id);
  const [subs, freePlan] = await Promise.all([
    ids.length
      ? prisma.userSubscription.findMany({
          where: { userId: { in: ids }, status: 'ACTIVE', OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }], plan: { price: { gt: 0 } } },
          select: { userId: true, plan: { select: { examScope: true, entitlements: true } } },
        })
      : [],
    prisma.subscriptionPlan.findFirst({ where: { price: 0, isActive: true }, orderBy: { orderIndex: 'asc' }, select: { entitlements: true } }),
  ]);
  const free = await freeEntitlements((freePlan?.entitlements ?? null) as Entitlements | null);
  const out = new Map<string, ExamType[]>();
  for (const u of users) {
    const c: Ctx = {
      staff: u.role !== 'STUDENT',
      paid: subs.filter((s) => s.userId === u.id).map((s) => ({ scope: s.plan.examScope, ent: (s.plan.entitlements ?? {}) as Entitlements })),
      free,
    };
    out.set(u.id, all.filter((ex) => { const e = resolveEnt(c, 'MOCK_TEST_VIP', ex); return e.limit === null || e.limit > 0; }));
  }
  return out;
}

/** Kỳ thi mà học viên được mở đề / câu VIP */
export async function vipExams(userId: string | undefined): Promise<ExamType[]> {
  if (!userId) return [];
  const all: ExamType[] = ['TOEIC', 'VSTEP'];
  const out: ExamType[] = [];
  for (const ex of all) {
    const e = await entitlementOf(userId, 'MOCK_TEST_VIP', ex);
    if (e.limit === null || e.limit > 0) out.push(ex);
  }
  return out;
}

export const planLimit = (message: string, details?: unknown) => new HttpError(403, 'PLAN_LIMIT', message, details);

const PERIOD_TEXT = { DAY: 'hôm nay', WEEK: 'trong 7 ngày qua', MONTH: 'trong 30 ngày qua' } as const;

/** Ném PLAN_LIMIT khi đã dùng hết (used = số đã dùng TRƯỚC thao tác này) */
export function assertWithin(ent: Ent, used: number, what: string) {
  if (ent.limit === null || used < ent.limit) return;
  const when = ent.period ? ` ${PERIOD_TEXT[ent.period]}` : '';
  throw planLimit(`Gói Miễn phí cho phép ${ent.limit} ${what}${when} — bạn đã dùng hết. Nâng cấp gói để dùng không giới hạn.`, { limit: ent.limit, used, period: ent.period ?? null });
}

/** Số thẻ từ vựng (SRS) còn được thêm; null = không giới hạn. Thẻ lỗi sai / thẻ bài học không tính. */
export async function srsWordRoom(userId: string): Promise<{ limit: number | null; used: number; room: number | null }> {
  const ent = await entitlementOf(userId, 'SRS_WORDS');
  if (ent.limit === null) return { limit: null, used: 0, room: null };
  const used = await prisma.srsCard.count({ where: { userId, wordId: { not: null } } });
  return { limit: ent.limit, used, room: Math.max(0, ent.limit - used) };
}

/** Chặn khi thêm 1 thẻ từ MỚI vượt giới hạn gói (thẻ đã có thì luôn cho). wordId null = từ chưa có trong kho → chắc chắn là thẻ mới */
export async function assertSrsRoom(userId: string, wordId: string | null) {
  const r = await srsWordRoom(userId);
  if (r.room === null || r.room > 0) return;
  const has = wordId ? await prisma.srsCard.findUnique({ where: { userId_wordId: { userId, wordId } }, select: { id: true } }) : null;
  if (!has) assertWithin({ limit: r.limit }, r.used, 'từ trong sổ ôn tập (SRS)');
}

/**
 * Tính 1 lượt tra từ (theo từ khác nhau trong ngày giờ VN). Hết lượt → PLAN_LIMIT; tra lại từ đã tra hôm nay luôn được.
 * Một câu SQL nguyên tử: không vượt giới hạn khi nhiều tab tra cùng lúc.
 */
export async function useDictionary(userId: string, term: string) {
  const ent = await entitlementOf(userId, 'DICTIONARY');
  if (ent.limit === null) return;
  const t = term.trim().toLowerCase().slice(0, 120);
  if (!t) return;
  const [r] = await prisma.$queryRaw<{ ok: boolean; n: number }[]>`
    INSERT INTO dictionary_lookups (user_id, day, terms)
    VALUES (${userId}::uuid, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, CASE WHEN ${ent.limit}::int > 0 THEN ARRAY[${t}]::text[] ELSE '{}'::text[] END)
    ON CONFLICT (user_id, day) DO UPDATE SET
      terms = CASE WHEN ${t} = ANY(dictionary_lookups.terms) OR cardinality(dictionary_lookups.terms) >= ${ent.limit}::int
                   THEN dictionary_lookups.terms ELSE array_append(dictionary_lookups.terms, ${t}) END,
      updated_at = now()
    RETURNING (${t} = ANY(terms)) AS ok, cardinality(terms)::int AS n`;
  if (!r?.ok) assertWithin(ent, r?.n ?? ent.limit, 'lượt tra từ');
}
