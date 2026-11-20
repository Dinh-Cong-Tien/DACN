/**
 * Gắn nhãn dạng câu hỏi Part 7 (skill_tags toeic-p7-type-*) cho câu Part 7 chưa có nhãn dạng — theo mẫu câu hỏi.
 * Không ghi đè nhãn đã có (admin chỉnh tay hoặc bộ đề soạn sẵn); chạy lại nhiều lần không đổi thêm:
 *   npx tsx prisma/seed/p7-question-types.ts
 */
import { prisma } from './lib';
import { P7_TYPES, P7_TYPE_META, p7TypeOf, type P7Type } from '../../src/modules/learner/reading-types';

/** Tạo / lấy 9 nhãn dạng câu Part 7 (con của toeic-p7 nếu có) → map dạng → tag id */
export async function ensureP7TypeTags(): Promise<Record<P7Type, string>> {
  const parent = await prisma.skillTag.findUnique({ where: { slug: 'toeic-p7' }, select: { id: true } });
  const out = {} as Record<P7Type, string>;
  for (const t of P7_TYPES) {
    const m = P7_TYPE_META[t];
    const tag = await prisma.skillTag.upsert({
      where: { slug: m.slug },
      create: { slug: m.slug, name: `Part 7 · ${m.name}`, skill: 'READING', examType: 'TOEIC', parentId: parent?.id },
      update: {},
      select: { id: true },
    });
    out[t] = tag.id;
  }
  return out;
}

export async function applyP7QuestionTypes(): Promise<string> {
  const tags = await ensureP7TypeTags();
  const typeTagIds = new Set(Object.values(tags));
  const qs = await prisma.question.findMany({ where: { part: 'TOEIC_P7', deletedAt: null }, select: { id: true, stem: true, tagIds: true } });
  const count = Object.fromEntries(P7_TYPES.map((t) => [t, 0])) as Record<P7Type, number>;
  let changed = 0;
  for (const q of qs) {
    if (q.tagIds.some((id) => typeTagIds.has(id))) continue;
    const t = p7TypeOf(q.stem);
    count[t]++;
    changed++;
    await prisma.question.update({ where: { id: q.id }, data: { tagIds: [...q.tagIds, tags[t]] } });
  }
  return changed ? `Gắn dạng cho ${changed} câu Part 7: ${P7_TYPES.map((t) => `${t} ${count[t]}`).join(', ')}` : 'Câu Part 7 đã có nhãn dạng';
}

if (require.main === module)
  applyP7QuestionTypes()
    .then((r) => console.log(r))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
