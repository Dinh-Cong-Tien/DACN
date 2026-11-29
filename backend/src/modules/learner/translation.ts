/**
 * Luyện dịch Việt → Anh (VSTEP) — 276 bài / 4.952 câu.
 * Nội dung: backend/content/vstep-translation.json (chuẩn hoá từ data/real_data/translation), chỉ đọc → nạp một lần vào bộ nhớ.
 *   - GRAMMAR: 33 bài theo cấu trúc ngữ pháp (có gợi ý từng câu)
 *   - LETTER:  dịch thư Task 1 (trang trọng / thân mật) theo B1–C1, kèm đề bài gốc
 *   - ESSAY:   dịch bài luận Task 2 (6 dạng) theo B1–C1, kèm đề bài gốc
 * Tiến độ: bảng translation_progress — mỗi (học viên, bài, câu) một dòng: điểm cao nhất, số lần thử, đã xem đáp án.
 * Câu "đạt" khi điểm ≥ 70 (so khớp từ theo LCS với câu mẫu, chấm ở frontend; backend kẹp 0–100 và giữ điểm cao nhất).
 */
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { handler, me, notFound, parse } from '../../core/http';
import { recordActivity } from './learner.shared';
import { gradeTranslationAssignments } from './practice-assignments';

export type TranslationGroup = 'GRAMMAR' | 'LETTER' | 'ESSAY';
interface Sentence { id: number; vi: string; en: string; hint?: string }
interface Lesson { id: string; group: TranslationGroup; type: string | null; level: 'B1' | 'B2' | 'C1' | null; title: string; description: string; prompt: { title: string; content: string } | null; sentences: Sentence[] }
type Prog = { s: Record<string, number>; r?: number[]; at: string };

export const PASS = 70;
const FILE = path.resolve(__dirname, '../../../content/vstep-translation.json');
let cache: { list: Lesson[]; byId: Map<string, Lesson> } | null = null;
function lessons() {
  if (!cache) {
    const list = (JSON.parse(fs.readFileSync(FILE, 'utf8')) as { lessons: Lesson[] }).lessons;
    cache = { list, byId: new Map(list.map((l) => [l.id, l])) };
  }
  return cache;
}

/** Tiến độ của học viên, gom theo bài (giữ cấu trúc Prog cũ cho phần tổng hợp) */
/** Danh sách bài (giáo viên chọn bài để giao) / một bài theo id */
export const translationLessonList = () => lessons().list.map((l) => ({ id: l.id, group: l.group, type: l.type, level: l.level, title: l.title, sentences: l.sentences.length }));
export const translationLessonById = (id: string) => lessons().byId.get(id) ?? null;

async function progressOf(userId: string, lessonId?: string) {
  const rows = await prisma.translationProgress.findMany({ where: { userId, ...(lessonId ? { lessonId } : {}) } });
  const out: Record<string, Prog> = {};
  for (const r of rows) {
    const p = (out[r.lessonId] ??= { s: {}, r: [], at: r.updatedAt.toISOString() });
    p.s[String(r.sentenceId)] = r.bestScore;
    if (r.revealed) p.r!.push(r.sentenceId);
    if (r.updatedAt.toISOString() > p.at) p.at = r.updatedAt.toISOString();
  }
  return out;
}
const summaryOf = (l: Lesson, p?: Prog) => {
  const scores = Object.values(p?.s ?? {});
  return {
    done: scores.filter((x) => x >= PASS).length,
    tried: scores.length,
    avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    total: l.sentences.length,
    updatedAt: p?.at ?? null,
  };
};

export const translationRouter = Router();

/** Danh sách bài (không kèm câu) + tiến độ của tôi */
translationRouter.get(
  '/translation',
  handler(async (req) => {
    const prog = await progressOf(me(req).id);
    return lessons().list.map((l) => ({ id: l.id, group: l.group, type: l.type, level: l.level, title: l.title, description: l.description, progress: summaryOf(l, prog[l.id]) }));
  })
);

/** Một bài: đề gốc, các câu (tiếng Việt + câu mẫu + gợi ý), điểm từng câu của tôi, bài trước / sau cùng nhóm */
translationRouter.get(
  '/translation/:id',
  handler(async (req) => {
    const l = lessons().byId.get(String(req.params.id));
    if (!l) throw notFound('Bài luyện dịch');
    const p = (await progressOf(me(req).id, l.id))[l.id];
    const same = lessons().list.filter((x) => x.group === l.group && x.level === l.level);
    const i = same.findIndex((x) => x.id === l.id);
    return {
      ...l,
      scores: p?.s ?? {},
      revealed: p?.r ?? [],
      progress: summaryOf(l, p),
      prev: same[i - 1] ? { id: same[i - 1].id, title: same[i - 1].title } : null,
      next: same[i + 1] ? { id: same[i + 1].id, title: same[i + 1].title } : null,
    };
  })
);

const body = z.object({ sentenceId: z.number().int().min(0), score: z.number().min(0).max(100), revealed: z.boolean().optional() });

/** Lưu kết quả một câu (giữ điểm cao nhất); xem đáp án trước khi đạt → ghi nhận "đã xem" */
translationRouter.post(
  '/translation/:id/sentence',
  handler(async (req) => {
    const userId = me(req).id;
    const l = lessons().byId.get(String(req.params.id));
    if (!l) throw notFound('Bài luyện dịch');
    const b = parse(body, req.body);
    if (!l.sentences.some((s) => s.id === b.sentenceId)) throw notFound('Câu');
    const score = Math.round(Math.min(100, Math.max(0, b.score)));
    await prisma.$transaction(async (tx) => {
      const before = await tx.translationProgress.findUnique({ where: { userId_lessonId_sentenceId: { userId, lessonId: l.id, sentenceId: b.sentenceId } }, select: { bestScore: true } });
      // upsert + GREATEST: giữ điểm cao nhất kể cả khi hai lần nộp chạy song song
      await tx.$executeRaw`INSERT INTO translation_progress (user_id, lesson_id, sentence_id, best_score, attempts, revealed) VALUES (${userId}::uuid, ${l.id}, ${b.sentenceId}, ${score}, 1, ${!!b.revealed})
        ON CONFLICT (user_id, lesson_id, sentence_id) DO UPDATE SET best_score = GREATEST(translation_progress.best_score, EXCLUDED.best_score), attempts = translation_progress.attempts + 1,
        revealed = translation_progress.revealed OR EXCLUDED.revealed, updated_at = now()`;
      // lần đầu đạt câu này → tính là 1 câu đã luyện
      if ((before?.bestScore ?? 0) < PASS && score >= PASS) await recordActivity(tx, userId, { questions: 1, xp: 2 });
    });
    // bài luyện dịch giáo viên giao: tự chấm khi đạt ≥ 80% câu (không chặn nếu lỗi)
    await gradeTranslationAssignments(userId, l.id, l.sentences.length, PASS).catch(() => undefined);
    const saved = (await progressOf(userId, l.id))[l.id];
    return { scores: saved?.s ?? {}, revealed: saved?.r ?? [], progress: summaryOf(l, saved) };
  })
);
