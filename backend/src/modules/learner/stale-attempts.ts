/**
 * Phiên tự luyện bị bỏ dở (đóng tab, mất mạng, chuyển trang giữa chừng) — trước đây chỉ ghi phút học / câu sai khi bấm nộp,
 * nên học 15/20 câu rồi thoát = 0 phút và kế hoạch về đích tưởng học viên chưa học.
 *  1. Tự chốt: phiên luyện Part / drill KHÔNG gắn đề (không phải bài giao / đề thi thử / bài trong bài học) có ≥ 1 câu đã trả lời, im lặng ≥ 30 phút.
 *     Đề thi thử làm ở chế độ luyện tập (PRACTICE, có test_id) được giữ để "Tiếp tục" — không tự chốt.
 *     → chấm các câu đã làm (câu chưa làm tính là bỏ trống), ghi lỗi sai, ghi phút học VÀO NGÀY ĐÃ HỌC.
 *     Thời gian học = thời gian làm từng câu (mỗi câu tối đa 3 phút — để tab mở rồi đi chỗ khác không bị tính),
 *     không vượt thời gian từ lúc mở phiên tới câu cuối.
 *  2. Dọn: lượt không có câu nào được trả lời, quá 24 giờ (đề full quá 7 ngày) → ABANDONED.
 * Chạy nền 10 phút / lần; mỗi lượt chốt trong transaction riêng, lượt đã được nộp giữa chừng (2 tab) thì bỏ qua.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { finalizeAttempt } from './attempts';

export const STALE_IDLE_MIN = 30;
const PER_ANSWER_CAP_SEC = 180;
const SELF_MODES = ['PART_SESSION', 'DRILL'];

/**
 * Thời gian học tính cho phiên bỏ dở (giây) — hàm thuần, test được.
 * Ưu tiên thời gian học thực client đã tự lưu (tab hiển thị + có thao tác; ≤ 3 phút × số câu đã làm);
 * client cũ không gửi → tổng thời gian làm từng câu (mỗi câu ≤ 3 phút); không có nốt → ~40 giây / câu.
 * Luôn ≤ khoảng từ lúc mở phiên tới lần lưu cuối.
 */
export function staleStudySeconds(i: { answerMs: number[]; savedSec: number; startedAt: Date; lastAnsweredAt: Date }): number {
  const n = i.answerMs.length;
  const cap = n * PER_ANSWER_CAP_SEC;
  const perAnswer = i.answerMs.reduce((a, ms) => a + Math.min(PER_ANSWER_CAP_SEC, Math.max(0, Number(ms) || 0) / 1000), 0);
  const est = i.savedSec > 0 ? Math.min(i.savedSec, cap) : perAnswer > 0 ? perAnswer : n * 40;
  const span = (i.lastAnsweredAt.getTime() - i.startedAt.getTime()) / 1000;
  return Math.round(span > 0 ? Math.min(est, span) : est);
}

export async function finalizeStaleAttempts(now = new Date(), onlyUserIds?: string[]) {
  const idleBefore = new Date(now.getTime() - STALE_IDLE_MIN * 60_000);
  const rows = await prisma.$queryRaw<{ id: string; user_id: string; last: Date; ms: number[] }[]>`
    SELECT a.id::text AS id, a.user_id::text AS user_id, max(aa.answered_at) AS last, array_agg(aa.time_spent_ms) AS ms
    FROM exam_attempts a JOIN attempt_answers aa ON aa.attempt_id = a.id
    WHERE a.status = 'IN_PROGRESS' AND a.mode::text = ANY(${SELF_MODES}::text[]) AND a.test_id IS NULL AND a.assignment_id IS NULL AND a.lesson_id IS NULL
      AND a.purpose = 'SELF' AND aa.selected IS NOT NULL AND aa.answered_at IS NOT NULL
      AND (${onlyUserIds ?? null}::uuid[] IS NULL OR a.user_id = ANY(${onlyUserIds ?? null}::uuid[]))
    GROUP BY a.id
    HAVING greatest(max(aa.answered_at), COALESCE(a.last_saved_at, a.started_at)) < ${idleBefore}
    ORDER BY max(aa.answered_at)
    LIMIT 100`;
  let finalized = 0;
  for (const r of rows) {
    try {
      const at = await prisma.examAttempt.findUnique({ where: { id: r.id } });
      if (!at || at.status !== 'IN_PROGRESS') continue;
      const timeSpentSec = staleStudySeconds({ answerMs: r.ms.map(Number), savedSec: at.timeSpentSec, startedAt: at.startedAt, lastAnsweredAt: r.last });
      await finalizeAttempt(at, r.user_id, { answers: [], timeSpentSec }, { auto: true, studiedAt: r.last });
      finalized++;
    } catch (e) {
      // 2 tab / người dùng vừa bấm nộp → ALREADY_SUBMITTED: bỏ qua
      if ((e as { code?: string }).code !== 'ALREADY_SUBMITTED') logger.error({ err: e, id: r.id }, 'finalize stale attempt');
    }
  }
  // lượt trống: không còn ý nghĩa giữ IN_PROGRESS (chặn "làm tiếp" sai, làm bẩn thống kê)
  const abandoned = await prisma.$executeRaw`
    UPDATE exam_attempts a SET status = 'ABANDONED', updated_at = now()
    WHERE a.status = 'IN_PROGRESS' AND a.purpose <> 'PLACEMENT'
      AND (${onlyUserIds ?? null}::uuid[] IS NULL OR a.user_id = ANY(${onlyUserIds ?? null}::uuid[]))
      AND COALESCE(a.last_saved_at, a.started_at) < ${now}::timestamptz - (CASE WHEN a.mode = 'FULL' THEN interval '7 days' ELSE interval '24 hours' END)
      AND NOT EXISTS (SELECT 1 FROM attempt_answers aa WHERE aa.attempt_id = a.id AND (aa.selected IS NOT NULL OR aa.text_answer IS NOT NULL OR aa.audio_url IS NOT NULL))`;
  return { finalized, abandoned };
}

export function startStaleAttemptJob() {
  if (process.env.NODE_ENV === 'test' || process.env.STALE_ATTEMPTS_ENABLED === 'false') return;
  let busy = false;
  const tick = () => {
    if (busy) return;
    busy = true;
    finalizeStaleAttempts()
      .then((r) => (r.finalized || r.abandoned) && logger.info(r, 'stale attempts'))
      .catch((e) => logger.error({ err: e }, 'stale attempts'))
      .finally(() => (busy = false));
  };
  setTimeout(tick, 45_000).unref();
  setInterval(tick, 10 * 60_000).unref();
}
