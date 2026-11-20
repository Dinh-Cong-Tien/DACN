/**
 * Bộ đề Reading soạn sẵn có văn bản gốc tiếng Anh (data/toeic-p7-double.ts, toeic-p7-triple.ts, toeic-p6-sets.ts):
 * - Part 7 đoạn kép / ba: các văn bản nối bằng dòng '---' (giao diện hiện thành tab "Văn bản 1 / 2 / 3"); câu gắn nhãn dạng.
 * - Part 6: 1 đoạn văn 4 chỗ trống -- (1) -- … -- (4) --, câu thứ tự theo chỗ trống.
 * Đăng ở trạng thái PUBLISHED, nguồn ORIGINAL. Đoạn đã có (cùng nội dung) thì bỏ qua — chạy lại không tạo trùng:
 *   npx tsx prisma/seed/reading-sets.ts
 */
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import type { Prisma } from '@prisma/client';
import { prisma } from './lib';
import { ensureP7TypeTags } from './p7-question-types';

type P7Set = { slug: string; kind: 'DOUBLE' | 'TRIPLE'; title: string; docs: { label: string; text: string }[]; questions: { stem: string; options: string[]; answer: string; type: string; explanation: string; translationVi: string }[] };
type P6Set = { slug: string; title: string; label: string; text: string; questions: { blank: number; options: string[]; answer: string; kind: string; explanation: string; translationVi: string }[] };

/** Nạp file dữ liệu nếu đã có (các bộ được soạn dần) */
async function load<T>(file: string, key: string): Promise<T[]> {
  const p = path.join(__dirname, 'data', file);
  if (!fs.existsSync(p)) return [];
  const m = (await import(pathToFileURL(p).href)) as Record<string, T[]>;
  return m[key] ?? [];
}

const KEYS = ['A', 'B', 'C', 'D'];
export const multiContent = (docs: { label: string; text: string }[]) => docs.map((d) => `**${d.label}**\n\n${d.text.trim()}`).join('\n\n---\n\n');

export async function applyReadingSets(): Promise<string[]> {
  const log: string[] = [];
  const typeTags = await ensureP7TypeTags();
  const tag = async (slug: string) => (await prisma.skillTag.findUnique({ where: { slug }, select: { id: true } }))?.id;
  const p7Tag = await tag('toeic-p7');
  const p6Tag = await tag('toeic-p6');
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', deletedAt: null }, select: { id: true } });

  const sets7 = [...(await load<P7Set>('toeic-p7-double.ts', 'P7_DOUBLE')), ...(await load<P7Set>('toeic-p7-triple.ts', 'P7_TRIPLE'))];
  for (const s of sets7) {
    const contentMd = multiContent(s.docs);
    if (await prisma.passage.findFirst({ where: { contentMd, deletedAt: null }, select: { id: true } })) continue;
    await prisma.$transaction(async (tx) => {
      const p = await tx.passage.create({ data: { purpose: 'EXAM', examType: 'TOEIC', part: 'TOEIC_P7', title: s.title, contentMd, level: 'B2', status: 'PUBLISHED', isFree: true, authorId: admin?.id } });
      for (const [i, q] of s.questions.entries()) {
        const t = (q.type in typeTags ? q.type : 'DETAIL') as keyof typeof typeTags;
        await tx.question.create({
          data: {
            passageId: p.id,
            orderInPassage: i + 1,
            examType: 'TOEIC',
            part: 'TOEIC_P7',
            skill: 'READING',
            type: 'SINGLE_CHOICE',
            level: 'B2',
            tagIds: [p7Tag, typeTags[t]].filter((x): x is string => !!x),
            stem: q.stem,
            options: q.options.map((text, k) => ({ key: KEYS[k], text })) as unknown as Prisma.InputJsonValue,
            correctAnswer: { keys: [q.answer] },
            explanationMd: q.explanation,
            translationVi: q.translationVi,
            source: 'ORIGINAL',
            status: 'PUBLISHED',
            authorId: admin?.id,
          },
        });
      }
    });
    log.push(`Part 7 ${s.kind === 'TRIPLE' ? 'đoạn ba' : 'đoạn kép'}: ${s.slug} (${s.questions.length} câu)`);
  }

  for (const s of await load<P6Set>('toeic-p6-sets.ts', 'P6_SETS')) {
    const contentMd = `**${s.label}**\n\n${s.text.trim()}`;
    if (await prisma.passage.findFirst({ where: { contentMd, deletedAt: null }, select: { id: true } })) continue;
    await prisma.$transaction(async (tx) => {
      const p = await tx.passage.create({ data: { purpose: 'EXAM', examType: 'TOEIC', part: 'TOEIC_P6', title: s.title, contentMd, level: 'B1', status: 'PUBLISHED', isFree: true, authorId: admin?.id } });
      for (const q of [...s.questions].sort((a, b) => a.blank - b.blank)) {
        await tx.question.create({
          data: {
            passageId: p.id,
            orderInPassage: q.blank,
            examType: 'TOEIC',
            part: 'TOEIC_P6',
            skill: 'READING',
            type: 'SINGLE_CHOICE',
            level: 'B1',
            tagIds: p6Tag ? [p6Tag] : [],
            stem: q.kind === 'SENTENCE' ? `Chọn câu phù hợp nhất cho chỗ trống -- (${q.blank}) --.` : `Chọn đáp án đúng cho chỗ trống -- (${q.blank}) --.`,
            options: q.options.map((text, k) => ({ key: KEYS[k], text })) as unknown as Prisma.InputJsonValue,
            correctAnswer: { keys: [q.answer] },
            explanationMd: q.explanation,
            translationVi: q.translationVi,
            source: 'ORIGINAL',
            status: 'PUBLISHED',
            authorId: admin?.id,
          },
        });
      }
    });
    log.push(`Part 6: ${s.slug} (${s.questions.length} câu)`);
  }
  return log;
}

if (require.main === module)
  applyReadingSets()
    .then((r) => console.log(r.length ? `Đã thêm ${r.length} bộ đề Reading\n${r.join('\n')}` : 'Bộ đề Reading đã có đủ'))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
