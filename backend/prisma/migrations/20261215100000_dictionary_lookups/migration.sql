-- Lượt tra từ theo ngày (giờ VN) — giới hạn DICTIONARY của gói (Miễn phí: 50 từ khác nhau / ngày). Tra lại cùng từ không tốn lượt.
CREATE TABLE IF NOT EXISTS dictionary_lookups (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day date NOT NULL,
  terms text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
