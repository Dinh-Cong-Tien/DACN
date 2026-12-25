/**
 * Thay câu ví dụ khuôn "The team discussed <từ> during the departmental briefing." bằng câu thật lấy từ kho đề (lời thoại, phương án, bài đọc)
 * có chứa đúng từ đó + bản dịch máy. Không tìm được câu thật → bỏ trống ví dụ (giao diện ẩn khối ví dụ) thay vì giữ câu sai nghĩa.
 * Chạy: node scripts/fix-template-examples.cjs [--apply]  (--apply sao lưu vào backups/vocab/ rồi ghi DB)
 */
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
const TEMPLATE = 'during the departmental briefing';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const VI = /[à-ỹđ]/i;
const BAD = /_{2,}|-{3,}|\(\s*[A-D]\s*\)|\[|\]|https?:|@|\b(Question|Questions)\s+\d/i;

/** câu ứng viên từ kho đề: tách theo dòng/câu, chỉ câu tiếng Anh hoàn chỉnh 6–24 từ */
async function corpus() {
  const out = new Set();
  const add = (t) => {
    if (!t) return;
    for (const line of t.split(/\n+/)) {
      const l = line.replace(/^(Man|Woman|M|W|Speaker\s*\d*|Narrator)\s*\d*\s*:\s*/i, '').replace(/^\(([A-D])\)\s*/, '').trim();
      for (const s of l.match(/[^.!?]+[.!?]/g) ?? []) {
        const x = s.trim();
        const n = x.split(/\s+/).length;
        if (n >= 6 && n <= 24 && /^[A-Z"']/.test(x) && !VI.test(x) && !BAD.test(x)) out.add(x);
      }
    }
  };
  const ps = await p.passage.findMany({ select: { transcript: true, contentMd: true } });
  for (const r of ps) {
    add(r.transcript);
    if (r.contentMd && !VI.test(r.contentMd.slice(0, 400))) add(r.contentMd);
  }
  const qs = await p.question.findMany({ where: { deletedAt: null, status: 'PUBLISHED' }, select: { transcript: true, options: true } });
  for (const q of qs) {
    add(q.transcript);
    for (const o of q.options ?? []) if (typeof o?.text === 'string') add(o.text);
  }
  return [...out];
}

async function translate(q) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(`https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=vi&q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (r.ok) {
        const j = await r.json();
        const v = Array.isArray(j) ? j[0] : null;
        const s = typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : null;
        if (s && s.toLowerCase() !== q.toLowerCase()) return s;
      }
    } catch {}
    await new Promise((res) => setTimeout(res, 800));
  }
  return null;
}

(async () => {
  const apply = process.argv.includes('--apply');
  const words = await p.word.findMany({ where: { createdById: null, exampleEn: { contains: TEMPLATE } }, select: { id: true, headword: true, exampleEn: true, exampleVi: true } });
  const sents = await corpus();
  console.log('từ dùng câu khuôn:', words.length, '· câu thật trong kho:', sents.length);
  const plan = words.map((w) => {
    const hw = w.headword.trim();
    const re = new RegExp(`\\b${esc(hw)}\\b`, 'i');
    const hits = sents.filter((s) => re.test(s));
    // ưu tiên câu ngắn vừa phải (10–16 từ), ổn định giữa các lần chạy
    hits.sort((a, b) => Math.abs(a.split(/\s+/).length - 13) - Math.abs(b.split(/\s+/).length - 13) || a.localeCompare(b));
    return { ...w, next: hits[0] ?? null };
  });
  const found = plan.filter((x) => x.next);
  console.log('tìm được câu thật:', found.length, '· bỏ trống:', plan.length - found.length);
  for (const x of found.slice(0, 8)) console.log(`  ${x.headword} → ${x.next}`);
  console.log('  bỏ trống ví dụ:', plan.filter((x) => !x.next).slice(0, 15).map((x) => x.headword).join(', '));
  if (!apply) return console.log('(dry run — thêm --apply để ghi)');

  let i = 0;
  const worker = async () => {
    while (i < found.length) {
      const x = found[i++];
      x.vi = await translate(x.next);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  const dir = path.join(__dirname, '..', 'backups', 'vocab');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `template-examples-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(words, null, 1));
  console.log('Đã sao lưu:', file);
  const ops = plan.map((x) => p.word.update({ where: { id: x.id }, data: x.next ? { exampleEn: x.next, exampleVi: x.vi ?? null } : { exampleEn: null, exampleVi: null } }));
  for (let k = 0; k < ops.length; k += 100) await p.$transaction(ops.slice(k, k + 100));
  console.log('Xong:', found.length, 'câu thật (', found.filter((x) => x.vi).length, 'có bản dịch ),', plan.length - found.length, 'bỏ trống');
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => p.$disconnect());
