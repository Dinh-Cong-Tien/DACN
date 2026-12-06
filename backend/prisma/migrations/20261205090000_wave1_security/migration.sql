-- Đợt 1 bảo mật — CHỈ THÊM cột (không đổi / xoá dữ liệu cũ, app gốc dùng chung DB không bị ảnh hưởng)

-- Mã mời vào lớp tách khỏi mã lớp: mã lớp thuộc khoá = tên lớp (T201A1, T202A1…) nên đoán được.
-- Lớp không thuộc khoá vốn đã có mã ngẫu nhiên (ORB-xxxx) → giữ nguyên làm mã mời để mã đã gửi học viên vẫn dùng được.
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "join_code" VARCHAR(16);
UPDATE "classes" SET "join_code" = "code" WHERE "join_code" IS NULL AND "course_id" IS NULL;
UPDATE "classes" SET "join_code" = upper(substr(md5(random()::text || "id"::text || clock_timestamp()::text), 1, 8)) WHERE "join_code" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "classes_join_code_key" ON "classes"("join_code");

-- Mật khẩu tạm do quản trị viên cấp / đặt lại → bắt đổi ở lần đăng nhập kế tiếp
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "must_change_password" BOOLEAN NOT NULL DEFAULT false;
