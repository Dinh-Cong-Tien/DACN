/**
 * Soạn sẵn mục từ điển đầy đủ (cách dùng, cụm từ, lỗi hay gặp, ảnh…) cho các từ trong kho — từ thông dụng trước
 * (xuất hiện ở nhiều bộ từ vựng). Bỏ qua từ đã READY. Mỗi từ ~3 lượt Gemini (soạn, rà soát, chọn ảnh).
 *
 *   npx tsx scripts/enrich-dictionary.ts --limit 100 [--model gemini-3.1-flash-lite] [--no-image] [--delay 1500]
 *
 * Hết hạn mức Gemini (429 ở mọi key) → dừng, chạy lại sau khi hạn mức reset (15:00 giờ VN).
 */
import { prisma } from '../src/lib/prisma';
import { enrichWord } from '../src/modules/catalog/dictionary';

const arg = (k: string, d?: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const limit = Number(arg('limit', '100'));
const model = arg('model', process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite');
const delay = Number(arg('delay', '1500'));
const withImage = !process.argv.includes('--no-image');

async function main() {
  const words = await prisma.$queryRaw<{ w: string }[]>`
    SELECT lower(w.headword) AS w FROM words w
    LEFT JOIN dict_entries d ON d.headword = lower(w.headword)
    WHERE w.created_by_id IS NULL AND (d.headword IS NULL OR d.status <> 'READY') AND lower(w.headword) ~ '^[a-z][a-z'' -]*$'
    GROUP BY 1 ORDER BY count(*) DESC, length(lower(w.headword)), 1 LIMIT ${limit}`;
  console.log(`Soạn ${words.length} từ · model ${model} · ảnh ${withImage ? 'có' : 'không'}`);
  let ok = 0;
  let fail = 0;
  for (const [i, { w }] of words.entries()) {
    try {
      await enrichWord(w, undefined, { model, withImage });
      ok++;
      console.log(`[${i + 1}/${words.length}] ✓ ${w}`);
    } catch (e) {
      fail++;
      const msg = (e as Error).message;
      console.log(`[${i + 1}/${words.length}] ✗ ${w}: ${msg}`);
      if (/hết lượt/i.test(msg)) {
        console.log('Hết hạn mức Gemini — dừng.');
        break;
      }
    }
    await new Promise((r) => setTimeout(r, delay));
  }
  console.log(`Xong: ${ok} thành công, ${fail} lỗi.`);
}
main().finally(() => prisma.$disconnect());
