/**
 * Câu dẫn tiếng Việt trong đề TOEIC (do lúc nhập đề tự sinh) → câu dẫn tiếng Anh kiểu ETS. Có sao lưu.
 *   npx tsx scripts/fix-exam-stems.ts [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/lib/prisma';

const RULES: { re: RegExp; to: (m: RegExpMatchArray) => string }[] = [
  { re: /^Chọn câu mô tả đúng nhất bức tranh\.?$/, to: () => 'Select the one statement that best describes what you see in the picture.' },
  { re: /^Nghe câu hỏi và chọn câu trả lời phù hợp nhất\.?$/, to: () => 'Select the best response to the question or statement.' },
  { re: /^Chọn đáp án phù hợp điền vào chỗ trống số (\d+)\.?$/, to: (m) => `Choose the best answer to complete blank (${m[1]}).` },
  { re: /^Chọn câu phù hợp nhất cho chỗ trống -+ ?\((\d+)\) ?-+\.?$/, to: (m) => `Choose the sentence that best fits blank (${m[1]}).` },
];

(async () => {
  const rows = await prisma.question.findMany({ where: { examType: 'TOEIC', deletedAt: null, OR: [{ stem: { startsWith: 'Chọn' } }, { stem: { startsWith: 'Nghe' } }] }, select: { id: true, stem: true } });
  const ups = rows.flatMap((r) => {
    const s = (r.stem ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
    for (const { re, to } of RULES) {
      const m = s.match(re);
      if (m) return [{ id: r.id, old: r.stem, next: to(m) }];
    }
    return [];
  });
  console.log(`Câu dẫn tiếng Việt khớp mẫu: ${ups.length}/${rows.length}`);
  if (!process.argv.includes('--apply')) return console.log(ups.slice(0, 3));
  const dir = path.join('backups', 'exam-stems');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(ups.map(({ id, old }) => ({ id, stem: old }))));
  for (let i = 0; i < ups.length; i += 100) await prisma.$transaction(ups.slice(i, i + 100).map((u) => prisma.question.update({ where: { id: u.id }, data: { stem: u.next } })));
  console.log('Đã cập nhật', ups.length, '· sao lưu', file);
})().finally(() => prisma.$disconnect());
