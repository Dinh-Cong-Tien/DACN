-- Lời đọc chép từ audio của câu nghe (Part 1/2: mỗi câu một file audio)
ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "transcript" TEXT;
