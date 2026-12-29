/**
 * Dịch câu ví dụ (lấy từ đề thi) của các bộ "Từ khoá theo Part" (vocab_topics slug kw-*) sang tiếng Việt.
 * Chỉ xử lý từ có example_en mà chưa có example_vi; mỗi lần gọi Gemini dịch 40 câu, ghi 1 câu UPDATE / lô.
 *
 *   npx tsx scripts/translate-keyword-examples.ts [--model gemini-3.1-flash-lite]
 * In dòng cuối "Xong: N câu" hoặc "DỪNG (hết hạn mức Gemini)".
 */
import { prisma } from '../src/lib/prisma';
import { geminiJson, GeminiError } from '../src/lib/gemini';

const arg = (k: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const MODEL = arg('--model') ?? process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-3.1-flash-lite';
const BATCH = 40;

const SCHEMA = {
  type: 'object',
  properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, vi: { type: 'string' } }, required: ['id', 'vi'] } } },
  required: ['items'],
};
const SYSTEM =
  'Bạn dịch câu tiếng Anh trong đề thi TOEIC / VSTEP sang tiếng Việt tự nhiên, đúng nghĩa, ngắn gọn, giữ nguyên tên riêng và số. ' +
  'Chỗ trống trong câu (----, ____) giữ nguyên là "___". Trả về đúng id đã cho.';

async function main() {
  const rows = await prisma.$queryRaw<{ id: string; en: string; hw: string }[]>`
    SELECT w.id::text, w.example_en AS en, w.headword AS hw FROM words w JOIN vocab_topics t ON t.id = w.topic_id
    WHERE t.slug LIKE 'kw-%' AND t.deleted_at IS NULL AND w.example_en IS NOT NULL AND w.example_vi IS NULL ORDER BY t.order_index, w.order_in_topic`;
  console.log(`Dịch ${rows.length} câu ví dụ · model ${MODEL}`);
  let done = 0;
  let quota = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    try {
      const { data } = await geminiJson<{ items: { id: string; vi: string }[] }>({
        system: SYSTEM,
        prompt: JSON.stringify(chunk.map((r) => ({ id: r.id, en: r.en, keyword: r.hw }))),
        schema: SCHEMA,
        model: MODEL,
        temperature: 0.2,
        timeoutMs: 120_000,
      });
      const ok = new Set(chunk.map((r) => r.id));
      const items = data.items.filter((x) => ok.has(x.id) && x.vi?.trim());
      if (items.length)
        await prisma.$executeRaw`
          UPDATE words w SET example_vi = v.vi, updated_at = now()
          FROM unnest(${items.map((x) => x.id)}::text[], ${items.map((x) => x.vi.trim().slice(0, 600))}::text[]) AS v(id, vi)
          WHERE w.id = v.id::uuid`;
      done += items.length;
      quota = 0;
      console.log(`[${Math.min(i + BATCH, rows.length)}/${rows.length}] ✓ ${items.length}`);
    } catch (e) {
      if (e instanceof GeminiError && e.code === 'QUOTA') {
        // 15 lượt/phút: chờ rồi thử lại; 4 lần liền vẫn hết → hết hạn mức ngày
        if (++quota >= 4) {
          console.log(`DỪNG (hết hạn mức Gemini). Xong: ${done} câu`);
          return;
        }
        await new Promise((r) => setTimeout(r, 65_000));
        i -= BATCH;
        continue;
      }
      console.log(`✗ lô ${i}: ${(e as Error).message.slice(0, 160)}`);
    }
  }
  console.log(`Xong: ${done} câu`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
