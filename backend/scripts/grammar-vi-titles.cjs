/**
 * Tên chủ điểm ngữ pháp chỉ dùng tiếng Việt: bỏ phần "(tên tiếng Anh)" ở tên bài và ở cột "Thì" của bài Tổng quan 12 thì.
 * Backup: backups/grammar/vi-titles-before-<ts>.json. Chạy: node scripts/grammar-vi-titles.cjs [--dry]
 */
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
const DRY = process.argv.includes('--dry');
// "(…)" toàn ký tự ASCII (tên tiếng Anh) — giữ ngoặc tiếng Việt như "(bảng tổng hợp)"
const EN_PAREN = /\s*\((?=[^)]*[A-Za-z])[\x20-\x7E]+\)/g;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

(async () => {
  const all = await p.grammarTopic.findMany({ where: { deletedAt: null } });
  const dir = path.join(__dirname, '..', 'backups', 'grammar');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `vi-titles-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  if (!DRY) fs.writeFileSync(file, JSON.stringify(all, null, 1));
  const ops = [];
  for (const t of all) {
    let title = cap(t.title.replace(EN_PAREN, '').replace(/\s*\/\s*Mệnh đề/, ' / mệnh đề').trim());
    // "Thì Hiện tại…" → "Thì hiện tại…"
    title = title.replace(/^Thì (\S)/, (_, c) => 'Thì ' + c.toLowerCase());
    const data = {};
    if (title !== t.title) data.title = title;
    if (t.slug === 'tong-quan-12-thi') data.rules = t.rules.map((r) => ({ ...r, detailMd: r.detailMd.replace(/^\| ([^|]+?) \([A-Za-z ]+\) \|/gm, '| $1 |') }));
    if (Object.keys(data).length) {
      console.log(t.status.padEnd(9), JSON.stringify(t.title), '→', JSON.stringify(title));
      ops.push(p.grammarTopic.update({ where: { id: t.id }, data }));
    }
  }
  if (!DRY) await p.$transaction(ops);
  console.log(DRY ? 'DRY' : 'OK', ops.length, 'ops', DRY ? '' : '· backup ' + file);
  await p.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await p.$disconnect();
  process.exit(1);
});
