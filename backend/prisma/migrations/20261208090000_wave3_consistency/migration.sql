-- Đợt 3: sổ lỗi sai gỡ theo dữ liệu thật
--   correct_streak / last_correct_at: số lần làm lại ĐÚNG liên tiếp (cách nhau ≥ 20 giờ); đủ 2 → tự gỡ
--   resolved_by: RETRY (làm lại đúng) · REVIEW (ôn thẻ thuộc) · KEY_FIX (hiệu đính đáp án) · USER (tự bấm "Đã hiểu"); NULL = dữ liệu cũ
ALTER TABLE mistake_entries ADD COLUMN IF NOT EXISTS correct_streak SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE mistake_entries ADD COLUMN IF NOT EXISTS last_correct_at TIMESTAMPTZ(6);
ALTER TABLE mistake_entries ADD COLUMN IF NOT EXISTS resolved_by VARCHAR(8);
