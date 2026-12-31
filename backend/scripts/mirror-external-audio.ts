/**
 * Sao lưu audio Listening đang lấy trực tiếp từ Supabase của bên thứ ba (odlnhfaygiotcyehuysw.supabase.co) lên kho B2.
 * Không cần CSDL: danh sách link lấy từ prisma/seed/data/listening-*transcripts.json (khoá = link audio).
 *   npx tsx scripts/mirror-external-audio.ts [--dry] [--concurrency 4]
 * Khoá B2: listening-media/<sha1 10 ký tự>-<tên gốc>; ghi map link gốc → khoá vào uploads/listening-media/.map.json.
 * Chạy lại an toàn: khoá đã có trên B2 (1 lần ListObjects, không HEAD từng file) thì bỏ qua.
 * Chưa đổi link trong CSDL — việc đó làm sau khi chọn cách phục vụ (B2 tốn hạn mức tải 1 GB/ngày).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { env } from '../src/config/env';
import { putFile } from '../src/lib/storage';

const HOST = 'odlnhfaygiotcyehuysw.supabase.co';
const PREFIX = 'listening-media/';
const DRY = process.argv.includes('--dry');
const CONC = Number(process.argv[process.argv.indexOf('--concurrency') + 1]) || 4;
const SEED = path.resolve(__dirname, '../prisma/seed/data');
const MAP_FILE = path.resolve(__dirname, '../uploads/listening-media/.map.json');
const MIME: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg' };

export const keyOf = (url: string) => {
  const base = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'file').replace(/[^\w.-]+/g, '_').slice(-80);
  return `${PREFIX}${crypto.createHash('sha1').update(url).digest('hex').slice(0, 10)}-${base}`;
};

(async () => {
  if (!env.S3_BUCKET) throw new Error('Chưa cấu hình B2');
  const re = new RegExp(`https://${HOST.replace(/\./g, '\\.')}/[^"\\s]+`, 'g');
  const urls = [...new Set(fs.readdirSync(SEED).filter((f) => /listening.*transcripts\.json$/.test(f)).flatMap((f) => fs.readFileSync(path.join(SEED, f), 'utf8').match(re) ?? []))];

  const s3 = new S3Client({ region: env.S3_REGION, endpoint: env.S3_ENDPOINT || undefined, credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY } });
  const have = new Set<string>();
  let tok: string | undefined;
  do {
    const o = await s3.send(new ListObjectsV2Command({ Bucket: env.S3_BUCKET, Prefix: PREFIX, ContinuationToken: tok }));
    for (const c of o.Contents ?? []) if (c.Key) have.add(c.Key);
    tok = o.IsTruncated ? o.NextContinuationToken : undefined;
  } while (tok);

  const map: Record<string, string> = fs.existsSync(MAP_FILE) ? JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) : {};
  for (const u of urls) if (have.has(keyOf(u))) map[u] = keyOf(u);
  const todo = urls.filter((u) => !have.has(keyOf(u)));
  console.log(`${urls.length} link · đã có trên B2 ${urls.length - todo.length} · cần đẩy ${todo.length}${DRY ? ' [chạy thử]' : ''}`);
  if (DRY) return;

  fs.mkdirSync(path.dirname(MAP_FILE), { recursive: true });
  let i = 0, ok = 0, fail = 0, bytes = 0;
  const save = () => fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 1));
  await Promise.all(
    Array.from({ length: CONC }, async () => {
      while (i < todo.length) {
        const u = todo[i++];
        try {
          let buf: Buffer | null = null;
          for (let t = 1; t <= 3 && !buf; t++) {
            const r = await fetch(u).catch(() => null);
            if (r?.ok) buf = Buffer.from(await r.arrayBuffer());
            else if (r && (r.status === 400 || r.status === 404)) break;
            else await new Promise((x) => setTimeout(x, 2000 * t));
          }
          if (!buf || buf.length < 500) throw new Error('tải không được');
          await putFile(keyOf(u), buf, MIME[u.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream');
          map[u] = keyOf(u);
          ok++;
          bytes += buf.length;
          if (ok % 50 === 0) {
            save();
            console.log(`… ${ok}/${todo.length} (${(bytes / 1048576).toFixed(0)} MB)`);
          }
        } catch (e) {
          fail++;
          console.log(`✗ ${u.split('/').slice(-2).join('/')}: ${(e as Error).message}`);
        }
      }
    })
  );
  save();
  console.log(`Xong: đẩy ${ok} file (${(bytes / 1048576).toFixed(0)} MB), lỗi ${fail}. Map: ${MAP_FILE}`);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
