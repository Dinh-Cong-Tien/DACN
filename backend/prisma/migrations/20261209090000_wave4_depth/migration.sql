-- Đợt 4: chiều sâu nghiệp vụ (chỉ thêm cột, mọi cột cho phép NULL / có mặc định — app gốc dùng chung DB không bị ảnh hưởng)
-- 1) Độ phân biệt câu hỏi (tương quan điểm-nhị phân câu ↔ tổng điểm lượt, job hiệu chỉnh 6 giờ / lần)
ALTER TABLE questions ADD COLUMN IF NOT EXISTS discrimination NUMERIC(4, 3);
-- 2) Lý do bài vào hàng kiểm định: SAMPLE (lấy mẫu 10%) · AI_GAP (giáo viên lệch AI ≥ 1 điểm → người chấm thứ hai)
ALTER TABLE gradings ADD COLUMN IF NOT EXISTS review_reason VARCHAR(16);
-- 3) Sổ điểm của lớp: trọng số, trừ điểm nộp trễ, khoá sổ — {assignmentWeight, attendanceWeight, latePenaltyPct, latePenaltyMaxPct, lockedAt}
ALTER TABLE classes ADD COLUMN IF NOT EXISTS gradebook JSONB;
--    gia hạn riêng từng học viên
ALTER TABLE assignment_submissions ADD COLUMN IF NOT EXISTS extended_due_at TIMESTAMPTZ(6);
-- 4) Hạn xử lý khiếu nại / phúc khảo + mốc chuyển lên quản trị (NULL due_at = tính theo loại từ created_at)
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ(6);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ(6);
-- 5) XP trong ngày theo nguồn (giới hạn XP / nguồn / ngày)
ALTER TABLE daily_activities ADD COLUMN IF NOT EXISTS xp_sources JSONB NOT NULL DEFAULT '{}'::jsonb;
