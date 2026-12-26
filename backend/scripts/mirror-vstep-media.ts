/**
 * Tải audio / ảnh VSTEP đang lấy trực tiếp từ cdn.thanhnamnguyen.dev về backend/uploads/vstep-media và đổi đường dẫn sang file của mình.
 *
 *   npx tsx scripts/mirror-vstep-media.ts               tải (bỏ qua file đã có) + ghi .map.json — KHÔNG sửa DB
 *   npx tsx scripts/mirror-vstep-media.ts --dry-run     chỉ liệt kê, không tải / không ghi
 *   npx tsx scripts/mirror-vstep-media.ts --rewrite-db  đổi hẳn đường dẫn trong DB + dữ liệu seed sang file của mình
 *   npx tsx scripts/mirror-vstep-media.ts --revert      khôi phục đường dẫn gốc từ .map.json (DB + dữ liệu seed)
 *
 * Mặc định không sửa DB vì DB đang dùng chung với bản DACN gốc (backend gốc chưa có /api/v1/static/vstep):
 * backend bản này tự đổi link CDN → file của mình khi trả JSON (middleware media-mirror), app gốc vẫn dùng link cũ.
 *
 * Nguồn đường dẫn: passages.audio_url, questions.image_url, prisma/seed/data/**.json.
 * File lưu tên <băm 10 ký tự>-<tên gốc> (tránh trùng tên giữa các thư mục), phục vụ ở /api/v1/static/vstep/<tên file>.
 * .map.json giữ đường dẫn cũ → mới để khôi phục được. Chỉ đổi DB những dòng tải thành công.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';

export const HOST = 'cdn.thanhnamnguyen.dev';
const ROOT = path.resolve(__dirname, '..');
export const OUT = path.join(ROOT, 'uploads', 'vstep-media');
export const MAP_FILE = path.join(OUT, '.map.json');
const SEED_DIR = path.join(ROOT, 'prisma', 'seed', 'data');
export const PUBLIC = '/api/v1/static/vstep';
const URL_RE = /https?:\/\/cdn\.thanhnamnguyen\.dev\/[^\s"'<>)]+/g;

const dry = process.argv.includes('--dry-run');
const revert = process.argv.includes('--revert');
const rewrite = process.argv.includes('--rewrite-db');
const prisma = new PrismaClient();

export const localName = (url: string) => {
  const base = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'file').replace(/[^\w.-]+/g, '_').slice(-80);
  return `${crypto.createHash('sha1').update(url).digest('hex').slice(0, 10)}-${base}`;
};

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.json') ? [path.join(dir, e.name)] : []));
}

export async function download(url: string, file: string) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (media mirror)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 200) throw new Error(`file quá nhỏ (${buf.length} byte)`);
      fs.writeFileSync(`${file}.part`, buf);
      fs.renameSync(`${file}.part`, file);
      return buf.length;
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return 0;
}

/** Đổi chuỗi trong các file seed theo bảng ánh xạ */
function rewriteSeeds(map: Record<string, string>) {
  let files = 0;
  for (const f of walk(SEED_DIR)) {
    const src = fs.readFileSync(f, 'utf8');
    let out = src;
    for (const [from, to] of Object.entries(map)) if (out.includes(from)) out = out.split(from).join(to);
    if (out !== src) {
      fs.writeFileSync(f, out);
      files++;
    }
  }
  return files;
}

async function rewriteDb(map: Record<string, string>) {
  let passages = 0;
  let questions = 0;
  for (const [from, to] of Object.entries(map)) {
    passages += await prisma.passage.updateMany({ where: { audioUrl: from }, data: { audioUrl: to } }).then((r) => r.count);
    questions += await prisma.question.updateMany({ where: { imageUrl: from }, data: { imageUrl: to } }).then((r) => r.count);
  }
  return { passages, questions };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const saved: Record<string, string> = fs.existsSync(MAP_FILE) ? JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) : {};

  if (revert) {
    const back = Object.fromEntries(Object.entries(saved).map(([from, to]) => [to, from]));
    const db = await rewriteDb(back);
    const seeds = rewriteSeeds(back);
    console.log(`Đã khôi phục đường dẫn gốc: ${db.passages} audio, ${db.questions} ảnh trong DB, ${seeds} file seed.`);
    return;
  }

  // 1. Gom đường dẫn từ DB + dữ liệu seed
  const urls = new Set<string>();
  const [pa, qs] = await Promise.all([
    prisma.passage.findMany({ where: { audioUrl: { contains: HOST } }, select: { audioUrl: true } }),
    prisma.question.findMany({ where: { imageUrl: { contains: HOST } }, select: { imageUrl: true } }),
  ]);
  pa.forEach((p) => p.audioUrl && urls.add(p.audioUrl));
  qs.forEach((q) => q.imageUrl && urls.add(q.imageUrl));
  for (const f of walk(SEED_DIR)) for (const m of fs.readFileSync(f, 'utf8').match(URL_RE) ?? []) urls.add(m);
  console.log(`Tìm thấy ${urls.size} file media trên ${HOST}.`);
  if (dry) {
    [...urls].slice(0, 20).forEach((u) => console.log('  ', u, '→', `${PUBLIC}/${localName(u)}`));
    return;
  }

  // 2. Tải về (4 luồng song song, bỏ qua file đã có)
  const list = [...urls];
  const map: Record<string, string> = { ...saved };
  const failed: string[] = [];
  let bytes = 0;
  let done = 0;
  const worker = async () => {
    for (let u = list.shift(); u; u = list.shift()) {
      const name = localName(u);
      const file = path.join(OUT, name);
      try {
        if (!fs.existsSync(file)) bytes += await download(u, file);
        map[u] = `${PUBLIC}/${name}`;
      } catch (e) {
        failed.push(`${u} — ${(e as Error).message}`);
      }
      if (++done % 20 === 0) console.log(`  ${done}/${urls.size}…`);
      // ghi bảng ánh xạ định kỳ: dừng giữa chừng (hàng nghìn file) vẫn giữ được phần đã tải, chạy lại tiếp tục
      if (done % 250 === 0) fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 1));
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 1));
  console.log(`Tải xong: ${Object.keys(map).length} file (${(bytes / 1048576).toFixed(1)} MB mới), lỗi ${failed.length}.`);
  failed.forEach((f) => console.log('  LỖI', f));

  if (!rewrite) {
    console.log('Giữ nguyên DB (dùng chung với bản gốc) — backend tự đổi link khi trả dữ liệu. Thêm --rewrite-db để đổi hẳn trong DB.');
    return;
  }
  // 3. Đổi đường dẫn (chỉ các file tải thành công)
  const ok = Object.fromEntries(Object.entries(map).filter(([from]) => urls.has(from)));
  const db = await rewriteDb(ok);
  const seeds = rewriteSeeds(ok);
  console.log(`Đã đổi đường dẫn: ${db.passages} audio, ${db.questions} ảnh trong DB · ${seeds} file seed.`);
}

// Chạy trực tiếp mới tải; import (vd seed vstep-listening-sets.ts dùng localName/download) thì không
if (require.main === module)
  main()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
