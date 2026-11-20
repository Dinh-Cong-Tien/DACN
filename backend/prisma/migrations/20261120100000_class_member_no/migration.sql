-- Số thứ tự học viên trong lớp: mã học viên của lớp = mã lớp + STT (T203A1-01, T203A1-02…)
ALTER TABLE "class_members" ADD COLUMN "member_no" SMALLINT;

-- Học viên đang có: đánh số theo thứ tự vào lớp
UPDATE "class_members" m SET "member_no" = x.no
FROM (SELECT id, row_number() OVER (PARTITION BY class_id ORDER BY joined_at, created_at, id) AS no FROM "class_members") x
WHERE m.id = x.id;

ALTER TABLE "class_members" ALTER COLUMN "member_no" SET NOT NULL;
CREATE UNIQUE INDEX "class_members_class_id_member_no_key" ON "class_members"("class_id", "member_no");

-- Học viên mới vào lớp (mã mời, giáo viên thêm, seed) → STT kế tiếp của lớp; khoá theo lớp để 2 người vào cùng lúc không trùng số.
-- Rời lớp rồi vào lại: giữ bản ghi cũ nên giữ nguyên STT.
CREATE OR REPLACE FUNCTION class_members_assign_no() RETURNS trigger AS $$
BEGIN
  IF NEW.member_no IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('class_members:' || NEW.class_id::text));
    SELECT COALESCE(MAX(member_no), 0) + 1 INTO NEW.member_no FROM "class_members" WHERE class_id = NEW.class_id;
  END IF;
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER class_members_assign_no BEFORE INSERT ON "class_members" FOR EACH ROW EXECUTE FUNCTION class_members_assign_no();
