/**
 * Giữ động lực học:
 *   - Bảo vệ chuỗi ngày học (streak freeze): lỡ đúng 1 ngày mà còn lượt bảo vệ → chuỗi vẫn tiếp tục.
 *     Mỗi khi chuỗi chạm mốc 7, 14, 21… được tặng 1 lượt, giữ tối đa 2. Lưu ở users.settings (streakFreezes, frozenDays) — không đổi schema.
 *   - Nhắc học buổi tối (19:00–21:59 giờ VN): học viên chưa học hôm nay mà có chuỗi ≥ 2 ngày sắp mất hoặc ≥ 10 thẻ đến hạn
 *     → 1 thông báo / ngày (type REVIEW, ref_type REMINDER). Bật bằng REMINDERS_ENABLED=true (DB dùng chung nên mặc định tắt);
 *     học viên tắt được bằng users.settings.studyReminders = false.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';

export const MAX_FREEZES = 2;
const DAY = 86400_000;
const shift = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Chuỗi ngày học sau khi học hôm nay (hàm thuần). last/today dạng YYYY-MM-DD giờ VN. */
export function nextStreak(s: { last: string | null; today: string; streak: number; freezes: number }) {
  if (s.last === s.today) return { streak: s.streak, freezes: s.freezes, frozeDay: null as string | null, earned: false };
  let streak: number;
  let freezes = s.freezes;
  let frozeDay: string | null = null;
  if (s.last === shift(s.today, -1)) streak = s.streak + 1;
  else if (s.last === shift(s.today, -2) && freezes > 0 && s.streak > 0) {
    // lỡ đúng hôm qua → dùng 1 lượt bảo vệ, chuỗi vẫn tiếp tục (ngày lỡ không cộng vào chuỗi)
    streak = s.streak + 1;
    freezes -= 1;
    frozeDay = shift(s.today, -1);
  } else streak = 1;
  const earned = streak > 0 && streak % 7 === 0 && freezes < MAX_FREEZES;
  if (earned) freezes += 1;
  return { streak, freezes, frozeDay, earned };
}

/** Chuỗi còn hiệu lực để hiển thị: học hôm nay / hôm qua, hoặc lỡ đúng hôm qua mà còn lượt bảo vệ; còn lại = 0 (đã đứt) */
export function liveStreak(s: { last: string | null; today: string; streak: number; freezes: number }) {
  if (!s.last) return 0;
  if (s.last === s.today || s.last === shift(s.today, -1)) return s.streak;
  return s.last === shift(s.today, -2) && s.freezes > 0 ? s.streak : 0;
}

/** Chuỗi hiển thị của một user (mọi màn: hồ sơ, Tiến độ, bảng xếp hạng, giáo viên, trưởng bộ môn) — nguồn duy nhất */
export function streakOf(u: { streakCurrent: number; lastStudyDate: Date | null; settings?: unknown }) {
  const vn = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  return liveStreak({ last: u.lastStudyDate ? vn(u.lastStudyDate) : null, today: vn(new Date()), streak: u.streakCurrent, freezes: Number((u.settings as { streakFreezes?: number } | null)?.streakFreezes ?? 0) });
}

// ---------------- Nhắc học buổi tối ----------------
const vnHour = () => (new Date().getUTCHours() + 7) % 24;
const vnToday = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export async function sendStudyReminders() {
  const h = vnHour();
  if (h < 19 || h > 21) return 0;
  const today = vnToday();
  const startUtc = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 3600_000);
  // học viên học trong 14 ngày gần đây nhưng chưa học hôm nay, chưa được nhắc hôm nay, không tắt nhắc
  const rows = await prisma.$queryRaw<{ id: string; streak: number; last: Date | null; due: bigint }[]>`
    SELECT u.id::text, u.streak_current AS streak, u.last_study_date AS last,
           (SELECT count(*) FROM srs_cards c LEFT JOIN mistake_entries m ON m.id = c.mistake_id
            WHERE c.user_id = u.id AND c.status <> 'SUSPENDED' AND c.next_review_at <= now() AND (c.mistake_id IS NULL OR NOT m.is_resolved))
           + (SELECT count(*) FROM course_card_progress p WHERE p.user_id = u.id AND p.state > 0 AND p.due_at <= now()) AS due
    FROM users u
    WHERE u.role = 'STUDENT' AND u.deleted_at IS NULL AND u.status = 'ACTIVE'
      AND u.last_study_date >= ${shift(today, -14)}::date AND u.last_study_date < ${today}::date
      AND coalesce((u.settings->>'studyReminders')::boolean, true)
      AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.ref_type IN ('REMINDER', 'PLAN_NUDGE') AND n.created_at >= ${startUtc})
    LIMIT 500`;
  const data = rows
    .map((r) => {
      const keep = r.last && r.last.toISOString().slice(0, 10) === shift(today, -1) && r.streak >= 2;
      const due = Number(r.due);
      if (!keep && due < 10) return null;
      return {
        userId: r.id,
        type: 'REVIEW' as const,
        title: keep ? `Giữ chuỗi ${r.streak} ngày học` : `${due} thẻ đến hạn ôn`,
        message: keep ? `Hôm nay bạn chưa học — 10 phút ôn thẻ${due ? ` (${due} thẻ đến hạn)` : ''} là đủ giữ chuỗi.` : 'Ôn đúng hạn giữ trí nhớ với ít thời gian nhất. Mở kế hoạch hôm nay để bắt đầu.',
        link: due ? '/app/review' : '/app/dashboard',
        refType: 'REMINDER',
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  if (data.length) await prisma.notification.createMany({ data });
  return data.length;
}

export function startStudyReminders() {
  if (process.env.REMINDERS_ENABLED !== 'true' || process.env.NODE_ENV === 'test') return;
  const tick = () => void sendStudyReminders().then((n) => n && logger.info({ n }, 'study reminders sent')).catch((e) => logger.error({ err: e }, 'study reminders'));
  setTimeout(tick, 15_000).unref();
  setInterval(tick, 30 * 60_000).unref();
}
