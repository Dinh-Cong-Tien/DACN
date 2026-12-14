/**
 * Tạo file phát âm (giọng UK) cho từ vựng chưa có audio, lưu "vocab-media/<wordId>.mp3" (B2 nếu có S3_BUCKET, không thì backend/uploads)
 * rồi gắn words.audio_url = /api/v1/static/vocab/<wordId>.mp3. Chạy lại an toàn: từ đã có audio_url thì bỏ qua.
 *   npx tsx scripts/vocab-audio.ts                       (mặc định: bộ Listening Map — slug listening-map-*)
 *   npx tsx scripts/vocab-audio.ts --topic=<tiền tố slug> (vd --topic=vstep-topic-)
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/lib/prisma';
import { UPLOAD_ROOT, fileSize, putFile } from '../src/lib/storage';

const PREFIX = process.argv.find((a) => a.startsWith('--topic='))?.slice(8) ?? 'listening-map-';
const isMp3 = (b: Buffer) => b.length > 1000 && ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || b[0] === 0xff);

async function tts(text: string): Promise<Buffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en-GB&q=${encodeURIComponent(text)}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const b = Buffer.from(await r.arrayBuffer());
  if (!r.ok || !isMp3(b)) throw new Error(`TTS ${r.status}`);
  return b;
}

(async () => {
  const words = await prisma.word.findMany({
    where: { audioUrl: null, createdById: null, topic: { slug: { startsWith: PREFIX } } },
    select: { id: true, headword: true },
  });
  console.log(`${words.length} từ chưa có audio (topic ${PREFIX}*)`);
  let ok = 0;
  const bad: string[] = [];
  for (const w of words) {
    const key = `vocab-media/${w.id}.mp3`;
    try {
      if ((await fileSize(key)) === null) {
        const local = path.join(UPLOAD_ROOT, key);
        const body = fs.existsSync(local) ? fs.readFileSync(local) : await tts(w.headword);
        await putFile(key, body, 'audio/mpeg');
        await new Promise((r) => setTimeout(r, 250));
      }
      await prisma.word.update({ where: { id: w.id }, data: { audioUrl: `/api/v1/static/vocab/${w.id}.mp3` } });
      ok++;
    } catch (e) {
      bad.push(`${w.headword}: ${(e as Error).message}`);
    }
  }
  console.log(`XONG: gắn audio ${ok}, lỗi ${bad.length}`, bad);
  await prisma.$disconnect();
  if (bad.length) process.exit(1);
})();
