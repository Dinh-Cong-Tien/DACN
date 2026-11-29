-- FSRS cho thẻ ôn SRS (sổ từ + câu sai): độ ổn định (ngày), độ khó (1–10), trạng thái (0 mới · 1 đang học · 2 ôn · 3 học lại).
-- Thẻ cũ để NULL → lần ôn tới khởi tạo từ dữ liệu SM-2 hiện có (interval, lapses). Chỉ thêm cột, không đổi dữ liệu cũ.
ALTER TABLE "srs_cards" ADD COLUMN IF NOT EXISTS "fsrs_stability" DOUBLE PRECISION;
ALTER TABLE "srs_cards" ADD COLUMN IF NOT EXISTS "fsrs_difficulty" DOUBLE PRECISION;
ALTER TABLE "srs_cards" ADD COLUMN IF NOT EXISTS "fsrs_state" SMALLINT NOT NULL DEFAULT 0;

-- Tiến độ flashcard khoá học (trước đây ở users.settings.courseCards) — mỗi (học viên, khoá, thẻ) một dòng
CREATE TABLE IF NOT EXISTS "course_card_progress" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "card_key" VARCHAR(40) NOT NULL,
  "lesson_id" UUID,
  "word" VARCHAR(160),
  "stability" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "difficulty" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "state" SMALLINT NOT NULL DEFAULT 0,
  "reps" INTEGER NOT NULL DEFAULT 0,
  "lapses" INTEGER NOT NULL DEFAULT 0,
  "forgot" INTEGER NOT NULL DEFAULT 0,
  "interval_days" INTEGER NOT NULL DEFAULT 0,
  "due_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "last_review_at" TIMESTAMPTZ(6),
  "last_quality" SMALLINT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "course_card_progress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "course_card_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "course_card_progress_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "course_card_progress_user_id_course_id_card_key_key" ON "course_card_progress"("user_id", "course_id", "card_key");
CREATE INDEX IF NOT EXISTS "course_card_progress_course_id_idx" ON "course_card_progress"("course_id");
CREATE INDEX IF NOT EXISTS "course_card_progress_user_id_due_at_idx" ON "course_card_progress"("user_id", "due_at");

-- Tiến độ luyện dịch (trước đây ở users.settings.translation) — mỗi câu một dòng
CREATE TABLE IF NOT EXISTS "translation_progress" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "lesson_id" VARCHAR(120) NOT NULL,
  "sentence_id" INTEGER NOT NULL,
  "best_score" SMALLINT NOT NULL DEFAULT 0,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "revealed" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "translation_progress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "translation_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "translation_progress_user_id_lesson_id_sentence_id_key" ON "translation_progress"("user_id", "lesson_id", "sentence_id");
CREATE INDEX IF NOT EXISTS "translation_progress_lesson_id_idx" ON "translation_progress"("lesson_id");

-- Kiểm tra nhanh cuối buổi (trước đây ở users.settings.sessionQuiz)
CREATE TABLE IF NOT EXISTS "session_quiz_results" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "session_no" SMALLINT NOT NULL,
  "best_pct" SMALLINT NOT NULL DEFAULT 0,
  "last_pct" SMALLINT NOT NULL DEFAULT 0,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "session_quiz_results_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "session_quiz_results_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "session_quiz_results_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "session_quiz_results_user_id_course_id_session_no_key" ON "session_quiz_results"("user_id", "course_id", "session_no");

-- Chuyển dữ liệu cũ từ users.settings sang bảng mới (giữ nguyên bản trong settings để đối chiếu)
INSERT INTO "course_card_progress" ("user_id", "course_id", "card_key", "stability", "difficulty", "state", "reps", "lapses", "forgot", "interval_days", "due_at", "last_quality")
SELECT u."id", c.key::uuid, k.key,
       GREATEST(COALESCE((k.value->>'i')::float, 0), 0.5), 5, CASE WHEN COALESCE((k.value->>'r')::int, 0) > 0 THEN 2 ELSE 1 END,
       COALESCE((k.value->>'r')::int, 0), COALESCE((k.value->>'l')::int, 0), COALESCE((k.value->>'f')::int, 0),
       COALESCE((k.value->>'i')::int, 0), COALESCE((k.value->>'n')::timestamptz, now()), (k.value->>'q')::smallint
FROM "users" u
CROSS JOIN LATERAL jsonb_each(COALESCE(u."settings"->'courseCards', '{}'::jsonb)) c
CROSS JOIN LATERAL jsonb_each(c.value) k
WHERE c.key ~ '^[0-9a-f-]{36}$' AND EXISTS (SELECT 1 FROM "courses" x WHERE x."id" = c.key::uuid)
ON CONFLICT ("user_id", "course_id", "card_key") DO NOTHING;

INSERT INTO "session_quiz_results" ("user_id", "course_id", "session_no", "best_pct", "last_pct", "attempts", "updated_at")
SELECT u."id", c.key::uuid, s.key::smallint, COALESCE((s.value->>'b')::smallint, 0), COALESCE((s.value->>'b')::smallint, 0), COALESCE((s.value->>'n')::int, 1), COALESCE((s.value->>'at')::timestamptz, now())
FROM "users" u
CROSS JOIN LATERAL jsonb_each(COALESCE(u."settings"->'sessionQuiz', '{}'::jsonb)) c
CROSS JOIN LATERAL jsonb_each(c.value) s
WHERE c.key ~ '^[0-9a-f-]{36}$' AND s.key ~ '^[0-9]+$' AND EXISTS (SELECT 1 FROM "courses" x WHERE x."id" = c.key::uuid)
ON CONFLICT ("user_id", "course_id", "session_no") DO NOTHING;

INSERT INTO "translation_progress" ("user_id", "lesson_id", "sentence_id", "best_score", "attempts", "revealed", "updated_at")
SELECT u."id", l.key, s.key::int, LEAST(100, GREATEST(0, (s.value)::text::numeric))::smallint, 1,
       COALESCE((l.value->'r') @> to_jsonb(s.key::int), false), COALESCE((l.value->>'at')::timestamptz, now())
FROM "users" u
CROSS JOIN LATERAL jsonb_each(COALESCE(u."settings"->'translation', '{}'::jsonb)) l
CROSS JOIN LATERAL jsonb_each(COALESCE(l.value->'s', '{}'::jsonb)) s
WHERE s.key ~ '^[0-9]+$'
ON CONFLICT ("user_id", "lesson_id", "sentence_id") DO NOTHING;
