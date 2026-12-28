/**
 * Nạp bộ đề luyện từ Data/playwright_test/englishteststore (Listening Tests & Reading Tests),
 * gộp thành 1 MockTest tổng hợp gồm 2 phần Listening & Reading.
 *
 * Chạy độc lập (idempotent: bỏ qua nếu đã có slug):
 *   npx tsx prisma/seed/import-englishteststore.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CefrLevel, ExamPart, SkillType } from '@prisma/client';
import { cut, dataPath, exists, insertMany, log, prisma, readText, uuid } from './lib';
import type { SeedCtx } from './base';

const BASE = () => dataPath('playwright_test', 'englishteststore');
const KEYS = ['A', 'B', 'C', 'D'];
const SLUG = 'ets-tong-hop-listening-reading';

type ParsedQ = {
  no: number;
  stem: string;
  options: { key: string; text: string }[];
  correctKey: string;
};

type ParsedQuiz = {
  title: string;
  questions: ParsedQ[];
};

function inferLevel(name: string): CefrLevel {
  const s = name.toLowerCase();
  if (s.includes('elementary') || s.includes('easy') || s.includes('grade 6')) return 'A2';
  if (s.includes('pre-intermediate') || s.includes('grade 9')) return 'B1';
  if (s.includes('intermediate') || s.includes('medium') || s.includes('grade 10')) return 'B2';
  if (s.includes('advanced') || s.includes('hard') || s.includes('grade 12')) return 'C1';
  return 'B1';
}

function parseTxtFile(filePath: string, fallbackTitle: string): ParsedQuiz[] {
  const lines = readText(filePath).split(/\r?\n/);
  const quizzes: ParsedQuiz[] = [];
  let current: ParsedQuiz = { title: fallbackTitle, questions: [] };
  let curQ: ParsedQ | null = null;
  let stemLines: string[] = [];

  const flushQ = () => {
    if (!curQ) return;
    curQ.stem = stemLines.join('\n').trim();
    if (curQ.stem && curQ.options.length >= 2 && curQ.correctKey) {
      current.questions.push(curQ);
    }
    curQ = null;
    stemLines = [];
  };

  const flushQuiz = () => {
    flushQ();
    if (current.questions.length > 0) quizzes.push(current);
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const quizMatch = /^===\s*(.+?)\s*===$/.exec(line.trim());
    if (quizMatch) {
      flushQuiz();
      const t = quizMatch[1].trim();
      current = {
        title: t === 'Untitled Quiz' ? fallbackTitle : t,
        questions: [],
      };
      continue;
    }

    const qMatch = /^Câu\s+(\d+)\s*:\s*(.*)$/.exec(line.trim());
    if (qMatch) {
      flushQ();
      curQ = {
        no: Number(qMatch[1]),
        stem: '',
        options: [],
        correctKey: '',
      };
      if (qMatch[2].trim()) stemLines.push(qMatch[2].trim());
      continue;
    }

    if (!curQ) continue;

    const optMatch = /^\s*([A-D])\.\s*(\[ĐÚNG\])?\s*(.+)$/.exec(line);
    if (optMatch) {
      const key = optMatch[1];
      const isCorrect = Boolean(optMatch[2]);
      const text = optMatch[3].trim();
      curQ.options.push({ key, text });
      if (isCorrect) curQ.correctKey = key;
      continue;
    }

    if (line.trim()) {
      stemLines.push(line.trim());
    }
  }

  flushQuiz();
  return quizzes;
}

export async function importEnglishTestStore(ctx: Pick<SeedCtx, 'adminId' | 'headId'>) {
  const base = BASE();
  if (!exists(base)) {
    log('Bỏ qua englishteststore: không tìm thấy', base);
    return;
  }

  const existed = await prisma.mockTest.findUnique({ where: { slug: SLUG }, select: { id: true } });
  if (existed) {
    log('englishteststore: đề tổng hợp đã tồn tại');
    return;
  }

  const folders: { dir: string; skill: SkillType; part: ExamPart; label: string }[] = [
    { dir: path.join(base, 'Listening Tests'), skill: 'LISTENING', part: 'TOEIC_P4', label: 'Listening' },
    { dir: path.join(base, 'Reading Tests'), skill: 'READING', part: 'TOEIC_P7', label: 'Reading' },
  ];

  const testId = uuid();
  const questions: any[] = [];
  const links: any[] = [];
  const sectionCounts: Record<string, number> = { LISTENING: 0, READING: 0 };
  let qNo = 0;

  for (const folder of folders) {
    if (!exists(folder.dir)) continue;
    const files = fs.readdirSync(folder.dir).filter((f) => f.endsWith('.txt')).sort();

    for (const file of files) {
      const baseName = file.replace(/\.txt$/i, '').trim();
      const quizzes = parseTxtFile(path.join(folder.dir, file), baseName);
      const level = inferLevel(baseName);

      for (const quiz of quizzes) {
        for (const q of quiz.questions) {
          const qId = uuid();
          questions.push({
            id: qId,
            examType: 'TOEIC',
            part: folder.part,
            skill: folder.skill,
            type: 'SINGLE_CHOICE',
            level,
            stem: cut(`[${quiz.title}] ${q.stem}`, 4000),
            options: q.options.map((o, idx) => ({ key: KEYS[idx] ?? o.key, text: o.text })),
            correctAnswer: { keys: [q.correctKey] },
            status: 'PUBLISHED',
            authorId: ctx.adminId,
            reviewedById: ctx.headId,
          });
          links.push({ testId, questionId: qId, part: folder.part, questionNo: ++qNo });
          sectionCounts[folder.skill]++;
        }
      }
    }
  }

  if (qNo === 0) return;

  await insertMany(prisma.question, questions, 500);
  await prisma.mockTest.create({
    data: {
      id: testId,
      slug: SLUG,
      title: 'Tổng hợp Listening & Reading (Luyện tập)',
      examType: 'TOEIC',
      kind: 'MINI',
      level: 'B1',
      durationMin: 120,
      totalQuestions: qNo,
      sections: [
        { part: 'TOEIC_P4', title: 'Listening', skill: 'LISTENING', order: 1, questions: sectionCounts.LISTENING, durationMin: 45 },
        { part: 'TOEIC_P7', title: 'Reading', skill: 'READING', order: 2, questions: sectionCounts.READING, durationMin: 75 },
      ],
      isFree: true,
      tags: ['Listening', 'Reading'],
      status: 'PUBLISHED',
      authorId: ctx.adminId,
      reviewedById: ctx.headId,
    },
  });
  await insertMany(prisma.mockTestQuestion, links, 500);
  log('englishteststore imported 1 combined mockTest:', qNo, 'questions', sectionCounts);
}

if (require.main === module) {
  (async () => {
    const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
    if (!admin) throw new Error('Chưa có tài khoản ADMIN — chạy seed base trước');
    const ctx = { adminId: admin.id, headId: admin.id };
    await importEnglishTestStore(ctx);
    await prisma.$disconnect();
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
