-- Wave 4: lộ trình điều chỉnh hằng tuần theo mức thành thạo (additive)
ALTER TABLE learning_paths ADD COLUMN IF NOT EXISTS replanned_at timestamptz;
ALTER TABLE learning_paths ADD COLUMN IF NOT EXISTS replan_notes jsonb;
