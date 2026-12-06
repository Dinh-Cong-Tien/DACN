/**
 * Flashcard theo buổi học của khoá.
 *
 * Nguồn thẻ: CHỈ từ vựng của từng bài — không nhập tay riêng, sửa bài là thẻ đổi theo:
 *   1. lessons.knowledge.vocab (mục "Từ vựng" của bài)
 *   2. bảng từ vựng trong nội dung bài (lessons.content_md): bảng có cột đầu là Từ / Cụm / Thành ngữ / Liên từ / Giới từ / Động từ
 *      và có cột Nghĩa — vd "Từ | Phiên âm | Nghĩa" (Từ ví dụ của bài phát âm), "Từ | Phiên âm | Loại từ | Nghĩa | Ví dụ".
 *   WORD ← mặt trước: từ (+ phiên âm, từ loại) · mặt sau: nghĩa + ví dụ. Mẫu câu, ngữ pháp, phát âm không làm thẻ.
 *
 * Buổi = nhóm bài của lịch học (buildPlan). Mỗi thẻ thuộc buổi có bài đầu tiên chứa nó (trùng thẻ giữa các bài → giữ lần đầu).
 * Buổi không có thẻ nào (bài ôn / kiểm tra) → bộ "Ôn tập" gồm thẻ của các buổi liền trước, tới buổi trống gần nhất (tối đa 6 buổi).
 * Khoá học tuần tự: thẻ của bài chưa mở bị ẩn (không lộ nội dung bài chưa học).
 *
 * Tiến độ lặp lại ngắt quãng (FSRS-5) lưu ở bảng course_card_progress — mỗi (học viên, khoá, thẻ) một dòng. card_key ổn định
 * theo nội dung thẻ, nên cùng một từ xuất hiện ở nhiều bài dùng chung tiến độ trong khoá. Cột forgot (tổng số lần Quên) dùng cho
 * "từ khó → Từ cần nhớ" và thống kê "cả lớp hay quên" của giáo viên.
 */
import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import type { CourseCardProgress } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { handler, me, notFound, parse, badRequest } from '../../core/http';
import { fsrsSchedule, pid, recordActivity } from './learner.shared';
import { toKnowledge } from '../catalog/lesson-knowledge';
import { buildPlan } from './study-plan';
import { isWordSaved, saveWordToNotes } from './reading';
import { gradeFlashcardAssignments } from './practice-assignments';

export type CourseCardKind = 'WORD' | 'PHRASE' | 'GRAMMAR' | 'SOUND';
export type CourseCardStatus = 'NEW' | 'LEARNING' | 'REVIEWING' | 'MASTERED';

/** Nội dung thẻ (không gồm tiến độ) */
export interface CardContent {
  key: string;
  kind: CourseCardKind;
  lessonId: string;
  lessonTitle: string;
  front: string;
  ipa?: string;
  pos?: string;
  back: string;
  note?: string;
  example?: string;
  /** câu / từ để đọc to; null = không đọc (mặt trước tiếng Việt) */
  speak: string | null;
}
/** Tiến độ một thẻ (dòng course_card_progress) */
type Prog = Pick<CourseCardProgress, 'stability' | 'difficulty' | 'state' | 'reps' | 'lapses' | 'forgot' | 'intervalDays' | 'dueAt' | 'lastReviewAt' | 'lastQuality'>;
export type CourseCard = CardContent & {
  sessionNo: number;
  status: CourseCardStatus;
  dueAt: string | null;
  intervalDays: number;
  /** số lần nhớ liên tiếp (giữ cho giao diện cũ) */
  repetitions: number;
  easeFactor: number;
  /** FSRS — giao diện tính trước khoảng ôn của 4 nút chấm */
  stability: number;
  difficulty: number;
  fsrsState: number;
  lastReviewAt: string | null;
  lapses: number;
};

type LessonLite = { id: string; title: string; knowledge: unknown; contentMd?: string | null };

const norm = (s?: string) => (s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const keyOf = (kind: CourseCardKind, front: string, back: string) =>
  crypto.createHash('sha1').update(`${kind}|${norm(front)}${kind === 'WORD' ? '' : `|${norm(back)}`}`).digest('base64url').slice(0, 12);

type MdWord = { word: string; ipa?: string; pos?: string; meaning: string; example?: string };
const cell = (s: string) => s.replace(/\*\*|__|`/g, '').trim();
const WORD_COL = /^(từ|từ vựng|cụm|cụm từ|thành ngữ|liên từ|giới từ|động từ|động từ \+ giới từ)$/i;
/** Bảng từ vựng trong markdown của bài (cột đầu là từ, có cột Nghĩa) */
export function mdVocab(md?: string | null): MdWord[] {
  if (!md) return [];
  const lines = md.split(/\r?\n/);
  const out: MdWord[] = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!/^\s*\|.*\|\s*$/.test(lines[i]) || !/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) continue;
    const head = lines[i].trim().slice(1, -1).split('|').map((h) => cell(h).toLowerCase());
    const mean = head.findIndex((h) => h === 'nghĩa' || h === 'ý nghĩa');
    if (!WORD_COL.test(head[0] ?? '') || mean < 1) continue;
    const col = (re: RegExp) => head.findIndex((h) => re.test(h));
    const ipa = col(/^phiên âm$/), pos = col(/^loại( từ)?$/), ex = col(/^ví dụ/);
    for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) {
      const c = lines[i].trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell);
      if (!c[0] || !c[mean]) continue;
      out.push({ word: c[0], ipa: ipa >= 0 ? c[ipa] || undefined : undefined, pos: pos >= 0 ? c[pos] || undefined : undefined, meaning: c[mean], example: ex >= 0 ? c[ex] || undefined : undefined });
    }
  }
  return out;
}

/** Thẻ từ vựng của một bài, đúng thứ tự trong bài (mục Từ vựng trước, rồi bảng từ trong nội dung; trùng từ → giữ lần đầu) */
export function lessonCards(l: LessonLite): CardContent[] {
  const out: CardContent[] = [];
  const seen = new Set<string>();
  const push = (c: Omit<CardContent, 'key' | 'lessonId' | 'lessonTitle'>) => {
    if (!c.front.trim() || !c.back.trim()) return;
    const key = keyOf(c.kind, c.front, c.back);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ ...c, key, lessonId: l.id, lessonTitle: l.title });
  };
  for (const v of toKnowledge(l.knowledge)?.vocab ?? []) push({ kind: 'WORD', front: v.word, ipa: v.ipa, pos: v.pos, back: v.meaningVi, example: v.example, speak: v.word });
  for (const v of mdVocab(l.contentMd)) push({ kind: 'WORD', front: v.word, ipa: v.ipa, pos: v.pos, back: v.meaning, example: v.example, speak: v.word });
  return out;
}

const statusOf = (p?: Prog): CourseCardStatus => (!p || p.state === 0 ? 'NEW' : p.intervalDays >= 21 ? 'MASTERED' : p.state === 2 ? 'REVIEWING' : 'LEARNING');
const easeOf = (d: number) => (d ? Math.round(Math.min(3, Math.max(1.3, 2.5 + (5 - d) * 0.3)) * 100) / 100 : 2.5);
const withProg = (c: CardContent, sessionNo: number, p?: Prog): CourseCard => ({
  ...c,
  sessionNo,
  status: statusOf(p),
  dueAt: p ? p.dueAt.toISOString() : null,
  intervalDays: p?.intervalDays ?? 0,
  repetitions: p ? (p.lastQuality !== null && p.lastQuality < 3 ? 0 : p.reps) : 0,
  easeFactor: easeOf(p?.difficulty ?? 0),
  stability: p?.stability ?? 0,
  difficulty: p?.difficulty ?? 0,
  fsrsState: p?.state ?? 0,
  lastReviewAt: p?.lastReviewAt?.toISOString() ?? null,
  lapses: p?.lapses ?? 0,
});
/** Tiến độ thẻ của một học viên trong một khoá → Map theo card_key */
async function progressMap(userId: string | null, courseId: string) {
  if (!userId) return {} as Record<string, Prog>;
  const rows = await prisma.courseCardProgress.findMany({ where: { userId, courseId } });
  return Object.fromEntries(rows.map((r) => [r.cardKey, r])) as Record<string, Prog>;
}
const isDue = (c: CourseCard, now: number) => c.status !== 'NEW' && !!c.dueAt && Date.parse(c.dueAt) <= now;

type Plan = Awaited<ReturnType<typeof buildPlan>>;

/**
 * Bài đã mở — cùng quy tắc khoá bài của trang khoá học:
 *   - khách: chỉ bài đầu tiên + bài học thử
 *   - học viên, khoá tự do (không tuần tự): mọi bài
 *   - học viên, khoá tuần tự: bài đầu, bài học thử, bài đã hoàn thành, và bài ngay sau một bài đã hoàn thành
 */
export function unlockedLessons(lessons: { id: string; completed: boolean; free: boolean }[], o: { loggedIn: boolean; sequential: boolean }) {
  const unlocked = new Set<string>();
  let prevDone = true;
  lessons.forEach((l, i) => {
    const open = o.loggedIn ? !o.sequential || prevDone || i === 0 || l.completed || l.free : l.free || i === 0;
    if (open) unlocked.add(l.id);
    prevDone = l.completed;
  });
  return unlocked;
}

/**
 * Chia thẻ của cả khoá theo buổi. `unlocked` = bài đã mở (khoá tuần tự); thẻ của bài chưa mở tính riêng (locked).
 * Trả về cho từng buổi: thẻ riêng của buổi + nguồn bộ ôn tập nếu buổi không có thẻ.
 */
export async function sessionDecks(plan: Plan, userId: string | null) {
  const lessonIds = plan.sessions.flatMap((s) => s.lessons.map((l) => l.id));
  const rows = await prisma.lesson.findMany({ where: { id: { in: lessonIds } }, select: { id: true, title: true, knowledge: true, contentMd: true, isFreePreview: true, section: { select: { course: { select: { isSequential: true } } } } } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const sequential = rows[0]?.section.course.isSequential ?? true;

  const unlocked = unlockedLessons(
    plan.sessions.flatMap((s) => s.lessons).map((l) => ({ id: l.id, completed: l.completed, free: !!byId.get(l.id)?.isFreePreview })),
    { loggedIn: !!userId, sequential }
  );

  const progress = await progressMap(userId, plan.course.id);

  const seen = new Set<string>();
  const own = plan.sessions.map((s) => {
    const cards: CourseCard[] = [];
    let locked = 0;
    for (const l of s.lessons) {
      const row = byId.get(l.id);
      if (!row) continue;
      for (const c of lessonCards(row)) {
        if (seen.has(c.key)) continue;
        seen.add(c.key);
        if (unlocked.has(l.id)) cards.push(withProg(c, s.no, progress[c.key]));
        else locked++;
      }
    }
    return { no: s.no, cards, locked, lessonsUnlocked: s.lessons.filter((l) => unlocked.has(l.id)).length };
  });

  // Buổi trống (bài ôn / kiểm tra) → ôn thẻ các buổi liền trước tới buổi trống gần nhất
  const decks = own.map((o, i) => {
    if (o.cards.length || o.locked) return { ...o, source: 'SESSION' as const, reviewFrom: null as null | { from: number; to: number }, deck: o.cards, deckLocked: o.locked };
    const prev: CourseCard[] = [];
    let from = o.no;
    let prevLocked = 0;
    for (let j = i - 1; j >= 0 && i - j <= 6; j--) {
      if (!own[j].cards.length && !own[j].locked) break;
      prev.unshift(...own[j].cards);
      prevLocked += own[j].locked;
      from = own[j].no;
    }
    return { ...o, source: 'REVIEW' as const, reviewFrom: from < o.no ? { from, to: o.no - 1 } : null, deck: prev, deckLocked: prevLocked };
  });
  return { decks, progress };
}

/** Số liệu thẻ của từng buổi cho bảng lộ trình */
export function deckSummary(d: Awaited<ReturnType<typeof sessionDecks>>['decks'][number], loggedIn: boolean, now = Date.now()) {
  const total = d.deck.length + d.deckLocked;
  if (!total) return null;
  return {
    total,
    available: d.deck.length,
    mastered: d.deck.filter((c) => c.status === 'MASTERED').length,
    learned: d.deck.filter((c) => c.status === 'REVIEWING' || c.status === 'MASTERED').length,
    due: d.deck.filter((c) => isDue(c, now)).length,
    fresh: d.deck.filter((c) => c.status === 'NEW').length,
    review: d.source === 'REVIEW',
    /** chưa mở: chưa đăng nhập, hoặc mọi bài của buổi còn khoá */
    locked: !loggedIn || d.deck.length === 0,
  };
}

/** Lịch học kèm số liệu flashcard của từng buổi (trang khoá học) */
export async function withFlashcards(plan: Plan, userId: string | null) {
  const { decks } = await sessionDecks(plan, userId);
  const now = Date.now();
  return { ...plan, sessions: plan.sessions.map((s, i) => ({ ...s, flashcards: deckSummary(decks[i], !!userId && plan.enrolled, now) })) };
}

export const courseCardsRouter = Router();

/** Bộ thẻ của một buổi: thẻ của buổi + thẻ các buổi trước đã đến hạn ôn */
courseCardsRouter.get(
  '/courses/:courseId/sessions/:no/cards',
  handler(async (req) => {
    const userId = me(req).id;
    const courseId = pid(req, 'courseId');
    const no = Number(req.params.no);
    const plan = await buildPlan(userId, courseId);
    const idx = plan.sessions.findIndex((s) => s.no === no);
    if (idx < 0) throw notFound('Buổi học');
    const { decks } = await sessionDecks(plan, userId);
    const d = decks[idx];
    const s = plan.sessions[idx];
    const now = Date.now();
    const inDeck = new Set(d.deck.map((c) => c.key));
    // Thẻ của các buổi trước đã đến hạn (lặp lại ngắt quãng) — ôn kèm khi học buổi này
    const dueEarlier = decks.slice(0, idx).flatMap((x) => x.cards).filter((c) => !inDeck.has(c.key) && isDue(c, now));
    return {
      course: plan.course,
      enrolled: plan.enrolled,
      session: { no: s.no, date: s.date, state: s.state, sectionTitle: s.sectionTitle, partTitle: s.partTitle, total: plan.sessions.length },
      source: d.source,
      reviewFrom: d.reviewFrom,
      lessons: s.lessons.map((l) => ({ id: l.id, title: l.title, completed: l.completed, cards: d.source === 'SESSION' ? d.deck.filter((c) => c.lessonId === l.id).length : 0 })),
      cards: d.deck,
      lockedCards: d.deckLocked,
      dueEarlier,
      summary: deckSummary(d, true, now),
    };
  })
);

/**
 * Bộ thẻ của một bài (bước "Flashcard" sau Video → Bài tập trong trang bài học).
 * Gồm mọi từ vựng của bài — kể cả thẻ trùng với bài trước (dùng chung tiến độ vì key theo nội dung).
 * Bài chưa mở (khoá tuần tự) → không trả thẻ.
 */
courseCardsRouter.get(
  '/courses/:courseId/lessons/:lessonId/cards',
  handler(async (req) => {
    const userId = me(req).id;
    const courseId = pid(req, 'courseId');
    const lessonId = pid(req, 'lessonId');
    const plan = await buildPlan(userId, courseId);
    const session = plan.sessions.find((s) => s.lessons.some((l) => l.id === lessonId));
    if (!session) throw notFound('Bài học');
    const row = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { id: true, title: true, knowledge: true, contentMd: true } });
    if (!row) throw notFound('Bài học');
    const { decks, progress } = await sessionDecks(plan, userId);
    const opened = new Set(decks.flatMap((d) => d.cards).map((c) => c.key));
    const all = lessonCards(row);
    const cards = all.filter((c) => opened.has(c.key)).map((c) => withProg(c, session.no, progress[c.key]));
    // Bài không có từ mới (bài ngữ pháp, bài luyện) → từ vựng của buổi chứa bài (buổi ôn tập: các buổi liền trước)
    if (!all.length) {
      const d = decks[plan.sessions.indexOf(session)];
      return { enrolled: plan.enrolled, sessionNo: session.no, scope: 'SESSION' as const, cards: d.deck, lockedCards: d.deckLocked };
    }
    return { enrolled: plan.enrolled, sessionNo: session.no, scope: 'LESSON' as const, cards, lockedCards: all.length - cards.length };
  })
);

/** Số lần quên để coi là từ khó */
const LEECH_LAPSES = 2;
const reviewBody = z.object({ key: z.string().min(6).max(40), quality: z.number().int().min(0).max(5) });

/** Chấm một thẻ (0–5) → FSRS, lưu tiến độ; chỉ thẻ thuộc bài đã mở của khoá */
courseCardsRouter.post(
  '/courses/:courseId/cards/review',
  handler(async (req) => {
    const userId = me(req).id;
    const courseId = pid(req, 'courseId');
    const body = parse(reviewBody, req.body);
    const plan = await buildPlan(userId, courseId);
    if (!plan.enrolled) throw badRequest('Bạn cần học khoá này để luyện flashcard');
    const { decks } = await sessionDecks(plan, userId);
    const card = decks.flatMap((d) => d.cards).find((c) => c.key === body.key);
    if (!card) throw notFound('Thẻ');

    // Khoá đúng dòng tiến độ của thẻ (SELECT … FOR UPDATE) để hai lần chấm liên tiếp không ghi đè nhau
    const saved = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`INSERT INTO course_card_progress (user_id, course_id, card_key, lesson_id, word) VALUES (${userId}::uuid, ${courseId}::uuid, ${body.key}, ${card.lessonId}::uuid, ${card.front.slice(0, 160)}) ON CONFLICT (user_id, course_id, card_key) DO NOTHING`;
      await tx.$queryRaw`SELECT id FROM course_card_progress WHERE user_id = ${userId}::uuid AND course_id = ${courseId}::uuid AND card_key = ${body.key} FOR UPDATE`;
      const p = await tx.courseCardProgress.findUniqueOrThrow({ where: { userId_courseId_cardKey: { userId, courseId, cardKey: body.key } } });
      const next = fsrsSchedule(
        { stability: p.stability, difficulty: p.difficulty, state: p.state, easeFactor: easeOf(p.difficulty), intervalDays: p.intervalDays, repetitions: p.reps, lapses: p.lapses, lastReviewAt: p.lastReviewAt },
        body.quality
      );
      const row = await tx.courseCardProgress.update({
        where: { id: p.id },
        data: {
          stability: next.stability,
          difficulty: next.difficulty,
          state: next.state,
          reps: p.reps + 1,
          lapses: next.lapses,
          forgot: p.forgot + (body.quality < 3 ? 1 : 0),
          intervalDays: next.intervalDays,
          dueAt: next.nextReviewAt,
          lastReviewAt: new Date(),
          lastQuality: body.quality,
          lessonId: p.lessonId ?? card.lessonId,
          word: p.word ?? card.front.slice(0, 160),
        },
      });
      await recordActivity(tx, userId, { cards: 1, xp: body.quality >= 3 ? 2 : 1, source: 'CARDS' });
      return row;
    });
    // bài flashcard giáo viên giao (theo buổi): tự chấm khi nhớ ≥ 80% từ của buổi
    await gradeFlashcardAssignments(userId, courseId, async (no) => {
      const i = plan.sessions.findIndex((s) => s.no === no);
      return i < 0 ? null : { keys: decks[i].deck.map((c) => c.key) };
    }).catch(() => undefined);
    // Từ quên từ 2 lần trở lên → tự thêm vào "Từ cần nhớ" (sổ từ + thẻ ôn SRS) để ôn chung với các từ khó khác
    let savedToNotes = false;
    if (card.kind === 'WORD' && body.quality < 3 && saved.forgot >= LEECH_LAPSES && !(await isWordSaved(userId, card.front))) {
      savedToNotes = await saveWordToNotes(userId, { word: card.front, meaning: card.back, sentence: card.example })
        .then(() => true)
        .catch(() => false);
    }
    return { ...withProg(card, card.sessionNo, saved), savedToNotes, forgot: saved.forgot };
  })
);

/**
 * Flashcard khoá học đến hạn ôn (gộp vào "Hôm nay cần ôn" của Lịch ôn ngắt quãng / trang chủ).
 * Chỉ xét khoá có thẻ đến hạn trong 7 ngày (lọc nhanh bằng chỉ mục user_id, due_at); thẻ thuộc bài đã mở.
 * Trả theo khoá → buổi để học viên bấm vào ôn đúng buổi.
 */
export async function dueCourseCards(userId: string, now = Date.now()) {
  const week = now + 7 * 86400_000;
  // Đếm thẳng từ tiến độ thẻ (đã học → có lesson_id, due_at); chỉ cần ánh xạ bài → buổi của kế hoạch học,
  // không dựng lại nội dung bộ thẻ từng khoá (trước: sessionDecks đọc + tách thẻ mọi bài của mọi khoá mỗi lần mở trang)
  const rows = await prisma.courseCardProgress.findMany({ where: { userId, state: { gt: 0 }, dueAt: { lte: new Date(week) } }, select: { courseId: true, lessonId: true, cardKey: true, dueAt: true } });
  const byCourse = new Map<string, typeof rows>();
  for (const r of rows) byCourse.set(r.courseId, [...(byCourse.get(r.courseId) ?? []), r]);
  const out: { courseId: string; slug: string; title: string; due: number; upcoming7d: number; sessions: { no: number; due: number }[] }[] = [];
  for (const [courseId, cards] of byCourse) {
    const plan = await buildPlan(userId, courseId).catch(() => null);
    if (!plan?.enrolled) continue;
    const sessionOf = new Map(plan.sessions.flatMap((s) => s.lessons.map((l) => [l.id, s.no] as const)));
    const perSession = new Map<number, number>();
    let upcoming7d = 0;
    for (const c of cards) {
      const no = c.lessonId ? sessionOf.get(c.lessonId) : undefined;
      if (no === undefined) continue; // bài đã gỡ khỏi khoá
      if (c.dueAt.getTime() <= now) perSession.set(no, (perSession.get(no) ?? 0) + 1);
      else upcoming7d += 1;
    }
    const sessions = [...perSession].map(([no, due]) => ({ no, due })).sort((x, y) => x.no - y.no);
    const due = sessions.reduce((a, s) => a + s.due, 0);
    if (due || upcoming7d) out.push({ courseId, slug: plan.course.slug, title: plan.course.title, due, upcoming7d, sessions });
  }
  return out;
}
