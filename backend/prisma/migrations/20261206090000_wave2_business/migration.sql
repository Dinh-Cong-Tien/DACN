-- Đợt 2 (nghiệp vụ): chỉ THÊM cột / bảng / trigger — DB dùng chung với bản gốc, không đổi / xoá cột cũ.

-- 1) VSTEP tự luyện: điểm TẠM do AI chấm phần Viết/Nói (không ghi vào score_total → thống kê không lẫn điểm tạm)
ALTER TABLE exam_attempts ADD COLUMN IF NOT EXISTS provisional_scores JSONB;

-- 2) Bài giao: dấu nộp trễ không mất khi GRADED; mốc đã kích hoạt (tạo bài nộp + thông báo) theo giờ mở
ALTER TABLE assignment_submissions ADD COLUMN IF NOT EXISTS is_late BOOLEAN NOT NULL DEFAULT false;
UPDATE assignment_submissions s SET is_late = true FROM assignments a
 WHERE a.id = s.assignment_id AND a.due_at IS NOT NULL AND s.submitted_at IS NOT NULL AND s.submitted_at > a.due_at AND s.is_late = false;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ;
-- bài đã giao trước đây coi như đã kích hoạt (không gửi lại thông báo cũ)
UPDATE assignments SET notified_at = COALESCE(open_at, created_at) WHERE notified_at IS NULL AND status IN ('OPEN', 'CLOSED');
CREATE INDEX IF NOT EXISTS assignments_pending_open_idx ON assignments (open_at) WHERE notified_at IS NULL AND status = 'OPEN' AND deleted_at IS NULL;

-- 3) Đáp án đúng TẠI LÚC CHẤM của từng câu trắc nghiệm (sửa đáp án sau này không đổi kết quả cũ)
ALTER TABLE attempt_answers ADD COLUMN IF NOT EXISTS correct_snapshot JSONB;

-- Câu đã có người làm (kể cả câu chỉ dùng luyện Part / bài giao) → sửa nội dung cũng lưu phiên bản cũ + tăng version.
-- Không đổi status (khác questions_versioning cho câu trong đề PUBLISHED). Chạy sau questions_versioning (thứ tự tên),
-- điều kiện NEW.version = OLD.version → không tăng 2 lần.
CREATE OR REPLACE FUNCTION questions_versioning_attempted() RETURNS trigger AS $$
BEGIN
  IF NEW.version = OLD.version
     AND (NEW.stem, NEW.options, NEW.correct_answer, NEW.explanation_md)
         IS DISTINCT FROM (OLD.stem, OLD.options, OLD.correct_answer, OLD.explanation_md)
     AND EXISTS (SELECT 1 FROM attempt_answers a WHERE a.question_id = OLD.id) THEN
    INSERT INTO question_versions (question_id, version, snapshot, changed_by_id)
    VALUES (OLD.id, OLD.version, jsonb_build_object('stem', OLD.stem, 'options', OLD.options,
            'correctAnswer', OLD.correct_answer, 'explanationMd', OLD.explanation_md), NEW.author_id)
    ON CONFLICT (question_id, version) DO NOTHING;
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS questions_versioning_attempted ON questions;
CREATE TRIGGER questions_versioning_attempted BEFORE UPDATE ON questions
  FOR EACH ROW EXECUTE FUNCTION questions_versioning_attempted();

-- 4) Đề xuất sửa video / đề kiểm tra / phụ đề của bài học khoá dùng chung (giáo viên đề xuất, trưởng bộ môn duyệt)
CREATE TABLE IF NOT EXISTS lesson_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE ON UPDATE CASCADE,
  kind VARCHAR(12) NOT NULL CHECK (kind IN ('VIDEO', 'TEST', 'TRANSCRIPT')),
  payload JSONB NOT NULL,
  status "content_status" NOT NULL DEFAULT 'PENDING_REVIEW',
  author_id UUID REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  reviewed_by_id UUID REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  review_note TEXT,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ(6)
);
CREATE INDEX IF NOT EXISTS lesson_change_requests_lesson_id_status_idx ON lesson_change_requests (lesson_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS lesson_change_requests_one_pending ON lesson_change_requests (lesson_id, kind, author_id)
  WHERE status = 'PENDING_REVIEW' AND deleted_at IS NULL;
DROP TRIGGER IF EXISTS lesson_change_requests_reviewer_role ON lesson_change_requests;
CREATE TRIGGER lesson_change_requests_reviewer_role BEFORE INSERT OR UPDATE OF reviewed_by_id ON lesson_change_requests
  FOR EACH ROW EXECUTE FUNCTION check_user_role('reviewed_by_id', 'HEAD_TEACHER,ADMIN');
