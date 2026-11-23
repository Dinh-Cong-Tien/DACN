/**
 * Sửa hậu quả seed lời giải nghe bản cũ (trước 24/11/2026): điền lời giải cho câu thuộc đề PUBLISHED làm trigger
 * questions_versioning tăng version + đưa câu về PENDING_REVIEW → luyện theo Part 1/2 không còn câu.
 * Chỉ khôi phục đúng câu thoả cả 4 điều kiện:
 *   - đang PENDING_REVIEW, version 2, có bản lưu version 1 mà lời giải lúc đó trống;
 *   - đề bài / phương án / đáp án không đổi so với bản lưu (chỉ lời giải được điền);
 *   - lời giải hiện tại đúng bằng nội dung trong data/listening-explanations.json.
 * → status PUBLISHED, version 1, bỏ bản lưu version 1 do trigger tạo. Chạy lại nhiều lần không đổi thêm:
 *   npx tsx prisma/seed/fix-listening-status.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from './lib';

export async function fixListeningStatus(): Promise<string> {
  const expl: Record<string, string> = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'listening-explanations.json'), 'utf8'));
  const rows = await prisma.$queryRaw<{ id: string; k: string; expl: string }[]>`
    SELECT q.id::text AS id, md5(q.stem || q.options::text) AS k, q.explanation_md AS expl
    FROM questions q JOIN question_versions v ON v.question_id = q.id AND v.version = 1
    WHERE q.status = 'PENDING_REVIEW' AND q.version = 2
      AND q.part IN ('TOEIC_P1', 'TOEIC_P2', 'TOEIC_P3', 'TOEIC_P4')
      AND coalesce(v.snapshot->>'explanationMd', '') = ''
      AND v.snapshot->>'stem' = q.stem AND (v.snapshot->'options') = q.options::jsonb AND (v.snapshot->'correctAnswer') = q.correct_answer::jsonb`;
  const ids = rows.filter((r) => expl[r.k] === r.expl).map((r) => r.id);
  if (!ids.length) return 'Trạng thái câu nghe: không có câu nào cần khôi phục';
  const [a, b] = await prisma.$transaction([
    prisma.$executeRaw`UPDATE questions SET status = 'PUBLISHED', version = 1 WHERE id = ANY(${ids}::uuid[]) AND status = 'PENDING_REVIEW' AND version = 2`,
    prisma.$executeRaw`DELETE FROM question_versions WHERE question_id = ANY(${ids}::uuid[]) AND version = 1`,
  ]);
  return `Trạng thái câu nghe: khôi phục ${a} câu về PUBLISHED · bỏ ${b} bản lưu do trigger tạo`;
}

if (require.main === module)
  fixListeningStatus()
    .then((r) => console.log(r))
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
