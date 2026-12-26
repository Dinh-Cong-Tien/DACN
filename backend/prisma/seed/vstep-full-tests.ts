/**
 * Đề thi thử VSTEP — nguồn: data/real_data/exams của dự án (97 đề), chép nguyên vào prisma/seed/data/vstep-exams/exam-<n>.json:
 *   - 10 đề đủ 4 kỹ năng (Listening 35 câu, Reading 40 câu, Writing 2 bài, Speaking 3 phần) → kind FULL
 *   - 51 đề Đọc + Viết + Nói, 36 đề Viết + Nói (đề review theo trường) → kind MINI
 *   Phần thi trong file nhưng không có câu hỏi (vd Listening của đề HANU 32, VLU 43) được bỏ qua.
 * Tên trường lấy từ tiêu đề ("Đề thi VLU 100" → VLU), lưu ở tags[0] để lọc đề theo trường; đề không ghi trường → "Tổng hợp".
 *
 * Mỗi đề → MockTest, thời gian = tổng các kỹ năng có trong đề (Nghe 40 + Đọc 60 + Viết 60 + Nói 12):
 *   - Listening: mỗi phần 1 Passage (audio + tapescript) → câu SINGLE_CHOICE (VSTEP_L1..L3)
 *   - Reading: mỗi bài đọc 1 Passage → 10 câu SINGLE_CHOICE (VSTEP_R1..R4)
 *   - Writing: ESSAY (VSTEP_W1 thư, VSTEP_W2 bài luận) + rubric; gợi ý làm bài lưu vào explanationMd
 *   - Speaking: SPEAKING_RESPONSE (VSTEP_S1..S3) + rubric; ảnh Part 3 → imageUrl
 *
 * Chạy riêng (an toàn chạy lại: đề đã có slug thì bỏ qua):
 *     npx tsx prisma/seed/vstep-full-tests.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ExamPart } from '@prisma/client';
import { prisma, uuid, stripHtml, insertMany, log } from './lib';

type Mcq = { id: string; question: string; options: string[]; answer: number };
type Task = Record<string, any> & { id: string; questions?: Mcq[] };
type Exam = { id: string; title: string; sections: { type: 'listening' | 'reading' | 'writing' | 'speaking'; tasks: Task[] }[] };

const DIR = path.join(__dirname, 'data', 'vstep-exams');
const KEYS = ['A', 'B', 'C', 'D'];
const text = (h?: string | null) => (h ? stripHtml(h) : '');
export const PART_NAME: Record<string, [string, string]> = {
  VSTEP_L1: ['Listening Part 1', 'LISTENING'], VSTEP_L2: ['Listening Part 2', 'LISTENING'], VSTEP_L3: ['Listening Part 3', 'LISTENING'],
  VSTEP_R1: ['Reading Passage 1', 'READING'], VSTEP_R2: ['Reading Passage 2', 'READING'], VSTEP_R3: ['Reading Passage 3', 'READING'], VSTEP_R4: ['Reading Passage 4', 'READING'],
  VSTEP_W1: ['Writing Task 1', 'WRITING'], VSTEP_W2: ['Writing Task 2', 'WRITING'],
  VSTEP_S1: ['Speaking Part 1', 'SPEAKING'], VSTEP_S2: ['Speaking Part 2', 'SPEAKING'], VSTEP_S3: ['Speaking Part 3', 'SPEAKING'],
};
const READING_LEVEL = ['B1', 'B2', 'B2', 'C1'] as const;
const SKILL_MIN = { listening: 40, reading: 60, writing: 60, speaking: 12 } as const;
/** "Đề thi VLU 100" → VLU; "Đề thi 22" → null */
export const schoolOf = (title: string) => title.match(/Đề thi\s+([A-Za-zÀ-ỹ]+)\s+\d+/)?.[1] ?? null;
/** Có nội dung thật: Nghe/Đọc có câu hỏi, Viết/Nói có bài */
const hasContent = (s: Exam['sections'][number]) => (s.type === 'listening' || s.type === 'reading' ? s.tasks.some((t) => (t.questions ?? []).length > 0) : s.tasks.length > 0);
const skillLabel = (types: string[]) => (types.length === 4 ? '4 kỹ năng' : types.includes('reading') ? 'Đọc · Viết · Nói' : 'Viết · Nói');

/**
 * 1 phần Nghe / 1 bài Đọc → Passage + các câu SINGLE_CHOICE (chưa gắn examType/status/tag — bên gọi tự thêm).
 * Dùng chung với seed vstep-listening-sets.ts.
 */
export function mcqPassage(t: Task, part: ExamPart, skill: 'LISTENING' | 'READING', level: string, authorId: string | null) {
  const pid = uuid();
  const listening = skill === 'LISTENING';
  const passage = {
    id: pid, purpose: 'EXAM', examType: 'VSTEP', part, level, status: 'PUBLISHED', authorId,
    title: listening ? `${PART_NAME[part][0]} — ${text(t.instructions).replace(/^Directions:\s*/i, '').slice(0, 150)}` : text(t.passage?.title) || PART_NAME[part][0],
    contentMd: listening ? text(t.instructions) : text(t.passage?.text),
    audioUrl: listening ? t.media?.audio ?? null : null,
    transcript: listening ? text(t.tapescript) || null : null,
  };
  const questions = (t.questions ?? []).map((q, k) => ({
    id: uuid(), passageId: pid, orderInPassage: k + 1, part, skill, type: 'SINGLE_CHOICE', level,
    stem: text(q.question), options: q.options.map((o, j) => ({ key: KEYS[j], text: text(o) })), correctAnswer: { keys: [KEYS[q.answer]] },
    explanationMd: k === 0 && t.suggestion ? text(t.suggestion) : null,
  }));
  return { passage, questions };
}

export async function seedVstepFullTests() {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  const rubrics = new Map((await prisma.rubric.findMany({ where: { examType: 'VSTEP' }, select: { id: true, code: true } })).map((r) => [r.code, r.id]));
  const tagOf = async (slug: string) => (await prisma.skillTag.findUnique({ where: { slug }, select: { id: true } }))?.id;
  const TAG: Record<string, string | undefined> = {
    LISTENING: await tagOf('vstep-listening'), READING: await tagOf('vstep-reading'), WRITING: await tagOf('vstep-writing'), SPEAKING: await tagOf('vstep-speaking'),
  };
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
  let created = 0;

  for (const file of files) {
    const e: Exam = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    const num = e.id.replace(/\D/g, '');
    const slug = `vstep-de-thi-${num}`;
    const types = e.sections.filter(hasContent).map((s) => s.type);
    const school = schoolOf(e.title);
    const tags = [school ?? 'Tổng hợp', skillLabel(types)];
    const existing = await prisma.mockTest.findUnique({ where: { slug }, select: { id: true } });
    if (existing) {
      // đề đã nhập → chỉ cập nhật nhãn trường / kỹ năng
      await prisma.mockTest.update({ where: { slug }, data: { tags } });
      continue;
    }

    const testId = uuid();
    const passages: any[] = [];
    const questions: any[] = [];
    const links: { testId: string; questionId: string; part: ExamPart; questionNo: number }[] = [];
    const base = { examType: 'VSTEP' as const, source: 'ORIGINAL', status: 'PUBLISHED' as const, authorId: admin?.id ?? null };
    const push = (q: any) => {
      questions.push({ ...base, ...q, tagIds: TAG[q.skill] ? [TAG[q.skill]] : [] });
      links.push({ testId, questionId: q.id, part: q.part, questionNo: links.length + 1 });
    };
    const sec = (t: string) => e.sections.find((s) => s.type === t && hasContent(s))?.tasks ?? [];

    // Listening & Reading: 1 passage / phần (bài), câu trắc nghiệm 4 lựa chọn
    const mcqParts = [
      ...sec('listening').map((t, i) => ({ t, part: `VSTEP_L${i + 1}` as ExamPart, skill: 'LISTENING' as const, level: (['B1', 'B2', 'C1'] as const)[i] ?? 'B2' })),
      ...sec('reading').map((t, i) => ({ t, part: `VSTEP_R${i + 1}` as ExamPart, skill: 'READING' as const, level: READING_LEVEL[i] ?? 'B2' })),
    ];
    for (const { t, part, skill, level } of mcqParts) {
      const built = mcqPassage(t, part, skill, level, base.authorId);
      passages.push(built.passage);
      built.questions.forEach(push);
    }

    // Writing: Task 1 thư (20 phút, 120 từ), Task 2 bài luận (40 phút, 250 từ)
    sec('writing').forEach((t, i) => {
      const part = (i === 0 ? 'VSTEP_W1' : 'VSTEP_W2') as ExamPart;
      const stem = [text(t.title), text(t.content), text(t.description)].filter(Boolean).join('\n\n');
      push({
        id: uuid(), part, skill: 'WRITING', type: 'ESSAY', level: 'B2', stem, explanationMd: text(t.suggestion) || null,
        taskConfig: { title: i === 0 ? 'Task 1 — Viết thư / email' : 'Task 2 — Viết bài luận', minutes: i === 0 ? 20 : 40, minWords: Number(t.minWords) || (i === 0 ? 120 : 250) },
        rubricId: rubrics.get(i === 0 ? 'VSTEP_WRITING_T1' : 'VSTEP_WRITING_T2') ?? null,
      });
    });

    // Speaking: Part 1 tương tác xã hội (3'), Part 2 thảo luận giải pháp (4'), Part 3 phát triển chủ đề (5')
    sec('speaking').forEach((t, i) => {
      const part = (['VSTEP_S1', 'VSTEP_S2', 'VSTEP_S3'] as ExamPart[])[i];
      if (!part) return;
      const minutes = Number(t.timeLimit) || [3, 4, 5][i];
      let stem = '';
      if (i === 0) {
        const qs = (t.questions ?? []) as unknown as string[];
        const topics: string[] = t.topics ?? [];
        const half = Math.ceil(qs.length / 2);
        stem = topics.length >= 2
          ? `Topic 1: ${topics[0]}\n${qs.slice(0, half).map((q) => `- ${q}`).join('\n')}\n\nTopic 2: ${topics[1]}\n${qs.slice(half).map((q) => `- ${q}`).join('\n')}`
          : qs.map((q) => `- ${q}`).join('\n');
      } else if (i === 1) stem = text(t.situation);
      else {
        const ideas: string[] = t.mindmap?.ideas ?? [];
        stem = `Topic: ${t.topic}\n\n${t.mindmap?.title ?? 'Ideas'}:\n${ideas.map((x) => `- ${x}`).join('\n')}${t.followUp?.length ? `\n\nFollow-up questions:\n${(t.followUp as string[]).map((q) => `- ${q}`).join('\n')}` : ''}`;
      }
      push({
        id: uuid(), part, skill: 'SPEAKING', type: 'SPEAKING_RESPONSE', level: 'B2', stem, imageUrl: t.media?.image || null, explanationMd: text(t.suggestion) || null,
        taskConfig: { title: ['Part 1 — Tương tác xã hội', 'Part 2 — Thảo luận giải pháp', 'Part 3 — Phát triển chủ đề'][i], minutes, prepSec: i === 0 ? 0 : 60, responseSec: minutes * 60 },
        rubricId: rubrics.get(`VSTEP_SPEAKING_P${i + 1}`) ?? null,
      });
    });

    const used = [...new Set(links.map((l) => l.part))];
    await prisma.mockTest.create({
      data: {
        id: testId, slug, title: school ? `VSTEP — Đề ${school} ${num}` : `VSTEP — Đề thi ${num}`, examType: 'VSTEP', kind: types.length === 4 ? 'FULL' : 'MINI', level: 'B1–C1', year: 2026,
        durationMin: types.reduce((a, t) => a + SKILL_MIN[t], 0),
        totalQuestions: links.length,
        sections: used.map((p, i) => ({ part: p, title: PART_NAME[p]?.[0] ?? p, skill: PART_NAME[p]?.[1] ?? 'READING', order: i + 1, questions: links.filter((l) => l.part === p).length })),
        isFree: true, tags, status: 'PUBLISHED', authorId: base.authorId,
      },
    });
    await insertMany(prisma.passage, passages);
    await insertMany(prisma.question, questions);
    await insertMany(prisma.mockTestQuestion, links);
    created++;
    log(`vstep ${slug}: ${questions.length} câu (${passages.length} passage)`);
  }
  log(`vstep full tests: tạo mới ${created}/${files.length} đề`);
}

if (require.main === module) {
  seedVstepFullTests()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
