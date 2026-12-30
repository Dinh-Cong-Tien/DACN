/**
 * Chuyển ảnh đang nằm trong CSDL dạng data URL (base64) sang kho file B2, CSDL chỉ giữ link.
 *   npx tsx scripts/move-inline-images-to-b2.ts --dry   quét: đếm mọi cột text còn chứa "data:image" (không ghi gì)
 *   npx tsx scripts/move-inline-images-to-b2.ts         sao lưu backups/media/ → đẩy avatar lên B2 → đổi users.avatar_url + media_files
 * Avatar: B2 avatars/<uuid>.<ext>, link /api/v1/learner/avatars/<tên> (route công khai trong learner.routes).
 * Chạy lại an toàn: chỉ xử lý dòng còn bắt đầu bằng "data:".
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { prisma } from '../src/lib/prisma';
import { putFile, useS3 } from '../src/lib/storage';

const DRY = process.argv.includes('--dry');
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const DATA_RE = /^data:(image\/[\w.+-]+);base64,(.+)$/s;

async function scan() {
  const cols = await prisma.$queryRawUnsafe<{ t: string; c: string }[]>(
    `select table_name t, column_name c from information_schema.columns
     where table_schema='public' and data_type in ('text','character varying','jsonb','json')`
  );
  const hits: { t: string; c: string; n: number; mb: number }[] = [];
  for (const { t, c } of cols) {
    const [r] = await prisma.$queryRawUnsafe<{ n: bigint; b: bigint | null }[]>(
      `select count(*) n, sum(length("${c}"::text)) b from "${t}" where "${c}"::text like '%data:image%'`
    );
    if (Number(r.n)) hits.push({ t, c, n: Number(r.n), mb: +(Number(r.b ?? 0) / 1048576).toFixed(2) });
  }
  console.table(hits);
  return hits;
}

(async () => {
  const hits = await scan();
  if (DRY || !hits.length) return;
  if (!useS3) throw new Error('Chưa cấu hình B2 (B2_BUCKET) — dừng để khỏi ghi file ra ổ đĩa máy');

  const users = await prisma.user.findMany({ where: { avatarUrl: { startsWith: 'data:' } }, select: { id: true, avatarUrl: true } });
  const media = await prisma.mediaFile.findMany({ where: { url: { startsWith: 'data:' } }, select: { id: true, url: true, storageKey: true } });
  const dir = path.resolve(__dirname, '../backups/media');
  fs.mkdirSync(dir, { recursive: true });
  const bk = path.join(dir, `inline-images-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(bk, JSON.stringify({ users, media }));
  console.log(`Sao lưu ${users.length} user + ${media.length} media_files → ${bk}`);

  // Cùng nội dung → một file (avatar hiện tại của user thường trùng 1 dòng media_files)
  const byHash = new Map<string, string>();
  const upload = async (dataUrl: string) => {
    const m = DATA_RE.exec(dataUrl);
    if (!m) return null;
    const buf = Buffer.from(m[2], 'base64');
    const h = crypto.createHash('sha256').update(buf).digest('hex');
    if (!byHash.has(h)) {
      const name = `${crypto.randomUUID()}.${EXT[m[1]] ?? 'jpg'}`;
      await putFile(`avatars/${name}`, buf, m[1]);
      byHash.set(h, name);
    }
    return byHash.get(h)!;
  };

  let u = 0, f = 0, bad = 0;
  for (const r of media) {
    const name = await upload(r.url);
    if (!name) { bad++; continue; }
    await prisma.mediaFile.update({ where: { id: r.id }, data: { url: `/api/v1/learner/avatars/${name}`, storageKey: `avatars/${name}` } });
    f++;
  }
  for (const r of users) {
    const name = await upload(r.avatarUrl!);
    if (!name) { bad++; continue; }
    await prisma.user.update({ where: { id: r.id }, data: { avatarUrl: `/api/v1/learner/avatars/${name}` } });
    u++;
  }
  console.log(`Xong: ${byHash.size} file lên B2, đổi ${u} users + ${f} media_files, lỗi định dạng ${bad}`);
  await scan();
})()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
