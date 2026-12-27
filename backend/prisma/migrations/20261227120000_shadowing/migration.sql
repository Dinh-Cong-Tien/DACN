-- Nghe & shadowing: video YouTube học viên tự thêm (AI chép phụ đề theo câu) + tiến độ nói theo từng video. Chỉ THÊM bảng mới.
CREATE TABLE IF NOT EXISTS shadow_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  youtube_id varchar(11) NOT NULL,
  title text NOT NULL,
  channel text,
  duration_sec integer,
  level varchar(4),
  segments jsonb NOT NULL DEFAULT '[]',
  status varchar(12) NOT NULL DEFAULT 'PROCESSING',
  error text,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT shadow_videos_owner_youtube_key UNIQUE (owner_id, youtube_id)
);

-- video_id: id bài nghe trong kho (passages) hoặc id shadow_videos — không FK vì trỏ 2 bảng
CREATE TABLE IF NOT EXISTS shadow_progress (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id uuid NOT NULL,
  done jsonb NOT NULL DEFAULT '[]',
  scores jsonb NOT NULL DEFAULT '{}',
  last_index integer NOT NULL DEFAULT 0,
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, video_id)
);
