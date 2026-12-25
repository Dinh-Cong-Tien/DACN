/**
 * Ẩn câu hỏi có ảnh/audio không còn tồn tại (HEAD ≠ 200): bỏ khỏi đề thi thử, cập nhật sections/totalQuestions, chuyển câu sang ARCHIVED.
 * Chạy: node scripts/archive-missing-media.cjs [--apply]   (mặc định chỉ in; --apply sao lưu vào backups/media/ rồi ghi DB)
 * Khôi phục: dùng file sao lưu (mockTestQuestions, tests, questions) để tạo lại liên kết và đặt lại status/sections.
 */
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const head = async (u) => {
  for (let t = 0; t < 3; t++) {
    const s = await fetch(u, { method: 'HEAD' }).then((r) => r.status).catch(() => 0);
    if (s === 200) return 200;
    if (s === 400 || s === 404) return s; // file không tồn tại — không cần thử lại
  }
  return 0;
};

(async () => {
  const apply = process.argv.includes('--apply');
  const qs = await p.question.findMany({
    where: { deletedAt: null, status: 'PUBLISHED', OR: [{ imageUrl: { startsWith: 'http' } }, { audioUrl: { startsWith: 'http' } }] },
    select: { id: true, part: true, imageUrl: true, audioUrl: true },
  });
  const bad = new Set();
  let i = 0;
  const worker = async () => {
    while (i < qs.length) {
      const q = qs[i++];
      for (const u of [q.imageUrl, q.audioUrl]) if (u?.startsWith('http') && [400, 404].includes(await head(u))) bad.add(q.id);
    }
  };
  await Promise.all(Array.from({ length: 24 }, worker));
  const ids = [...bad];
  console.log('Đã kiểm tra', qs.length, 'câu · media hỏng:', ids.length);
  if (!ids.length) return;

  const links = await p.mockTestQuestion.findMany({ where: { questionId: { in: ids } } });
  const testIds = [...new Set(links.map((l) => l.testId))];
  const tests = await p.mockTest.findMany({ where: { id: { in: testIds } }, select: { id: true, title: true, totalQuestions: true, sections: true } });
  const plan = tests.map((t) => {
    const mine = links.filter((l) => l.testId === t.id);
    const byPart = {};
    for (const l of mine) byPart[l.part] = (byPart[l.part] || 0) + 1;
    const sections = t.sections
      .map((s) => ({ ...s, questions: s.questions - (byPart[s.part] || 0) }))
      .filter((s) => s.questions > 0)
      .map((s, k) => ({ ...s, order: k + 1 }));
    return { id: t.id, title: t.title, removed: mine.length, totalQuestions: t.totalQuestions - mine.length, sections };
  });
  for (const x of plan) console.log(`${x.title}: bỏ ${x.removed} câu → ${x.totalQuestions} câu`);
  if (!apply) return console.log('(dry run — thêm --apply để ghi)');

  const dir = path.join(__dirname, '..', 'backups', 'media');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `archive-missing-media-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const questions = await p.question.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, imageUrl: true, audioUrl: true } });
  fs.writeFileSync(file, JSON.stringify({ mockTestQuestions: links, tests, questions }, null, 1));
  console.log('Đã sao lưu:', file);

  await p.$transaction([
    p.mockTestQuestion.deleteMany({ where: { questionId: { in: ids } } }),
    ...plan.map((x) => p.mockTest.update({ where: { id: x.id }, data: { totalQuestions: x.totalQuestions, sections: x.sections } })),
    p.question.updateMany({ where: { id: { in: ids } }, data: { status: 'ARCHIVED' } }),
  ]);
  console.log('Xong:', ids.length, 'câu ARCHIVED,', links.length, 'liên kết đề bị bỏ,', plan.length, 'đề cập nhật');
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => p.$disconnect());
