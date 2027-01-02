/**
 * Tải bộ phát âm giọng US (nữ / nam) của từ vựng lên kho: "vocab-us/us_female/<slug>.mp3", "vocab-us/us_male/<slug>.mp3"
 * (nguồn: thư mục orbilingo_audio có 2 thư mục con us_female / us_male, tên file = slug của từ — xem recordedSlug()).
 * Sinh luôn danh sách slug vào src/modules/catalog/vocab-us-audio.ts để /catalog/tts biết từ nào có file thu sẵn.
 * Chạy lại an toàn: file đã tải (ghi trong backups/vocab-us-audio/uploaded.txt) được bỏ qua.
 *   npx tsx scripts/upload-vocab-us-audio.ts --src="D:/.../orbilingo_audio" [--manifest-only]
 */
import fs from 'node:fs';
import path from 'node:path';
import { putFile } from '../src/lib/storage';

const SRC = process.argv.find((a) => a.startsWith('--src='))?.slice(6);
const MANIFEST_ONLY = process.argv.includes('--manifest-only');
const VOICES = ['us_female', 'us_male'] as const;
const DONE_FILE = path.resolve('backups/vocab-us-audio/uploaded.txt');
const MANIFEST = path.resolve('src/modules/catalog/vocab-us-audio.ts');

(async () => {
  if (!SRC || !fs.existsSync(SRC)) throw new Error('Thiếu --src=<thư mục orbilingo_audio>');
  const lists = VOICES.map((v) => fs.readdirSync(path.join(SRC, v)).filter((f) => /^[a-z0-9_-]+\.mp3$/.test(f)));
  // chỉ nhận slug có ở CẢ hai giọng (để giọng nam / nữ luôn cùng nguồn)
  const both = lists[0].filter((f) => lists[1].includes(f)).map((f) => f.slice(0, -4)).sort();
  fs.writeFileSync(
    MANIFEST,
    `/** Tự sinh bởi scripts/upload-vocab-us-audio.ts — ${both.length} từ có file phát âm US thu sẵn (kho: vocab-us/<us_female|us_male>/<slug>.mp3) */\n` +
      `export const RECORDED_US_SLUGS: ReadonlySet<string> = new Set(${JSON.stringify(both.join('|'))}.split('|'));\n`
  );
  console.log(`manifest: ${both.length} slug → ${path.relative(process.cwd(), MANIFEST)}`);
  if (MANIFEST_ONLY) return;

  fs.mkdirSync(path.dirname(DONE_FILE), { recursive: true });
  const done = new Set(fs.existsSync(DONE_FILE) ? fs.readFileSync(DONE_FILE, 'utf8').split('\n').filter(Boolean) : []);
  const jobs = VOICES.flatMap((v) => both.map((s) => `vocab-us/${v}/${s}.mp3`)).filter((k) => !done.has(k));
  console.log(`cần tải ${jobs.length} file (đã có ${done.size})`);
  const out = fs.createWriteStream(DONE_FILE, { flags: 'a' });
  let n = 0, failed = 0;
  const worker = async () => {
    for (let k = jobs.shift(); k; k = jobs.shift()) {
      const [, voice, file] = k.split('/');
      const buf = fs.readFileSync(path.join(SRC, voice, file));
      for (let i = 1; ; i++) {
        try {
          await putFile(k, buf, 'audio/mpeg');
          out.write(k + '\n');
          break;
        } catch (e) {
          if (i >= 5) { failed++; console.warn(`✗ ${k}: ${(e as Error).message}`); break; }
          await new Promise((r) => setTimeout(r, 2000 * i));
        }
      }
      if (++n % 500 === 0) console.log(`${n} file…`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  out.end();
  console.log(`Xong: ${n - failed} tải lên, ${failed} lỗi`);
})().catch((e) => { console.error(e); process.exit(1); });
