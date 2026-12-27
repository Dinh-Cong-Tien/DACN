-- Từ điển đầy đủ (cache nội dung đã làm giàu theo từ) + lượt xem khoá học (gợi ý khoá). Chỉ THÊM, không sửa bảng cũ.
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

CREATE TABLE IF NOT EXISTS dict_entries (
  headword varchar(80) PRIMARY KEY,
  data jsonb NOT NULL,
  image_url text,
  image_credit jsonb,
  status varchar(10) NOT NULL DEFAULT 'READY',
  source varchar(60) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS course_views (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  view_count integer NOT NULL DEFAULT 1,
  last_viewed_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS course_views_course_id_idx ON course_views(course_id);

-- Tra gần đúng theo cách đọc ("fone" → phone, "acomodate" → accommodate)
CREATE INDEX IF NOT EXISTS words_dmetaphone_idx ON words (dmetaphone(lower(headword))) WHERE created_by_id IS NULL;
