/**
 * Script nghe + lời giải cho TOEIC Listening (trang xem lại bài):
 *  - data/listening-explanations.json: lời giải Part 1–4 bám script (khoá = md5(stem || options::text) — giống nhau giữa các CSDL).
 *    Chỉ điền câu chưa có lời giải.
 *  - data/listening-transcripts.json: lời thoại Part 3/4 theo audio_url (chép từ file audio), mỗi câu một dòng + "Question N: …".
 *    Không ghi đè lời thoại gốc có nhãn người nói (Man: / Woman:).
 *  - data/listening-q-transcripts.json: lời đọc Part 1/2 theo audio_url của câu ("Câu hỏi: …", "(A) …").
 * Chạy lại nhiều lần không đổi thêm:
 *   npx tsx prisma/seed/listening-scripts.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from './lib';

const DATA = path.join(__dirname, 'data');
const readJson = <T>(f: string): T | null => (fs.existsSync(path.join(DATA, f)) ? (JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')) as T) : null);

export async function applyListeningScripts(): Promise<string> {
  const out: string[] = [];
  const expl = readJson<Record<string, string>>('listening-explanations.json') ?? {};
  let e = 0;
  // Điền lời giải còn trống không phải sửa nội dung đề: trigger questions_versioning (câu thuộc đề PUBLISHED) sẽ tăng version,
  // lưu bản cũ và đưa câu về PENDING_REVIEW → câu biến khỏi luyện theo Part. Trong cùng giao dịch: trả lại status / version
  // và bỏ bản lưu do trigger vừa tạo.
  for (const [k, text] of Object.entries(expl)) {
    e += await prisma.$transaction(async (tx) => {
      const before = await tx.$queryRaw<{ id: string; status: string; version: number }[]>`
        SELECT id, status::text AS status, version FROM questions
        WHERE part IN ('TOEIC_P1', 'TOEIC_P2', 'TOEIC_P3', 'TOEIC_P4') AND md5(stem || options::text) = ${k} AND coalesce(explanation_md, '') = ''`;
      for (const q of before) {
        await tx.$executeRaw`UPDATE questions SET explanation_md = ${text}, updated_at = now() WHERE id = ${q.id}::uuid`;
        await tx.$executeRaw`UPDATE questions SET status = ${q.status}::content_status, version = ${q.version} WHERE id = ${q.id}::uuid`;
        await tx.$executeRaw`DELETE FROM question_versions WHERE question_id = ${q.id}::uuid AND version = ${q.version} AND created_at = now()`;
      }
      return before.length;
    });
  }
  out.push(`Lời giải Part 1–4: điền ${e} câu (${Object.keys(expl).length} mẫu)`);

  const tr = readJson<Record<string, string>>('listening-transcripts.json') ?? {};
  let t = 0;
  // truyền mẫu regex làm tham số: viết thẳng '\s' trong template literal JS sẽ thành chữ 's'
  const LABELLED = String.raw`^\s*(Man|Woman|M|W|Speaker|Narrator)\s*\d*\s*:`;
  for (const [url, text] of Object.entries(tr)) {
    t += await prisma.$executeRaw`
      UPDATE passages SET transcript = ${text}, updated_at = now()
      WHERE audio_url = ${url} AND part IN ('TOEIC_P3', 'TOEIC_P4') AND transcript IS DISTINCT FROM ${text}
        AND (transcript IS NULL OR transcript !~ ${LABELLED})`;
  }
  out.push(`Lời thoại Part 3/4: cập nhật ${t} đoạn (${Object.keys(tr).length} audio)`);

  const qt = readJson<Record<string, string>>('listening-q-transcripts.json') ?? {};
  let q = 0;
  for (const [url, text] of Object.entries(qt)) {
    q += await prisma.$executeRaw`
      UPDATE questions SET transcript = ${text}, updated_at = now()
      WHERE audio_url = ${url} AND part IN ('TOEIC_P1', 'TOEIC_P2') AND transcript IS DISTINCT FROM ${text}`;
  }
  out.push(`Lời đọc Part 1/2: cập nhật ${q} câu (${Object.keys(qt).length} audio)`);
  return out.join(' · ');
}

if (require.main === module)
  applyListeningScripts()
    .then((r) => console.log(r))
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
