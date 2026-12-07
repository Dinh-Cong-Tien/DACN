/**
 * (5) Nhắc việc + báo cáo tuần của kế hoạch về đích (chạy nền, quét mỗi 15 phút).
 *   - Nhắc buổi tối (từ 19:00 giờ VN, ngày học): học < 50% phút kế hoạch hôm nay VÀ (đang chậm / khó kịp / chưa học phút nào)
 *     → 1 thông báo / ngày, nêu số phút còn thiếu + hệ quả nếu bỏ.
 *   - Báo cáo tuần (thứ Hai từ 07:00): tuần trước kế hoạch / thực tế, tiến độ khối lượng, mốc kiểm tra, phút/buổi tuần này.
 * Chống gửi trùng (nhiều tiến trình / khởi động lại): mốc ngày đã gửi lưu ở users.settings, ghi bằng UPDATE có điều kiện.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { buildToday } from './today';
import { vnDateStr, vnWeekStart } from './learner.shared';

const VN_HOUR = () => new Date(Date.now() + 7 * 3600_000).getUTCHours();
const dmy = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;

/** Nhận lượt gửi nguyên tử: chỉ 1 tiến trình đặt được mốc `key` = `stamp` cho user */
async function claim(userId: string, key: 'planNudgeDate' | 'planWeeklyDate', stamp: string): Promise<boolean> {
  const n = await prisma.$executeRaw`
    UPDATE users SET settings = jsonb_set(COALESCE(settings, '{}'::jsonb), ARRAY[${key}]::text[], to_jsonb(${stamp}::text))
    WHERE id = ${userId}::uuid AND COALESCE(settings->>${key}, '') <> ${stamp}`;
  return n > 0;
}

/** Học viên có kế hoạch về đích (mục tiêu đang dùng có ngày thi chưa qua), chưa nhận thông báo loại này ở mốc `stamp`,
 *  không tắt nhắc học (settings.studyReminders = false) */
async function plannedStudents(key: 'planNudgeDate' | 'planWeeklyDate', stamp: string, onlyUserIds?: string[]) {
  const today = new Date(`${vnDateStr()}T00:00:00.000Z`);
  const rows = await prisma.learningGoal.findMany({
    where: { isActive: true, targetDate: { gte: today }, ...(onlyUserIds ? { userId: { in: onlyUserIds } } : {}), user: { deletedAt: null, status: 'ACTIVE', role: 'STUDENT' } },
    select: { userId: true, user: { select: { settings: true } } },
    take: 500,
  });
  return rows.filter((r) => {
    const st = (r.user.settings ?? {}) as Record<string, unknown>;
    return st[key] !== stamp && st.studyReminders !== false;
  });
}

/** onlyUserIds: giới hạn tập học viên (dùng cho kiểm thử) */
export async function runEveningNudges(now = new Date(), onlyUserIds?: string[]) {
  const today = vnDateStr(now);
  const startUtc = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 3600_000);
  let sent = 0;
  for (const { userId } of await plannedStudents('planNudgeDate', today, onlyUserIds)) {
    // đã nhận nhắc học chung (motivation.ts) hôm nay → không nhắc thêm
    if (await prisma.notification.count({ where: { userId, refType: { in: ['REMINDER', 'PLAN_NUDGE'] }, createdAt: { gte: startUtc } } })) continue;
    const t = await buildToday(userId).catch(() => null);
    const p = t?.budget?.plan;
    if (!t || !p || t.restDay) continue;
    const done = p.todayEffective;
    const behind = p.status === 'CATCH_UP' || p.status === 'AT_RISK';
    if (done >= t.minutesGoal * 0.5 || !(behind || done === 0)) continue;
    if (!(await claim(userId, 'planNudgeDate', today))) continue;
    const left = Math.max(5, Math.round(t.minutesGoal - done));
    await prisma.notification.create({
      data: {
        userId,
        type: 'REVIEW',
        title: done === 0 ? `Hôm nay bạn chưa học — còn ${left} phút theo kế hoạch` : `Còn ${left} phút để xong kế hoạch hôm nay`,
        message:
          `Mục tiêu ${p.targetLabel} (thi ${dmy(p.targetDate)}): đã xong ${p.progressPct}% khối lượng, thời gian đã qua ${p.expectedPct}%.` +
          (behind ? ` Bỏ buổi hôm nay thì các buổi sau phải học khoảng ${Math.ceil((p.remainingMinutes) / Math.max(1, p.studyDaysLeft - 1))} phút/buổi.` : ''),
        link: '/app',
        refType: 'PLAN_NUDGE',
      },
    });
    sent++;
  }
  return sent;
}

export async function runWeeklyReports(now = new Date(), onlyUserIds?: string[]) {
  const week = vnDateStr(vnWeekStart(now));
  let sent = 0;
  for (const { userId } of await plannedStudents('planWeeklyDate', week, onlyUserIds)) {
    const t = await buildToday(userId).catch(() => null);
    const p = t?.budget?.plan;
    const w = t?.lastWeek;
    if (!t || !p || !w) continue;
    if (!(await claim(userId, 'planWeeklyDate', week))) continue;
    const verdict = w.pct >= 100 ? 'vượt kế hoạch' : w.pct >= 85 ? 'gần đủ kế hoạch' : w.pct >= 50 ? 'thiếu khá nhiều' : 'thiếu nhiều';
    const c = p.checkpoint;
    const cp = !c.next ? '' : c.due ? ` Đã đến hạn ${c.final ? 'tổng duyệt' : 'mốc kiểm tra'} ${c.index}/${c.total}${c.overdueDays ? ` (trễ ${c.overdueDays} ngày)` : ''} — làm 1 đề full để kế hoạch cập nhật theo điểm thật.` : ` ${c.final ? 'Tổng duyệt' : 'Mốc kiểm tra'} tiếp theo: ${dmy(c.next)}.`;
    const need =
      p.status === 'AT_RISK'
        ? `Để kịp cần ${p.neededPerDay} phút/buổi — vượt mức tối đa ${p.cap} phút; ${p.reachableScore ? `giữ ngày thi thì khả thi khoảng ${p.reachableScore}` : 'nên cân nhắc'}${p.suggestDate ? `, hoặc lùi ngày thi tới khoảng ${dmy(p.suggestDate)}` : ''}.`
        : `Tuần này cần khoảng ${p.neededPerDay} phút/buổi.`;
    await prisma.notification.create({
      data: {
        userId,
        type: 'REVIEW',
        title: `Báo cáo tuần ${dmy(w.from)}–${dmy(w.to)}: ${w.pct}% kế hoạch`,
        message:
          `Tuần trước bạn học ${w.effective}/${w.planned} phút hiệu quả (${verdict}), ${w.activeDays}/${w.studyDays} buổi. ` +
          `Mục tiêu ${p.targetLabel}: đã xong ${p.progressPct}% khối lượng, thời gian đã qua ${p.expectedPct}%. ` +
          `${need}${cp}`,
        link: '/app',
        refType: 'PLAN_WEEKLY',
      },
    });
    sent++;
  }
  return sent;
}

/** Bật mặc định; tắt bằng PLAN_JOBS_ENABLED=false */
export function startPlanJobs() {
  if (process.env.NODE_ENV === 'test' || process.env.PLAN_JOBS_ENABLED === 'false') return;
  let busy = false;
  const tick = () => {
    if (busy) return;
    busy = true;
    void (async () => {
      const h = VN_HOUR();
      const dow = new Date(Date.now() + 7 * 3600_000).getUTCDay(); // 1 = thứ Hai
      if (dow === 1 && h >= 7) await runWeeklyReports();
      // cùng khung giờ nhắc học chung (19–21h); nhắc theo kế hoạch chạy trước nên được ưu tiên
      if (h >= 19 && h <= 21) await runEveningNudges();
    })()
      .catch((e) => logger.error({ err: e }, 'plan jobs'))
      .finally(() => (busy = false));
  };
  setTimeout(tick, 30_000).unref();
  setInterval(tick, 15 * 60_000).unref();
}
