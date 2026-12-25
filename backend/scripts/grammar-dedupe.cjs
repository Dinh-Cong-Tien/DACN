/**
 * Dọn chủ điểm ngữ pháp trùng: ẩn (ARCHIVED) 6 bài seed cũ mỏng đã có bài đầy đủ thay thế, gộp nhóm "Thì động từ" → "Thì", đặt lại tên cho rõ.
 * Câu luyện: mọi câu gắn tag bài cũ đều đã gắn tag bài giữ lại (kiểm tra trước khi ghi). Link cũ /app/grammar/<slug-cũ> được backend chuyển sang bài giữ lại (GRAMMAR_ALIASES).
 * Chạy: node scripts/grammar-dedupe.cjs [--apply]  (mặc định chỉ in; --apply sao lưu vào backups/grammar/ rồi ghi DB)
 */
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const ARCHIVE = {
  'cau-bi-dong': 'cau-truc-cau-bi-dong-passive-voice',
  'cau-dieu-kien': 'cau-truc-cau-dieu-kien-conditionals',
  'gioi-tu': 'gioi-tu-prepositions',
  'lien-tu': 'lien-tu-conjunctions',
  'menh-de-quan-he': 'menh-de-tinh-tu',
  'tu-loai-word-form': 'tu-loai-trong-toeic-parts-of-speech',
};
const UPDATE = {
  'thi-hien-tai-don': { category: 'Thì', title: 'So sánh Hiện tại đơn & Hiện tại tiếp diễn' },
  'hien-tai-hoan-thanh': { category: 'Thì', title: 'So sánh Hiện tại hoàn thành & Quá khứ đơn' },
  'present-simple': { title: 'Thì Hiện tại đơn (Present Simple)' },
  'menh-de-tinh-tu': { title: 'Mệnh đề tính từ / Mệnh đề quan hệ (Relative Clauses)' },
};

(async () => {
  const apply = process.argv.includes('--apply');
  const slugs = [...Object.keys(ARCHIVE), ...Object.values(ARCHIVE), ...Object.keys(UPDATE)];
  const rows = await p.grammarTopic.findMany({ where: { slug: { in: slugs }, deletedAt: null } });
  const by = Object.fromEntries(rows.map((r) => [r.slug, r]));
  for (const s of new Set(slugs)) if (!by[s]) throw new Error('Thiếu chủ điểm ' + s);
  // an toàn: không được còn câu chỉ gắn tag bài cũ
  for (const [a, b] of Object.entries(ARCHIVE)) {
    const [r] = await p.$queryRawUnsafe(
      `select count(*)::int n from questions where deleted_at is null and $1::uuid = any(tag_ids) and not ($2::uuid = any(tag_ids))`,
      by[a].tagId,
      by[b].tagId
    );
    if (r.n) throw new Error(`${a}: còn ${r.n} câu chỉ gắn tag cũ — cần gắn thêm tag ${b} trước`);
    console.log('ẩn', a, '→ dùng', b);
  }
  for (const [s, d] of Object.entries(UPDATE)) console.log('sửa', s, JSON.stringify(d));
  if (!apply) return console.log('(dry run — thêm --apply để ghi)');

  const dir = path.join(__dirname, '..', 'backups', 'grammar');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `dedupe-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(rows.map(({ id, slug, title, category, status }) => ({ id, slug, title, category, status })), null, 1));
  console.log('Đã sao lưu:', file);
  await p.$transaction([
    p.grammarTopic.updateMany({ where: { slug: { in: Object.keys(ARCHIVE) } }, data: { status: 'ARCHIVED' } }),
    ...Object.entries(UPDATE).map(([slug, data]) => p.grammarTopic.update({ where: { slug }, data })),
  ]);
  console.log('Xong');
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => p.$disconnect());
