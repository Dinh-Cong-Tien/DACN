/**
 * Mức thành thạo trong khoá học + bài kiểm tra nhanh cuối buổi.
 *
 * "Nắm chắc" một bài = đã hoàn thành + điểm bài tập cao nhất ≥ 80% (bài có bài tập) + ≥ 80% từ vựng của bài đã nhớ
 * (flashcard ở mức Đã nhớ / Đã thuộc; bài không có từ vựng thì bỏ điều kiện này). Hoàn thành chỉ để mở bài sau; "nắm chắc" là mức cao hơn.
 *
 * Kiểm tra nhanh buổi: trộn tối đa 10 câu từ bài tập của các bài đã hoàn thành trong buổi (mỗi bài lấy đều), đạt ≥ 80% → buổi "đã củng cố".
 * Điểm cao nhất / gần nhất / số lần lưu ở bảng session_quiz_results.
 */
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { badRequest, handler, me, notFound, parse } from '../../core/http';
import { pid, recordActivity } from './learner.shared';
import { buildPlan } from './study-plan';
import { sessionDecks, lessonCards } from './course-cards';
import { toExercises } from '../catalog/lesson-exercises';

export const MASTERY_PCT = 80;
const QUIZ_SIZE = 10;

const shuffle = <T>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

export const courseMasteryRouter = Router();

/** Mức thành thạo từng bài + kết quả kiểm tra nhanh từng buổi */
courseMasteryRouter.get(
  '/courses/:courseId/mastery',
  handler(async (req) => {
    const userId = me(req).id;
    const courseId = pid(req, 'courseId');
    const plan = await buildPlan(userId, courseId);
    const lessonIds = plan.sessions.flatMap((s) => s.lessons.map((l) => l.id));
    const [rows, prog, quizRows, { decks }] = await Promise.all([
      prisma.lesson.findMany({ where: { id: { in: lessonIds } }, select: { id: true, title: true, knowledge: true, contentMd: true, exercises: true } }),
      prisma.lessonProgress.findMany({ where: { userId, lessonId: { in: lessonIds } }, select: { lessonId: true, status: true, bestScorePct: true } }),
      prisma.sessionQuizResult.findMany({ where: { userId, courseId } }),
      sessionDecks(plan, userId),
    ]);
    const status = new Map(decks.flatMap((d) => d.cards).map((c) => [c.key, c.status]));
    const pr = new Map(prog.map((p) => [p.lessonId, p]));
    const quiz = new Map(quizRows.map((q) => [q.sessionNo, q]));

    const lessons: Record<string, { completed: boolean; score: number | null; hasExercises: boolean; words: number; learned: number; mastered: boolean }> = {};
    for (const r of rows) {
      const p = pr.get(r.id);
      const completed = p?.status === 'COMPLETED';
      const hasExercises = toExercises(r.exercises).length > 0;
      const keys = lessonCards(r).map((c) => c.key);
      const learned = keys.filter((k) => ['REVIEWING', 'MASTERED'].includes(status.get(k) ?? '')).length;
      const score = p?.bestScorePct ?? null;
      const mastered = completed && (!hasExercises || (score ?? 0) >= MASTERY_PCT) && (keys.length === 0 || learned / keys.length >= MASTERY_PCT / 100);
      lessons[r.id] = { completed, score, hasExercises, words: keys.length, learned, mastered };
    }
    const sessions = plan.sessions.map((s) => {
      const ls = s.lessons.map((l) => lessons[l.id]).filter(Boolean);
      const quizable = s.lessons.filter((l) => lessons[l.id]?.completed && lessons[l.id]?.hasExercises).length;
      const q = quiz.get(s.no);
      return { no: s.no, lessons: ls.length, completed: ls.filter((l) => l.completed).length, mastered: ls.filter((l) => l.mastered).length, quizAvailable: quizable > 0, quiz: q ? { best: q.bestPct, attempts: q.attempts, passed: q.bestPct >= MASTERY_PCT } : null };
    });
    return { masteryPct: MASTERY_PCT, lessons, sessions };
  })
);

/** Đề kiểm tra nhanh của buổi: tối đa 10 câu trộn từ bài tập các bài đã hoàn thành (chia đều theo bài) */
courseMasteryRouter.get(
  '/courses/:courseId/sessions/:no/quiz',
  handler(async (req) => {
    const userId = me(req).id;
    const courseId = pid(req, 'courseId');
    const no = Number(req.params.no);
    const plan = await buildPlan(userId, courseId);
    const s = plan.sessions.find((x) => x.no === no);
    if (!s) throw notFound('Buổi học');
    const done = s.lessons.filter((l) => l.completed);
    const rows = await prisma.lesson.findMany({ where: { id: { in: done.map((l) => l.id) } }, select: { id: true, title: true, exercises: true } });
    // bỏ câu nói / viết (không chấm tự động); mỗi bài lấy luân phiên để đề phủ đủ các bài
    const pools = rows.map((r) => ({ title: r.title, items: shuffle(toExercises(r.exercises).filter((e) => e.type !== 'speaking' && e.type !== 'writing')) })).filter((p) => p.items.length);
    if (!pools.length) throw badRequest('Hoàn thành ít nhất một bài có bài tập trong buổi để làm kiểm tra nhanh');
    const picked: (ReturnType<typeof toExercises>[number] & { lessonTitle: string })[] = [];
    for (let round = 0; picked.length < QUIZ_SIZE && pools.some((p) => p.items.length > round); round++)
      for (const p of pools) if (p.items[round] && picked.length < QUIZ_SIZE) picked.push({ ...p.items[round], id: `${p.items[round].id}-${picked.length}`, lessonTitle: p.title });
    const rec = await prisma.sessionQuizResult.findUnique({ where: { userId_courseId_sessionNo: { userId, courseId, sessionNo: no } } });
    return {
      course: plan.course,
      session: { no: s.no, sectionTitle: s.sectionTitle, partTitle: s.partTitle, total: plan.sessions.length },
      lessons: s.lessons.map((l) => ({ id: l.id, title: l.title, completed: l.completed })),
      exercises: shuffle(picked),
      passPct: MASTERY_PCT,
      best: rec ? { best: rec.bestPct, attempts: rec.attempts } : null,
    };
  })
);

/** Ghi kết quả kiểm tra nhanh (giữ điểm cao nhất) */
courseMasteryRouter.post(
  '/courses/:courseId/sessions/:no/quiz',
  handler(async (req) => {
    const userId = me(req).id;
    const courseId = pid(req, 'courseId');
    const no = Number(req.params.no);
    if (!Number.isInteger(no) || no < 1) throw badRequest('Buổi không hợp lệ');
    const { scorePct } = parse(z.object({ scorePct: z.number().min(0).max(100) }), req.body);
    // chỉ buổi CÓ THẬT trong lộ trình và đã có bài hoàn thành (đúng điều kiện GET đề) — chặn gửi sessionNo tuỳ ý để cày XP
    const plan = await buildPlan(userId, courseId);
    const s = plan.sessions.find((x) => x.no === no);
    if (!s) throw notFound('Buổi học');
    if (!s.lessons.some((l) => l.completed)) throw badRequest('Hoàn thành ít nhất một bài trong buổi để làm kiểm tra nhanh');
    const pct = Math.round(scorePct);
    const saved = await prisma.$transaction(async (tx) => {
      // khoá theo (học viên, khoá, buổi): 2 lần nộp song song không cùng thấy "chưa đạt" → không cộng XP lần đầu 2 lần
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quiz:${userId}:${courseId}:${no}`}))`;
      const before = await tx.sessionQuizResult.findUnique({ where: { userId_courseId_sessionNo: { userId, courseId, sessionNo: no } }, select: { bestPct: true, attempts: true } });
      // upsert + GREATEST trong một câu lệnh: hai lần nộp đồng thời vẫn giữ đúng điểm cao nhất
      await tx.$executeRaw`INSERT INTO session_quiz_results (user_id, course_id, session_no, best_pct, last_pct, attempts) VALUES (${userId}::uuid, ${courseId}::uuid, ${no}, ${pct}, ${pct}, 1)
        ON CONFLICT (user_id, course_id, session_no) DO UPDATE SET best_pct = GREATEST(session_quiz_results.best_pct, EXCLUDED.best_pct), last_pct = EXCLUDED.last_pct, attempts = session_quiz_results.attempts + 1, updated_at = now()`;
      // XP: +10 lần ĐẦU đạt buổi này; 3 lần làm đầu chưa đạt +3 — làm lại nhiều lần không cộng thêm (chống cày XP lên bảng xếp hạng)
      const firstPass = pct >= MASTERY_PCT && (before?.bestPct ?? 0) < MASTERY_PCT;
      const xp = firstPass ? 10 : pct < MASTERY_PCT && (before?.attempts ?? 0) < 3 ? 3 : 0;
      await recordActivity(tx, userId, { questions: QUIZ_SIZE, xp, source: 'LESSON' });
      return tx.sessionQuizResult.findUniqueOrThrow({ where: { userId_courseId_sessionNo: { userId, courseId, sessionNo: no } } });
    });
    return { best: saved.bestPct, attempts: saved.attempts, passed: saved.bestPct >= MASTERY_PCT };
  })
);
