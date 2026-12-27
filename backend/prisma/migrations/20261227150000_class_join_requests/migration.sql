-- Vào lớp có duyệt: mã mời / "Xin vào lớp" tạo yêu cầu, giáo viên duyệt mới thành thành viên (class_members)
CREATE TABLE "class_join_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "class_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "status" VARCHAR(10) NOT NULL DEFAULT 'PENDING',
  "via" VARCHAR(8) NOT NULL DEFAULT 'CODE',
  "note" VARCHAR(500),
  "reason" VARCHAR(500),
  "decided_by_id" UUID,
  "decided_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "class_join_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "class_join_requests_status_check" CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  CONSTRAINT "class_join_requests_via_check" CHECK ("via" IN ('CODE', 'BROWSE')),
  CONSTRAINT "class_join_requests_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "class_join_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "class_join_requests_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
-- mỗi học viên chỉ có 1 yêu cầu đang chờ cho mỗi lớp
CREATE UNIQUE INDEX "class_join_requests_one_pending" ON "class_join_requests" ("class_id", "student_id") WHERE "status" = 'PENDING';
CREATE INDEX "class_join_requests_class_status_idx" ON "class_join_requests" ("class_id", "status");
CREATE INDEX "class_join_requests_student_idx" ON "class_join_requests" ("student_id");
