/**
 * Nạp bộ đề từ Data/playwright_test/zenlish/zenlish_toeic (135 file JSON).
 * Tự động nhận diện năm từ URL media (/uploads/YYYY/) để gán createdAt đúng năm.
 * Lưu ý: dữ liệu nguồn không có đáp án đúng nên mặc định correctAnswer = { keys: ['A'] }.
 *
 * Chạy độc lập (idempotent: bỏ qua nếu slug đã tồn tại):
 *   npx tsx prisma/seed/import-zenlish.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ExamPart, SkillType } from '@prisma/client';
import { cut, dataPath, exists, insertMany, log, prisma, readJson, slugify, stripHtml, uuid } from './lib';
import type { SeedCtx } from './base';

const DIR = () => dataPath('playwright_test', 'zenlish', 'zenlish_toeic');

function detectSection(title: string): string {
  const t = title.toUpperCase();
  for (const y of ['2027', '2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018']) {
    if (t.includes(y)) return y;
  }
  if (t.includes('ĐẦU VÀO') || t.includes('DAU VAO')) return 'TEST ĐẦU VÀO';
  if (t.includes('HACKER 3')) return 'HACKER TOEIC 3';
  if (t.includes('HACKER 2')) return 'HACKER TOEIC 2';
  if (/^BE_/i.test(title)) return 'Beginner';
  if (/^CA_/i.test(title)) return 'Camp';
  if (/^FO_/i.test(title)) return 'Foundation';
  if (/^SUB/i.test(title) || /\bSUB\b/i.test(title)) return 'Sub';
  return 'Khác';
}

function mapPart(termName: string, termType: string): { part: ExamPart; skill: SkillType } {
  const t = (termName || '').toLowerCase();
  if (t.includes('part 1')) return { part: 'TOEIC_P1', skill: 'LISTENING' };
  if (t.includes('part 2')) return { part: 'TOEIC_P2', skill: 'LISTENING' };
  if (t.includes('part 3')) return { part: 'TOEIC_P3', skill: 'LISTENING' };
  if (t.includes('part 4')) return { part: 'TOEIC_P4', skill: 'LISTENING' };
  if (t.includes('part 5')) return { part: 'TOEIC_P5', skill: 'READING' };
  if (t.includes('part 6')) return { part: 'TOEIC_P6', skill: 'READING' };
  if (t.includes('part 7')) return { part: 'TOEIC_P7', skill: 'READING' };
  return termType === 'listening'
    ? { part: 'TOEIC_P4', skill: 'LISTENING' }
    : { part: 'TOEIC_P5', skill: 'READING' };
}

export async function importZenlish(ctx: Pick<SeedCtx, 'adminId' | 'headId'>) {
  const dir = DIR();
  if (!exists(dir)) {
    log('Bỏ qua zenlish: không tìm thấy', dir);
    return;
  }

  const existingSlugs = new Set(
    (await prisma.mockTest.findMany({ where: { slug: { startsWith: 'zenlish-' } }, select: { slug: true } })).map((m) => m.slug),
  );

  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const questions: any[] = [];
  const mockTests: any[] = [];
  const links: any[] = [];

  for (const file of files) {
    const data = readJson(path.join(dir, file));
    const rawTitle = (data.title || file.replace(/\.json$/i, '')).replace(/[⟶\s]+/g, ' ').trim();
    const slug = `zenlish-${slugify(rawTitle)}`.slice(0, 95);
    if (existingSlugs.has(slug)) continue;
    existingSlugs.add(slug);

    const sectionTag = detectSection(rawTitle);
    const yearNum = /^20\d{2}$/.test(sectionTag) ? Number(sectionTag) : 2026;
    const createdAt = new Date(`${yearNum}-06-01T00:00:00.000Z`);
    const testId = uuid();
    const sections: any[] = [];
    let qNo = 0;

    for (let i = 0; i < (data.parts || []).length; i++) {
      const p = data.parts[i];
      const { part, skill } = mapPart(p.term_name, p.term_type);
      const qs = Object.values(p.questions || {}) as any[];
      let partCount = 0;

      for (const q of qs) {
        const subQs = q.sub_questions?.length ? q.sub_questions : [{ title: q.title || '', answer: [] }];
        for (const sq of subQs) {
          const opts = (sq.answer || []).map((a: any) => ({
            key: String(a.choice || 'A').trim(),
            text: stripHtml(String(a.choice_answer || '')) || `Option ${a.choice || 'A'}`,
          }));
          if (opts.length < 2) continue;

          const qId = uuid();
          const stemText = [stripHtml(q.content || ''), stripHtml(sq.title || q.title || '')]
            .filter(Boolean)
            .join('\n')
            .trim() || `Question ${qNo + 1}`;

          questions.push({
            id: qId,
            examType: 'TOEIC',
            part,
            skill,
            type: 'SINGLE_CHOICE',
            level: 'B1',
            stem: cut(stemText, 4000),
            options: opts,
            correctAnswer: { keys: [opts[0].key] },
            audioUrl: q.audio_url || null,
            status: 'PUBLISHED',
            authorId: ctx.adminId,
            reviewedById: ctx.headId,
          });
          links.push({ testId, questionId: qId, part, questionNo: ++qNo });
          partCount++;
        }
      }

      if (partCount > 0) {
        sections.push({
          part,
          title: p.term_name || part,
          skill,
          order: sections.length + 1,
          questions: partCount,
          durationMin: Math.max(5, Math.round(partCount * 1.0)),
        });
      }
    }

    if (qNo === 0) continue;
    mockTests.push({
      id: testId,
      slug,
      title: cut(rawTitle, 200),
      examType: 'TOEIC',
      kind: 'MINI',
      level: 'B1',
      durationMin: Math.max(10, Math.round(qNo * 1.0)),
      totalQuestions: qNo,
      sections,
      isFree: true,
      tags: [sectionTag],
      status: 'PUBLISHED',
      authorId: ctx.adminId,
      reviewedById: ctx.headId,
      createdAt,
    });
  }

  if (mockTests.length === 0) {
    log('zenlish: không có đề mới cần nạp');
    return;
  }

  await insertMany(prisma.question, questions, 500);
  await insertMany(prisma.mockTest, mockTests);
  await insertMany(prisma.mockTestQuestion, links, 500);
  log('zenlish imported:', mockTests.length, 'mockTests,', questions.length, 'questions');
}

if (require.main === module) {
  (async () => {
    const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
    if (!admin) throw new Error('Chưa có tài khoản ADMIN — chạy seed base trước');
    const ctx = { adminId: admin.id, headId: admin.id };
    await importZenlish(ctx);
    await prisma.$disconnect();
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
