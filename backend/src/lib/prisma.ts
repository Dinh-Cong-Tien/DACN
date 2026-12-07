import { PrismaClient } from '@prisma/client';

/** Một PrismaClient dùng chung toàn app (tránh mở nhiều pool khi tsx watch reload). */
const g = globalThis as unknown as { prisma?: PrismaClient };
// Transaction nhiều bước: mặc định Prisma huỷ sau 5 giây — DB ở xa (máy chủ khác vùng / Neon vừa thức dậy) dễ vượt → nới 20 giây
export const prisma = g.prisma ?? new PrismaClient({ log: ['warn', 'error'], transactionOptions: { maxWait: 10_000, timeout: 20_000 } });
if (process.env.NODE_ENV !== 'production') g.prisma = prisma;
