/**
 * Báo cáo học tập của một lớp (tab "Tiến độ học viên" của giáo viên) — GET /teacher/classes/:id/insights
 *
 *   students  : mỗi học viên — bài học xong / tổng bài của khoá lớp, từ đã nhớ / từ đã học (flashcard khoá), thẻ đến hạn,
 *               câu dịch đạt, bài giao đã làm / tổng, điểm thi thử gần nhất, phút học 7 ngày, ngày học gần nhất, cảnh báo
 *   hardWords : từ cả lớp hay quên — gộp flashcard khoá học (cột forgot) + sổ từ (srs_cards.lapses), xếp theo số học viên quên
 *   weakParts : tỉ lệ đúng theo Part của cả lớp 30 ngày qua (Part yếu nhất lên đầu)
 */
import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { handler, me } from '../../core/http';
import { assertClass, activeStudentIds } from './teacher.service';
import { partToFe, vnDate, addDays } from '../learner/learner.shared';

export const classInsightsRouter = Router();

classInsightsRouter.get(
  '/classes/:id/insights',
  handler(async (req) => {
    const c = await assertClass(me(req), String(req.params.id));
    const ids = await activeStudentIds(c.id);
    if (!ids.length) return { students: [], hardWords: [], weakParts: [], courseId: c.courseId };
    const since7 = addDays(vnDate(), -6);
    const since30 = addDays(vnDate(), -30);
    const now = new Date();

    const [users, lessonsTotal, lessonsDone, cards, translation, subs, attempts, acts, lastAct, srsHard, partRows] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true, avatarUrl: true, streakCurrent: true } }),
      c.courseId ? prisma.lesson.count({ where: { deletedAt: null, status: 'PUBLISHED', section: { courseId: c.courseId } } }) : Promise.resolve(0),
      c.courseId
        ? prisma.lessonProgress.groupBy({ by: ['userId'], where: { userId: { in: ids }, status: 'COMPLETED', lesson: { section: { courseId: c.courseId } } }, _count: { _all: true } })
        : Promise.resolve([] as { userId: string; _count: { _all: number } }[]),
      prisma.courseCardProgress.findMany({ where: { userId: { in: ids }, ...(c.courseId ? { courseId: c.courseId } : {}) }, select: { userId: true, cardKey: true, word: true, state: true, forgot: true, difficulty: true, dueAt: true, lessonId: true } }),
      prisma.translationProgress.groupBy({ by: ['userId'], where: { userId: { in: ids }, bestScore: { gte: 70 } }, _count: { _all: true } }),
      prisma.assignmentSubmission.findMany({ where: { studentId: { in: ids }, assignment: { classId: c.id, deletedAt: null, status: { not: 'DRAFT' } } }, select: { studentId: true, status: true, score: true, assignment: { select: { maxScore: true, dueAt: true } } } }),
      prisma.examAttempt.findMany({ where: { userId: { in: ids }, mode: 'FULL', status: 'COMPLETED' }, orderBy: { submittedAt: 'desc' }, select: { userId: true, scoreTotal: true, submittedAt: true, test: { select: { examType: true } } } }),
      prisma.dailyActivity.groupBy({ by: ['userId'], where: { userId: { in: ids }, activityDate: { gte: since7 } }, _sum: { minutes: true } }),
      prisma.dailyActivity.groupBy({ by: ['userId'], where: { userId: { in: ids }, minutes: { gt: 0 } }, _max: { activityDate: true } }),
      prisma.srsCard.findMany({ where: { userId: { in: ids }, wordId: { not: null }, lapses: { gt: 0 } }, select: { userId: true, lapses: true, word: { select: { headword: true, meaningVi: true } } } }),
      prisma.$queryRaw<{ part: string; correct: bigint; total: bigint }[]>`
        SELECT q.part::text AS part, count(*) FILTER (WHERE a.is_correct) AS correct, count(*) AS total
        FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
        WHERE e.user_id = ANY(${ids}::uuid[]) AND a.is_correct IS NOT NULL AND e.started_at >= ${since30} GROUP BY q.part`,
    ]);

    const by = <T extends { userId: string }>(rows: T[]) => new Map(rows.map((r) => [r.userId, r]));
    const done = by(lessonsDone);
    const tr = by(translation);
    const act = by(acts);
    const last = by(lastAct);
    const students = users
      .map((u) => {
        const mine = cards.filter((x) => x.userId === u.id);
        const mySubs = subs.filter((s) => s.studentId === u.id);
        const due = mySubs.filter((s) => s.assignment.dueAt && s.assignment.dueAt < now);
        const graded = mySubs.filter((s) => s.status === 'GRADED' && s.score !== null);
        const latest = attempts.find((a) => a.userId === u.id);
        const lastDay = last.get(u.id)?._max.activityDate ?? null;
        const idleDays = lastDay ? Math.floor((now.getTime() - lastDay.getTime()) / 86400_000) : null;
        const missed = due.filter((s) => s.status === 'TODO' || s.status === 'MISSED').length;
        const flags: string[] = [];
        if (idleDays === null || idleDays >= 7) flags.push(idleDays === null ? 'Chưa học buổi nào' : `${idleDays} ngày chưa học`);
        if (missed >= 2) flags.push(`Thiếu ${missed} bài giao`);
        const dueCards = mine.filter((x) => x.state > 0 && x.dueAt <= now).length;
        if (dueCards >= 30) flags.push(`${dueCards} thẻ quá hạn ôn`);
        return {
          id: u.id,
          name: u.fullName,
          avatarUrl: u.avatarUrl ?? undefined,
          // chuỗi ngày học chỉ còn ý nghĩa khi học gần đây (cột streak chỉ cập nhật lúc học viên học)
          streak: idleDays !== null && idleDays <= 1 ? u.streakCurrent : 0,
          lessonsDone: done.get(u.id)?._count._all ?? 0,
          lessonsTotal,
          wordsLearned: mine.filter((x) => x.state === 2).length,
          wordsStudied: mine.filter((x) => x.state > 0).length,
          dueCards,
          translationPassed: tr.get(u.id)?._count._all ?? 0,
          assignmentsDone: mySubs.filter((s) => ['SUBMITTED', 'LATE', 'GRADED'].includes(s.status)).length,
          assignmentsTotal: mySubs.length,
          assignmentAvgPct: graded.length ? Math.round((graded.reduce((a, s) => a + Number(s.score) / Number(s.assignment.maxScore || 10), 0) / graded.length) * 100) : null,
          latestTest: latest ? { examType: latest.test?.examType ?? null, score: Number(latest.scoreTotal ?? 0), date: latest.submittedAt?.toISOString() ?? null } : null,
          weekMinutes: act.get(u.id)?._sum.minutes ?? 0,
          lastActive: lastDay?.toISOString().slice(0, 10) ?? null,
          flags,
        };
      })
      .sort((a, b) => b.flags.length - a.flags.length || a.name.localeCompare(b.name, 'vi'));

    // Từ cả lớp hay quên: gộp theo chữ (không phân biệt hoa thường) từ 2 nguồn
    const hard = new Map<string, { word: string; meaning?: string; students: Set<string>; forgot: number; source: Set<string> }>();
    const add = (word: string | null | undefined, userId: string, n: number, source: string, meaning?: string) => {
      if (!word || n <= 0) return;
      const k = word.toLowerCase().trim();
      const h = hard.get(k) ?? { word, meaning, students: new Set<string>(), forgot: 0, source: new Set<string>() };
      h.students.add(userId);
      h.forgot += n;
      h.source.add(source);
      if (!h.meaning && meaning) h.meaning = meaning;
      hard.set(k, h);
    };
    cards.forEach((x) => add(x.word, x.userId, x.forgot, 'Flashcard khoá học'));
    srsHard.forEach((x) => add(x.word?.headword, x.userId, x.lapses, 'Sổ từ', x.word?.meaningVi));
    const hardWords = [...hard.values()]
      .sort((a, b) => b.students.size - a.students.size || b.forgot - a.forgot)
      .slice(0, 30)
      .map((h) => ({ word: h.word, meaning: h.meaning, students: h.students.size, forgot: h.forgot, sources: [...h.source] }));

    const weakParts = partRows
      .map((r) => ({ part: partToFe(r.part as never), correct: Number(r.correct), total: Number(r.total) }))
      .reduce((m, r) => m.set(r.part, { part: r.part, correct: (m.get(r.part)?.correct ?? 0) + r.correct, total: (m.get(r.part)?.total ?? 0) + r.total }), new Map<string, { part: string; correct: number; total: number }>());
    return {
      courseId: c.courseId,
      students,
      hardWords,
      weakParts: [...weakParts.values()].filter((p) => p.total >= 5).map((p) => ({ ...p, pct: Math.round((p.correct / p.total) * 100) })).sort((a, b) => a.pct - b.pct),
    };
  })
);
