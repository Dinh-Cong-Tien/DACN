/**
 * Nạp 10 đề TOEIC 2027 (200 câu/đề) từ Data/zenlish_2027_full/parsed_2027.json.
 *
 * Chạy độc lập (idempotent: bỏ qua nếu slug đã tồn tại):
 *   npx tsx prisma/seed/import-zenlish-2027.ts
 */
import path from 'node:path';
import type { ExamPart, SkillType } from '@prisma/client';
import { cut, dataPath, exists, insertMany, log, prisma, readJson, slugify, uuid } from './lib';
import type { SeedCtx } from './base';

const PARSED = () => dataPath('zenlish_2027_full', 'parsed_2027.json');

const PART_TITLES: Record<string, string> = {
  TOEIC_P1: 'Part 1 — Mô tả tranh',
  TOEIC_P2: 'Part 2 — Hỏi đáp',
  TOEIC_P3: 'Part 3 — Hội thoại',
  TOEIC_P4: 'Part 4 — Bài nói ngắn',
  TOEIC_P5: 'Part 5 — Hoàn thành câu',
  TOEIC_P6: 'Part 6 — Hoàn thành đoạn văn',
  TOEIC_P7: 'Part 7 — Đọc hiểu',
};

const PART_MIN: Record<string, number> = {
  TOEIC_P1: 4,
  TOEIC_P2: 9,
  TOEIC_P3: 17,
  TOEIC_P4: 15,
  TOEIC_P5: 10,
  TOEIC_P6: 8,
  TOEIC_P7: 57,
};

export async function importZenlish2027(ctx: Pick<SeedCtx, 'adminId' | 'headId'>) {
  const file = PARSED();
  if (!exists(file)) {
    log('Bỏ qua zenlish_2027_full: không tìm thấy', file);
    return;
  }

  const items = readJson(file) as {
    folder: string;
    title: string;
    questions: { no: number; part: ExamPart; skill: SkillType; stem: string; options: { key: string; text: string }[] }[];
  }[];

  const existingSlugs = new Set(
    (await prisma.mockTest.findMany({ where: { slug: { startsWith: 'zenlish-2027-' } }, select: { slug: true } })).map((m) => m.slug),
  );

  const questions: any[] = [];
  const mockTests: any[] = [];
  const links: any[] = [];
  const createdAt = new Date('2027-06-01T00:00:00.000Z');

  for (const item of items) {
    const slug = `zenlish-2027-${slugify(item.title)}`.slice(0, 95);
    if (existingSlugs.has(slug)) continue;
    existingSlugs.add(slug);

    const testId = uuid();
    const partCounts = new Map<ExamPart, number>();

    for (const q of item.questions) {
      const qId = uuid();
      questions.push({
        id: qId,
        examType: 'TOEIC',
        part: q.part,
        skill: q.skill,
        type: 'SINGLE_CHOICE',
        level: 'B2',
        stem: cut(q.stem, 4000),
        options: q.options,
        correctAnswer: { keys: ['A'] },
        status: 'PUBLISHED',
        authorId: ctx.adminId,
        reviewedById: ctx.headId,
      });
      links.push({ testId, questionId: qId, part: q.part, questionNo: q.no });
      partCounts.set(q.part, (partCounts.get(q.part) ?? 0) + 1);
    }

    const order: ExamPart[] = ['TOEIC_P1', 'TOEIC_P2', 'TOEIC_P3', 'TOEIC_P4', 'TOEIC_P5', 'TOEIC_P6', 'TOEIC_P7'];
    const sections = order
      .filter((p) => (partCounts.get(p) ?? 0) > 0)
      .map((p, idx) => ({
        part: p,
        title: PART_TITLES[p],
        skill: /P[1-4]$/.test(p) ? 'LISTENING' : 'READING',
        order: idx + 1,
        questions: partCounts.get(p) ?? 0,
        durationMin: PART_MIN[p],
      }));

    mockTests.push({
      id: testId,
      slug,
      title: item.title,
      examType: 'TOEIC',
      kind: 'FULL',
      level: 'B2',
      durationMin: 120,
      totalQuestions: item.questions.length,
      sections,
      isFree: true,
      tags: ['2027'],
      status: 'PUBLISHED',
      authorId: ctx.adminId,
      reviewedById: ctx.headId,
      createdAt,
    });
  }

  if (mockTests.length === 0) {
    log('zenlish_2027_full: không có đề mới cần nạp');
    return;
  }

  await insertMany(prisma.question, questions, 500);
  await insertMany(prisma.mockTest, mockTests);
  await insertMany(prisma.mockTestQuestion, links, 500);
  log('zenlish_2027_full imported:', mockTests.length, 'mockTests,', questions.length, 'questions');
}

if (require.main === module) {
  (async () => {
    const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
    if (!admin) throw new Error('Chưa có tài khoản ADMIN — chạy seed base trước');
    const ctx = { adminId: admin.id, headId: admin.id };
    await importZenlish2027(ctx);
    await prisma.$disconnect();
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
