-- Mã khoá học: mỗi khoá một mã riêng theo mục (TOEIC-01, TOEIC-02, VSTEP-01, THPT-01; khoá chưa xếp mục: KH-01)
ALTER TABLE "courses" ADD COLUMN "code" VARCHAR(16);

-- Khoá đang có: đánh số theo thứ tự trong mục (track_order, ngày tạo); khoá đã xoá không cấp mã
UPDATE "courses" c SET "code" = x.code
FROM (
  SELECT id, COALESCE(track::text, 'KH') || '-' || lpad(row_number() OVER (PARTITION BY track ORDER BY track_order, created_at)::text, 2, '0') AS code
  FROM "courses" WHERE deleted_at IS NULL
) x
WHERE c.id = x.id;

CREATE UNIQUE INDEX "courses_code_key" ON "courses"("code");

-- Khoá mới (admin tạo, seed) không truyền mã → tự cấp mã kế tiếp trong mục
CREATE OR REPLACE FUNCTION courses_assign_code() RETURNS trigger AS $$
DECLARE
  p text := COALESCE(NEW.track::text, 'KH');
  n int;
BEGIN
  IF NEW.code IS NOT NULL AND NEW.code <> '' THEN
    RETURN NEW;
  END IF;
  SELECT COALESCE(MAX(substring(code FROM '-(\d+)$')::int), 0) + 1 INTO n FROM "courses" WHERE code ~ ('^' || p || '-\d+$');
  NEW.code := p || '-' || lpad(n::text, 2, '0');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER courses_assign_code BEFORE INSERT ON "courses" FOR EACH ROW EXECUTE FUNCTION courses_assign_code();
