/**
 * Lịch học theo buổi của một khoá (hiện ở trang khoá học /courses/:slug).
 *
 * - Bài học của khoá xếp theo thứ tự, gom thành "buổi": tổng thời lượng ≤ số phút/ngày trong mục tiêu,
 *   mỗi buổi ít nhất 1 bài, không gộp 2 chặng (section) vào 1 buổi.
 * - Buổi được đặt vào các ngày học trong tuần của mục tiêu (studyDays 1=T2..7=CN), cách nhau ít nhất 1 ngày nghỉ (sessionDays), bắt đầu từ ngày đăng ký khoá
 *   (khách / chưa đăng ký: tính từ hôm nay, lịch mặc định T2–T6, 60 phút/ngày).
 * - "Xếp lại lịch": các buổi chưa xong (từ buổi chưa hoàn thành đầu tiên) dời sang bắt đầu từ hôm nay.
 *   Lưu ở users.settings.studyPlans[courseId] = [{ from: số buổi, start: 'YYYY-MM-DD' }] → không cần đổi schema.
 * - Cúp: mỗi bài hoàn thành = 1 cúp.
 */
import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { handler, me, notFound } from '../../core/http';
import { pid, vnDateStr } from './learner.shared';
import { withFlashcards } from './course-cards';

export const studyPlanRouter = Router();

type Segment = { from: number; start: string };
type PlanSettings = { studyPlans?: Record<string, Segment[]> };

const DAY = 86400_000;
const addDays = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** 1=T2 … 7=CN */
const isoDow = (s: string) => ((new Date(`${s}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);

/** Ngày học thứ n (0-based) tính từ start (start tính nếu là ngày học) */
function nthStudyDay(start: string, n: number, days: Set<number>) {
  let d = start;
  while (!days.has(isoDow(d))) d = addDays(d, 1);
  for (let k = 0; k < n; k++) {
    d = addDays(d, 1);
    while (!days.has(isoDow(d))) d = addDays(d, 1);
  }
  return d;
}

async function loadGoal(userId: string | null) {
  const g = userId ? await prisma.learningGoal.findFirst({ where: { userId, isActive: true } }) : null;
  const studyDays = g?.studyDays?.length ? g.studyDays : [1, 2, 3, 4, 5];
  return { studyDays, sessionDays: spacedDays(studyDays), minutesPerDay: g?.minutesPerDay ?? 60, targetDate: g?.targetDate ? g.targetDate.toISOString().slice(0, 10) : null, hasGoal: !!g };
}

/**
 * Ngày có buổi học của khoá: chọn từ ngày học trong mục tiêu sao cho giữa 2 buổi luôn có ít nhất 1 ngày nghỉ
 * (kể cả nối sang tuần sau). VD T2–T6 → T2, T4, T6; cả tuần → T2, T4, T6; T7, CN → T7.
 */
function spacedDays(studyDays: number[]) {
  const out: number[] = [];
  for (const d of [...new Set(studyDays)].sort((a, b) => a - b)) {
    const last = out.at(-1);
    if (last !== undefined && d - last < 2) continue;
    if (out.length && out[0] + 7 - d < 2) continue; // sát buổi đầu của tuần sau
    out.push(d);
  }
  return out;
}

export async function buildPlan(userId: string | null, courseId: string) {
  const enr = userId ? await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId, courseId } } }) : null;
  const course = await prisma.course.findFirst({
    where: { id: courseId, deletedAt: null },
    select: {
      id: true,
      slug: true,
      title: true,
      track: true,
      level: true,
      courseSectionCourses: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          title: true,
          partNo: true,
          partTitle: true,
          lessonSections: { where: { deletedAt: null, status: 'PUBLISHED' }, orderBy: { orderIndex: 'asc' }, select: { id: true, title: true, type: true, skill: true, durationMin: true } },
        },
      },
    },
  });
  if (!course) throw notFound('Khoá học');
  const goal = await loadGoal(userId);
  const user = enr && userId ? await prisma.user.findUnique({ where: { id: userId }, select: { settings: true } }) : null;
  const segs: Segment[] = ((user?.settings as PlanSettings | undefined)?.studyPlans?.[courseId] ?? []).slice().sort((a, b) => a.from - b.from);
  const startDate = enr ? vnDateStr(enr.createdAt) : vnDateStr();
  const segments: Segment[] = segs[0]?.from === 0 ? segs : [{ from: 0, start: startDate }, ...segs];

  const lessonIds = course.courseSectionCourses.flatMap((s) => s.lessonSections.map((l) => l.id));
  const progress = userId ? await prisma.lessonProgress.findMany({ where: { userId, lessonId: { in: lessonIds } }, select: { lessonId: true, status: true, completedAt: true } }) : [];
  const done = new Map(progress.filter((p) => p.status === 'COMPLETED').map((p) => [p.lessonId, p.completedAt]));

  // Gom bài thành buổi
  type L = (typeof course.courseSectionCourses)[number]['lessonSections'][number];
  const groups: { sectionId: string; sectionTitle: string; partNo: number; partTitle: string | null; lessons: L[] }[] = [];
  for (const s of course.courseSectionCourses) {
    let cur: L[] = [];
    let mins = 0;
    for (const [j, l] of s.lessonSections.entries()) {
      const d = l.durationMin || 10;
      // Bài cuối chặng (thường là bài ôn/kiểm tra) được gộp nếu chỉ vượt ≤ 50% → tránh buổi chỉ có 1 bài lẻ
      const lastFits = j === s.lessonSections.length - 1 && mins + d <= goal.minutesPerDay * 1.5;
      if (cur.length && mins + d > goal.minutesPerDay && !lastFits) {
        groups.push({ sectionId: s.id, sectionTitle: s.title, partNo: s.partNo, partTitle: s.partTitle, lessons: cur });
        cur = [];
        mins = 0;
      }
      cur.push(l);
      mins += d;
    }
    if (cur.length) groups.push({ sectionId: s.id, sectionTitle: s.title, partNo: s.partNo, partTitle: s.partTitle, lessons: cur });
  }

  const days = new Set(goal.sessionDays);
  const today = vnDateStr();
  const sessions = groups.map((g, i) => {
    const seg = [...segments].reverse().find((s) => s.from <= i)!;
    const date = nthStudyDay(seg.start, i - seg.from, days);
    const lessons = g.lessons.map((l) => ({ id: l.id, title: l.title, type: l.type, skill: l.skill, durationMin: l.durationMin, completed: done.has(l.id), completedAt: done.get(l.id)?.toISOString() ?? null }));
    const cups = lessons.filter((l) => l.completed).length;
    const isDone = cups === lessons.length;
    const completedAt = isDone ? lessons.map((l) => l.completedAt!).sort().at(-1)! : null;
    const state = isDone ? 'done' : date < today ? 'missed' : date === today ? 'today' : 'upcoming';
    return { no: i + 1, date, sectionId: g.sectionId, sectionTitle: g.sectionTitle, partNo: g.partNo, partTitle: g.partTitle, durationMin: lessons.reduce((a, l) => a + (l.durationMin || 10), 0), lessons, cups, total: lessons.length, completedAt, state };
  });

  const sectionsTotal = course.courseSectionCourses.filter((s) => s.lessonSections.length).length;
  const sectionsDone = course.courseSectionCourses.filter((s) => s.lessonSections.length && s.lessonSections.every((l) => done.has(l.id))).length;
  const plannedByToday = sessions.filter((s) => s.date <= today).length;
  const sessionsDone = sessions.filter((s) => s.state === 'done').length;
  const endDate = sessions.at(-1)?.date ?? today;
  const deadline = goal.targetDate && goal.targetDate > today ? goal.targetDate : endDate;
  return {
    course: { id: course.id, slug: course.slug, title: course.title, track: course.track, level: course.level },
    goal,
    enrolled: !!enr,
    today,
    startDate,
    rescheduled: segs.length > 0,
    sessions,
    stats: {
      daysLeft: Math.max(0, daysBetween(today, deadline)),
      totalDays: Math.max(1, daysBetween(startDate, deadline)),
      endDate,
      cups: done.size,
      cupsTotal: lessonIds.length,
      sectionsDone,
      sectionsTotal,
      sessionsDone,
      sessionsTotal: sessions.length,
      plannedByToday,
      missed: sessions.filter((s) => s.state === 'missed').length,
      // % chậm so với kế hoạch (dương = chậm)
      behindPct: plannedByToday ? Math.max(0, Math.round(((plannedByToday - Math.min(sessionsDone, plannedByToday)) / plannedByToday) * 100)) : 0,
      todaySession: sessions.find((s) => s.date === today && s.state !== 'done')?.no ?? null,
      nextSession: sessions.find((s) => s.state !== 'done')?.no ?? null,
    },
  };
}

/** Dời các buổi chưa hoàn thành sang bắt đầu từ hôm nay */
studyPlanRouter.post(
  '/study-plan/:courseId/reschedule',
  handler(async (req) => {
    const userId = me(req).id;
    const courseId = pid(req, 'courseId');
    const plan = await buildPlan(userId, courseId);
    if (!plan.enrolled) throw notFound('Khoá học đã đăng ký');
    const from = (plan.stats.nextSession ?? plan.sessions.length + 1) - 1;
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { settings: true } });
    const settings = (user.settings ?? {}) as PlanSettings & Record<string, unknown>;
    const segs = (settings.studyPlans?.[courseId] ?? []).filter((s) => s.from < from);
    segs.push({ from, start: plan.today });
    const studyPlans = { ...(settings.studyPlans ?? {}), [courseId]: segs };
    await prisma.user.update({ where: { id: userId }, data: { settings: { ...settings, studyPlans } as Prisma.InputJsonObject } });
    return withFlashcards(await buildPlan(userId, courseId), userId);
  })
);
