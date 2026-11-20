-- Từ học viên tự thêm (nghĩa tự nhập / dịch máy) thuộc riêng người tạo, không lẫn vào từ điển chung
ALTER TABLE "words" ADD COLUMN IF NOT EXISTS "created_by_id" UUID;
CREATE INDEX IF NOT EXISTS "words_created_by_id_idx" ON "words"("created_by_id");

-- Gắn người tạo cho các từ đơn học viên đã thêm trước đây (không thuộc bộ từ nào, pos 'word', có đúng 1 người lưu)
UPDATE "words" w
SET "created_by_id" = c."user_id"
FROM (SELECT "word_id", min("user_id"::text)::uuid AS "user_id", count(*) AS n FROM "srs_cards" GROUP BY "word_id") c
WHERE c."word_id" = w."id" AND c.n = 1 AND w."topic_id" IS NULL AND w."pos" = 'word' AND w."created_by_id" IS NULL;
