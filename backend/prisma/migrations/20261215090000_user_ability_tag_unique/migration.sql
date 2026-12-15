-- Độ thành thạo theo chủ điểm (tag): mỗi học viên một dòng / tag → upsert khi chấm câu (bài thi, luyện tập, bài tập ngữ pháp).
CREATE UNIQUE INDEX IF NOT EXISTS user_abilities_user_id_tag_id_key ON user_abilities (user_id, tag_id);
