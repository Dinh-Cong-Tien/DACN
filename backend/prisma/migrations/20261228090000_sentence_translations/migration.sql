-- Bản dịch tiếng Việt theo câu (đoạn đọc Part 6/7, VSTEP Reading… khi xem lại bài) — dịch 1 lần, dùng chung mọi học viên
CREATE TABLE "sentence_translations" (
  "hash" CHAR(40) NOT NULL,
  "en" TEXT NOT NULL,
  "vi" TEXT NOT NULL,
  "source" VARCHAR(10) NOT NULL DEFAULT 'ai',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "sentence_translations_pkey" PRIMARY KEY ("hash")
);
