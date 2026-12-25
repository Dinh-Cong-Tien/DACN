/**
 * Nối dòng transcript bị tách sau danh xưng ("Ms.\nLarkin" → "Ms. Larkin"). Chỉ Mr/Mrs/Ms/Dr/Prof — các từ này không đứng cuối câu.
 * Chạy: node scripts/fix-transcript-titles.cjs [--apply]  (--apply sao lưu vào backups/transcripts/ rồi ghi DB)
 */
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
const RE = /\b(Mr|Mrs|Ms|Dr|Prof)\.[ \t]*\n\s*/g;
(async () => {
  const apply = process.argv.includes('--apply');
  const pas = await p.passage.findMany({ where: { transcript: { contains: '.\n' } }, select: { id: true, transcript: true } });
  const qs = await p.question.findMany({ where: { transcript: { contains: '.\n' } }, select: { id: true, transcript: true } });
  const fix = (rows) => rows.filter((r) => RE.test(r.transcript) && (RE.lastIndex = 0, true)).map((r) => ({ id: r.id, before: r.transcript, after: r.transcript.replace(RE, '$1. ') }));
  RE.lastIndex = 0;
  const P = fix(pas), Q = fix(qs);
  console.log('passages', P.length, '· questions', Q.length);
  for (const x of [...P, ...Q].slice(0, 3)) console.log(JSON.stringify(x.after.match(/.{0,30}\b(?:Mr|Mrs|Ms|Dr|Prof)\. .{0,30}/)?.[0]));
  if (!apply) return console.log('(dry run — thêm --apply để ghi)');
  const dir = path.join(__dirname, '..', 'backups', 'transcripts');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `titles-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify({ passages: P.map(({ id, before }) => ({ id, transcript: before })), questions: Q.map(({ id, before }) => ({ id, transcript: before })) }));
  console.log('Đã sao lưu:', file);
  await p.$transaction([...P.map((x) => p.passage.update({ where: { id: x.id }, data: { transcript: x.after } })), ...Q.map((x) => p.question.update({ where: { id: x.id }, data: { transcript: x.after } }))]);
  console.log('Xong');
})()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => p.$disconnect());
