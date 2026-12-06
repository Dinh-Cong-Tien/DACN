/**
 * Hiệu chỉnh độ khó câu hỏi từ kết quả làm bài thật (6 giờ / lần):
 *  - correct_rate, calibrated_n, exposure_count = số lượt trả lời (không tính bỏ trống) ở PHIÊN BẢN hiện tại của câu
 *    (hiệu đính đáp án → đếm lại từ đầu)
 *  - irt_b = logit làm trơn ln((sai + 0,5) / (đúng + 0,5)), kẹp ±3 — chỉ ghi khi đủ MIN_N lượt (chưa đủ giữ ước lượng ban đầu)
 *  - discrimination = point-biserial giữa đúng/sai câu và điểm PHẦN CÒN LẠI của lượt (tỉ lệ đúng các câu khác, lượt ≥ 5 câu chấm được),
 *    cùng điều kiện phiên bản; < MIN_N lượt → NULL (hiệu đính đáp án làm số lượt về 0 → tự về NULL ở lần chạy sau)
 * Raw SQL chỉ đổi cột thống kê → không kích trigger phiên bản (so stem/đáp án), không đổi nội dung câu.
 */
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';

export const CALIBRATION_MIN_N = 20;

export async function calibrateQuestions(minN = CALIBRATION_MIN_N) {
  const n = await calibrateDifficulty(minN);
  await calibrateDiscrimination(minN);
  return n;
}

export async function calibrateDiscrimination(minN = CALIBRATION_MIN_N) {
  return prisma.$executeRaw`
    WITH a AS (
      SELECT a.attempt_id, a.question_id, a.is_correct::int AS x
      FROM attempt_answers a
      JOIN exam_attempts e ON e.id = a.attempt_id
      JOIN questions q ON q.id = a.question_id
      WHERE a.is_correct IS NOT NULL AND a.selected IS NOT NULL
        AND e.status IN ('COMPLETED', 'GRADING') AND a.question_version = q.version),
    t AS (SELECT attempt_id, sum(x) AS tot, count(*) AS cnt FROM a GROUP BY attempt_id HAVING count(*) >= 5),
    d AS (
      SELECT a.question_id, corr(a.x::float8, ((t.tot - a.x)::float8 / (t.cnt - 1))) AS r
      FROM a JOIN t USING (attempt_id)
      GROUP BY a.question_id HAVING count(*) >= ${minN})
    UPDATE questions q SET discrimination = CASE WHEN d.r IS NULL THEN NULL ELSE round(GREATEST(-1, LEAST(1, d.r))::numeric, 3) END
    FROM questions q2 LEFT JOIN d ON d.question_id = q2.id
    WHERE q.id = q2.id
      AND (d.question_id IS NOT NULL OR q2.discrimination IS NOT NULL)
      AND q.discrimination IS DISTINCT FROM (CASE WHEN d.r IS NULL THEN NULL ELSE round(GREATEST(-1, LEAST(1, d.r))::numeric, 3) END)`;
}

async function calibrateDifficulty(minN: number) {
  return prisma.$executeRaw`
    WITH s AS (
      SELECT a.question_id, count(*)::int AS n, count(*) FILTER (WHERE a.is_correct)::int AS c
      FROM attempt_answers a
      JOIN exam_attempts e ON e.id = a.attempt_id
      JOIN questions q ON q.id = a.question_id
      WHERE a.is_correct IS NOT NULL AND a.selected IS NOT NULL
        AND e.status IN ('COMPLETED', 'GRADING') AND a.question_version = q.version
      GROUP BY a.question_id)
    UPDATE questions q SET
      correct_rate = round(s.c::numeric / s.n, 3),
      calibrated_n = s.n,
      exposure_count = GREATEST(q.exposure_count, s.n),
      irt_b = CASE WHEN s.n >= ${minN} THEN round(GREATEST(-3, LEAST(3, ln((s.n - s.c + 0.5) / (s.c + 0.5))))::numeric, 3) ELSE q.irt_b END
    FROM s
    WHERE s.question_id = q.id AND q.calibrated_n IS DISTINCT FROM s.n`;
}

export function startQuestionCalibration() {
  if (process.env.NODE_ENV === 'test') return;
  const tick = () =>
    void calibrateQuestions()
      .then((n) => n && logger.info({ n }, 'question calibration'))
      .catch((e) => logger.error({ err: e }, 'question calibration'));
  setTimeout(tick, 60_000).unref();
  setInterval(tick, 6 * 3600_000).unref();
}
