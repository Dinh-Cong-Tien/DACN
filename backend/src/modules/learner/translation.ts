/**
 * Luyện dịch Việt → Anh (VSTEP) — 276 bài / 4.952 câu.
 * Nội dung: backend/content/vstep-translation.json (chuẩn hoá từ data/real_data/translation), chỉ đọc → nạp một lần vào bộ nhớ.
 *   - GRAMMAR: 33 bài theo cấu trúc ngữ pháp (có gợi ý từng câu)
 *   - LETTER:  dịch thư Task 1 (trang trọng / thân mật) theo B1–C1, kèm đề bài gốc
 *   - ESSAY:   dịch bài luận Task 2 (6 dạng) theo B1–C1, kèm đề bài gốc
 * Tiến độ: bảng translation_progress — mỗi (học viên, bài, câu) một dòng: điểm cao nhất, số lần thử, đã xem đáp án.
 * Câu "đạt" khi điểm ≥ 70 — MÁY CHỦ chấm (matchSentence ở @toeic-vstep/shared, cùng công thức trình duyệt hiển thị), giữ điểm cao nhất.
 * Câu mẫu tiếng Anh chỉ trả về khi câu đã đạt hoặc học viên bấm "Xem đáp án" (đã xem trước khi đạt → không tính vào bài giáo viên giao).
 */
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { badRequest, handler, me, notFound, parse } from '../../core/http';
import { recordActivity } from './learner.shared';
import { matchSentence } from '@toeic-vstep/shared';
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

/**
 * Gợi ý mặc định khi bài không có gợi ý riêng — không được lộ gần hết câu mẫu:
 * câu ≥ 8 từ: 3 từ đầu · 5–7 từ: 1 từ đầu · ≤ 4 từ ("Dear Lan,", "Best wishes,"): chỉ số từ.
 */
function defaultHint(en: string) {
  const w = en.trim().split(/\s+/).filter(Boolean);
  if (w.length >= 8) return `Bắt đầu bằng: “${w.slice(0, 3).join(' ')} …”`;
  if (w.length >= 5) return `Bắt đầu bằng: “${w[0]} …” · ${w.length} từ`;
  return `Câu ngắn ${w.length} từ`;
}

/** Chuẩn hoá câu mẫu để so trùng giữa các bài (cùng một câu xuất hiện ở nhiều bài) */
const sentenceKey = (en: string) => en.toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim();

/**
 * Số câu TỰ LÀM đạt của một bài (tính cho bài giáo viên giao):
 * bỏ câu đã bấm "Xem đáp án" khi chưa đạt — kể cả xem ở BÀI KHÁC có cùng câu mẫu (685 câu dùng lại ở nhiều bài).
 */
async function selfPassed(userId: string, l: Lesson) {
  const rows = await prisma.translationProgress.findMany({ where: { userId, OR: [{ lessonId: l.id }, { revealed: true }] }, select: { lessonId: true, sentenceId: true, bestScore: true, revealed: true } });
  const seen = new Set<string>();
  for (const r of rows) {
    if (!r.revealed) continue;
    const en = lessons().byId.get(r.lessonId)?.sentences.find((s) => s.id === r.sentenceId)?.en;
    if (en) seen.add(sentenceKey(en));
  }
  const byId = new Map(l.sentences.map((s) => [s.id, s]));
  return rows.filter((r) => r.lessonId === l.id && r.bestScore >= PASS && !r.revealed && !seen.has(sentenceKey(byId.get(r.sentenceId)?.en ?? ''))).length;
}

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
    // Ẩn câu mẫu của câu chưa đạt / chưa xem đáp án (gợi ý vẫn có: 3 từ đầu nếu bài không có gợi ý riêng)
    const known = new Set([...Object.entries(p?.s ?? {}).filter(([, v]) => v >= PASS).map(([k]) => Number(k)), ...(p?.r ?? [])]);
    return {
      ...l,
      sentences: l.sentences.map((s) => ({ ...s, en: known.has(s.id) ? s.en : '', hint: s.hint ?? defaultHint(s.en), locked: !known.has(s.id) })),
      scores: p?.s ?? {},
      revealed: p?.r ?? [],
      progress: summaryOf(l, p),
      prev: same[i - 1] ? { id: same[i - 1].id, title: same[i - 1].title } : null,
      next: same[i + 1] ? { id: same[i + 1].id, title: same[i + 1].title } : null,
    };
  })
);

/** text = câu học viên dịch (máy chủ chấm); revealed = bấm Xem đáp án. `score` từ client cũ bị bỏ qua. */
const body = z.object({ sentenceId: z.number().int().min(0), text: z.string().max(2000).optional(), revealed: z.boolean().optional() });

/** Chấm + lưu một câu (giữ điểm cao nhất); xem đáp án khi chưa đạt → ghi nhận "đã xem" (câu đó không tính vào bài giao) */
translationRouter.post(
  '/translation/:id/sentence',
  handler(async (req) => {
    const userId = me(req).id;
    const l = lessons().byId.get(String(req.params.id));
    if (!l) throw notFound('Bài luyện dịch');
    const b = parse(body, req.body);
    const sentence = l.sentences.find((s) => s.id === b.sentenceId);
    if (!sentence) throw notFound('Câu');
    if (!b.text?.trim() && !b.revealed) throw badRequest('Gõ câu dịch của bạn');
    // Máy chủ tự chấm (không nhận điểm trình duyệt gửi)
    const match = b.text?.trim() ? matchSentence(sentence.en, b.text) : null;
    const score = match ? Math.round(Math.min(100, Math.max(0, match.score))) : 0;
    await prisma.$transaction(async (tx) => {
      const before = await tx.translationProgress.findUnique({ where: { userId_lessonId_sentenceId: { userId, lessonId: l.id, sentenceId: b.sentenceId } }, select: { bestScore: true } });
      // "đã xem đáp án" chỉ ghi khi câu CHƯA đạt (xem lại sau khi đã tự làm đạt thì không sao)
      const revealedNow = !!b.revealed && (before?.bestScore ?? 0) < PASS;
      // upsert + GREATEST: giữ điểm cao nhất kể cả khi hai lần nộp chạy song song
      await tx.$executeRaw`INSERT INTO translation_progress (user_id, lesson_id, sentence_id, best_score, attempts, revealed) VALUES (${userId}::uuid, ${l.id}, ${b.sentenceId}, ${score}, ${match ? 1 : 0}, ${revealedNow})
        ON CONFLICT (user_id, lesson_id, sentence_id) DO UPDATE SET best_score = GREATEST(translation_progress.best_score, EXCLUDED.best_score), attempts = translation_progress.attempts + ${match ? 1 : 0},
        revealed = translation_progress.revealed OR EXCLUDED.revealed, updated_at = now()`;
      // lần đầu đạt câu này → tính là 1 câu đã luyện
      if ((before?.bestScore ?? 0) < PASS && score >= PASS) await recordActivity(tx, userId, { questions: 1, xp: 2, source: 'TRANSLATION' });
    });
    // bài luyện dịch giáo viên giao: tự chấm khi đạt ≥ 80% câu (không chặn nếu lỗi)
    await gradeTranslationAssignments(userId, l.id, l.sentences.length, () => selfPassed(userId, l)).catch(() => undefined);
    const saved = (await progressOf(userId, l.id))[l.id];
    // đã đạt / vừa xem / ĐÃ xem trước đó → trả câu mẫu (giống GET)
    const known = score >= PASS || !!b.revealed || (saved?.s[String(sentence.id)] ?? 0) >= PASS || !!saved?.r?.includes(sentence.id);
    // Chưa đạt: không lộ câu mẫu qua phần so khớp — từ thiếu / sai dạng hiện dạng "____" (độ dài từ), học viên sửa rồi kiểm tra lại
    const shown = match && !known ? { ...match, reference: match.reference.map((w) => (w.mark === 'missing' || w.mark === 'form' || w.mark === 'synonym' ? { ...w, word: '____' } : w)) } : match;
    return { scores: saved?.s ?? {}, revealed: saved?.r ?? [], progress: summaryOf(l, saved), match: shown, en: known ? sentence.en : null };
  })
);
