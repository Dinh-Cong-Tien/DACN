/**
 * Tiết kiệm giờ chạy Neon (gói Free: 100 CU-giờ/tháng; compute chỉ ngủ khi 5 phút không có truy vấn/kết nối).
 * - Tác vụ nền đăng ký qua scheduleJob(): chỉ chạy khi có người dùng API trong IDLE_MS gần nhất;
 *   lượt bị bỏ qua lúc vắng → chạy bù ngay khi có request đầu tiên quay lại.
 * - Vắng người dùng quá IDLE_MS → ngắt kết nối Prisma để Neon tự ngủ; truy vấn kế tiếp tự kết nối lại.
 */
import type { NextFunction, Request, Response } from 'express';
import { prisma } from './prisma';
import { logger } from './logger';

const IDLE_MS = 10 * 60_000;
let lastActivity = Date.now(); // vừa khởi động = có người vừa gọi (Render chỉ đánh thức server khi có request)
let disconnected = false;
type Job = { name: string; run: () => Promise<unknown>; pending: boolean; busy: boolean };
const jobs: Job[] = [];

export const isActive = () => Date.now() - lastActivity < IDLE_MS;

async function exec(job: Job) {
  if (job.busy) return;
  job.busy = true;
  job.pending = false;
  try {
    await job.run();
  } catch (e) {
    logger.error({ err: e }, `job ${job.name}`);
  } finally {
    job.busy = false;
  }
}

/** Đăng ký tác vụ nền: lần đầu sau firstMs, sau đó mỗi everyMs — chỉ khi đang có người dùng */
export function scheduleJob(name: string, run: () => Promise<unknown>, everyMs: number, firstMs = 30_000) {
  if (process.env.NODE_ENV === 'test') return;
  const job: Job = { name, run, pending: false, busy: false };
  jobs.push(job);
  const tick = () => (isActive() ? void exec(job) : void (job.pending = true));
  setTimeout(tick, firstMs).unref();
  setInterval(tick, everyMs).unref();
}

/** Middleware: ghi nhận hoạt động; vừa hết vắng → chạy bù các tác vụ đã lỡ */
export function trackActivity(_req: Request, _res: Response, next: NextFunction) {
  const wasIdle = !isActive();
  lastActivity = Date.now();
  disconnected = false;
  if (wasIdle) for (const j of jobs) if (j.pending) setTimeout(() => void exec(j), 2_000).unref();
  next();
}

if (process.env.NODE_ENV !== 'test') {
  setInterval(() => {
    if (isActive() || disconnected || jobs.some((j) => j.busy)) return;
    disconnected = true;
    prisma.$disconnect().then(
      () => logger.info('Không có người dùng 10 phút — ngắt kết nối CSDL để Neon tạm ngủ'),
      () => undefined
    );
  }, 60_000).unref();
}
