-- Xác thực 2 lớp (TOTP, RFC 6238) — bật tuỳ chọn; secret lưu mã hoá AES-256-GCM (khoá dẫn xuất từ JWT_SECRET)
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret varchar(200);
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled_at timestamptz(6);
-- bước thời gian (30 s) của mã đã dùng gần nhất → không dùng lại cùng một mã
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_last_step bigint;
