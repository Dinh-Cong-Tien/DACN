-- Từ riêng của học viên (created_by_id) không được đụng nhau: 2 học viên cùng tự thêm cùng 1 từ trước đây bị 409.
-- Tạo chỉ mục mới (thêm created_by_id) trước rồi mới bỏ chỉ mục cũ.
CREATE UNIQUE INDEX IF NOT EXISTS words_topic_head_pos_owner_uq ON words (topic_id, headword, pos, created_by_id) NULLS NOT DISTINCT;
DROP INDEX IF EXISTS words_topic_head_pos_uq;
