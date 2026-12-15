/**
 * Đọc cấu hình hệ thống (system_settings) có cache ngắn — dùng ở luồng nóng (mọi request: bảo trì; đăng ký; quota…).
 * Admin lưu cấu hình → gọi invalidateSettings() để áp dụng ngay.
 */
import { prisma } from './prisma';

const TTL_MS = 30_000;
let cache: { at: number; map: Map<string, unknown> } | null = null;

async function all() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.map;
  const rows = await prisma.systemSetting.findMany({ where: { valueType: { not: 'JSON' } }, select: { key: true, value: true } });
  cache = { at: Date.now(), map: new Map(rows.map((r) => [r.key, r.value])) };
  return cache.map;
}

export const invalidateSettings = () => void (cache = null);

export async function settingBool(key: string, fallback: boolean) {
  const v = (await all()).get(key);
  return typeof v === 'boolean' ? v : v === 'true' ? true : v === 'false' ? false : fallback;
}

/** Số trong [min, max]; sai kiểu / ngoài khoảng → fallback */
export async function settingNum(key: string, fallback: number, min = -Infinity, max = Infinity) {
  const raw = (await all()).get(key);
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

export async function settingText(key: string, fallback: string) {
  const v = (await all()).get(key);
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
}

/** Cấu hình cũ không còn tác dụng (FSRS thay chu kỳ cố định, chuỗi dùng lượt bảo vệ, BXH theo tuần, chưa có gửi email, rate limit theo env) — ẩn khỏi trang Cấu hình */
export const RETIRED_SETTINGS = ['srs_intervals', 'streak_grace_hours', 'leaderboard_reset', 'require_email_verify', 'rate_limit_rpm'];
