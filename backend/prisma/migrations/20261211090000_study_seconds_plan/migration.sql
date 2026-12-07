-- Thời gian học theo nguồn (giây) — tính "phút hiệu quả" có trọng số (luyện đề > bài giảng > lật thẻ) cho kế hoạch về đích.
-- Thẻ ôn / quiz không gửi phút → ước theo số thẻ / số câu.
ALTER TABLE daily_activities ADD COLUMN IF NOT EXISTS study_seconds jsonb NOT NULL DEFAULT '{}'::jsonb;
-- Số phút kế hoạch giao cho ngày đó (ảnh chụp lúc mở Kế hoạch hôm nay) — đối chiếu kế hoạch / thực tế, báo cáo tuần.
ALTER TABLE daily_activities ADD COLUMN IF NOT EXISTS plan_minutes smallint;
