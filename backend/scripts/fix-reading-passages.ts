/**
 * Khôi phục văn bản gốc tiếng Anh cho bài đọc TOEIC Part 6/7 trong đề thi — lúc nhập đề, nguồn De_thi chỉ có bản dịch
 * nên content_md đang là "> Bản dịch tiếng Việt của bài đọc…". Văn bản gốc nằm trong dữ liệu bài học (Doc/Part_6|7_Lesson_*.json).
 * Ghép theo bộ đáp án của toàn bộ câu hỏi trong nhóm (+ tiêu đề), chỉ cập nhật khi khớp duy nhất. Có sao lưu.
 *
 *   npx tsx scripts/fix-reading-passages.ts          # chạy thử, in thống kê
 *   npx tsx scripts/fix-reading-passages.ts --apply  # ghi DB
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/lib/prisma';
import { dataPath } from '../prisma/seed/lib';

const APPLY = process.argv.includes('--apply');
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const sig = (opts: string[][]) => opts.map((o) => o.map(norm).join('|')).join('||');

type Src = { title: string; passage: string; sig: string; firstNo: number };

function parseItem(text: string): Src | null {
  const lines = text.split('\n').map((l) => l.trim());
  const t = lines.findIndex((l) => /^Questions \d+\s*[-–]\s*\d+ refer to/i.test(l));
  const lv = lines.findIndex((l, i) => i > t && /^Lv\.\d/.test(l));
  if (t < 0 || lv < 0) return null;
  const body = lines.slice(t + 1, lv).filter(Boolean);
  const qs: string[][] = [];
  let firstNo = 0;
  for (const l of lines.slice(lv)) {
    const q = l.match(/^(\d{3})\./);
    if (q) {
      if (!firstNo) firstNo = Number(q[1]);
      qs.push([]);
      continue;
    }
    const o = l.match(/^\(([A-D])\)\s*(.*)$/);
    if (o && qs.length) qs[qs.length - 1].push(o[2]);
  }
  if (!body.length || !qs.length || qs.some((q) => q.length !== 4)) return null;
  // Part 6: "------- (131)" → "------- (131)" giữ nguyên; bỏ các dòng rác của trang cào
  return { title: norm(lines[t]), passage: body.join('\n\n'), sig: sig(qs), firstNo };
}

async function main() {
  const dir = dataPath('playwright_test', 'dau_toeic', 'data', 'Doc');
  const bySig = new Map<string, Src[]>();
  for (const f of fs.readdirSync(dir).filter((x) => /^Part_[67]_Lesson_\d+\.json$/.test(x))) {
    for (const it of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { text: string }[]) {
      const s = parseItem(it.text ?? '');
      if (!s) continue;
      const arr = bySig.get(s.sig) ?? [];
      if (!arr.some((a) => a.passage === s.passage)) arr.push(s);
      bySig.set(s.sig, arr);
    }
  }
  console.log('Nguồn tiếng Anh:', bySig.size, 'nhóm câu');

  const rows = await prisma.passage.findMany({
    where: { contentMd: { startsWith: '> Bản dịch tiếng Việt' }, part: { in: ['TOEIC_P6', 'TOEIC_P7'] } },
    select: { id: true, title: true, contentMd: true, questionPassages: { where: { deletedAt: null }, select: { options: true }, orderBy: { orderInPassage: 'asc' } } },
  });
  const updates: { id: string; old: string | null; next: string }[] = [];
  let none = 0;
  let ambiguous = 0;
  for (const p of rows) {
    const s = sig(p.questionPassages.map((q) => ((q.options as { text: string }[] | null) ?? []).map((o) => o.text)));
    let cands = bySig.get(s) ?? [];
    if (cands.length > 1) cands = cands.filter((c) => c.title === norm(p.title ?? ''));
    if (!cands.length) none++;
    else if (cands.length > 1) ambiguous++;
    else updates.push({ id: p.id, old: p.contentMd, next: cands[0].passage });
  }
  console.log(`Bài đọc chỉ có bản dịch: ${rows.length} · ghép được ${updates.length} · không tìm thấy ${none} · trùng nhiều ${ambiguous}`);
  if (updates[0]) console.log('Ví dụ:\n' + updates[0].next.slice(0, 400));
  if (!APPLY) return console.log('(chạy thử — thêm --apply để ghi)');

  const bk = path.join('backups', 'reading-passages');
  fs.mkdirSync(bk, { recursive: true });
  const file = path.join(bk, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(updates.map(({ id, old }) => ({ id, contentMd: old })), null, 1));
  console.log('Sao lưu:', file);
  for (let i = 0; i < updates.length; i += 25)
    await prisma.$transaction(updates.slice(i, i + 25).map((u) => prisma.passage.update({ where: { id: u.id }, data: { contentMd: u.next } })));
  console.log('Đã cập nhật', updates.length, 'bài đọc.');
}
main().finally(() => prisma.$disconnect());
