/**
 * Đẩy toàn bộ file có sẵn trong backend/uploads lên S3 (khoá = đường dẫn tương đối, vd "vstep-media/abc.mp3").
 * Chạy lại an toàn: tệp đã có trên S3 cùng kích thước thì bỏ qua.
 *   npx tsx scripts/upload-to-s3.ts            (cần S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY trong .env)
 *   npx tsx scripts/upload-to-s3.ts --dry      (chỉ liệt kê)
 *   npx tsx scripts/upload-to-s3.ts vstep-media   (chỉ một thư mục con của uploads)
 */
import fs from 'node:fs';
import path from 'node:path';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../src/config/env';

const ROOT = path.resolve(__dirname, '../uploads');
const DRY = process.argv.includes('--dry');
const SUB = process.argv.slice(2).find((a) => !a.startsWith('--'));
const MIME: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm',
  mp4: 'video/mp4', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml',
  pdf: 'application/pdf', txt: 'text/plain; charset=utf-8', json: 'application/json',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

if (!env.S3_BUCKET) throw new Error('Thiếu S3_BUCKET trong .env');
const s3 = new S3Client({
  region: env.S3_REGION,
  ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, requestChecksumCalculation: 'WHEN_REQUIRED' as const, responseChecksumValidation: 'WHEN_REQUIRED' as const } : {}),
  credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY } });

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : d.name.startsWith('.') ? [] : [path.join(dir, d.name)]));

(async () => {
  const files = walk(SUB ? path.join(ROOT, SUB) : ROOT);
  const total = files.reduce((n, f) => n + fs.statSync(f).size, 0);
  console.log(`${files.length} tệp, ${(total / 1048576).toFixed(1)} MB → s3://${env.S3_BUCKET} (${env.S3_REGION})${DRY ? ' [chạy thử]' : ''}`);
  let done = 0, skipped = 0, failed = 0, i = 0;
  const worker = async () => {
    while (i < files.length) {
      const f = files[i++];
      const Key = path.relative(ROOT, f).split(path.sep).join('/');
      const size = fs.statSync(f).size;
      try {
        const head = await s3.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key })).catch(() => null);
        if (head?.ContentLength === size) { skipped++; continue; }
        if (!DRY) await s3.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key, Body: fs.readFileSync(f), ContentType: MIME[Key.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream' }));
        done++;
        if (done % 20 === 0) console.log(`  … ${done + skipped}/${files.length}`);
      } catch (e) {
        failed++;
        console.error(`LỖI ${Key}: ${(e as Error).message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`XONG: tải lên ${done}, đã có sẵn ${skipped}, lỗi ${failed}`);
  if (failed) process.exit(1);
})();
