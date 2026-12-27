/**
 * Gợi ý khoá học dựa trên khoá học viên đã xem / đang học / đã ghi danh / đang theo dõi / lớp đang học.
 * - GET  /learner/courses/recommendations?limit=8
 * - POST /learner/courses/:idOrSlug/view   (ghi lượt xem, gộp các lần mở trong 30 phút)
 * - GET  /catalog/courses/:idOrSlug/related?limit=6   (courseRelatedRouter, gắn ở catalog)
 * Tính điểm: course-reco.score.ts. Bảng course_views có thể chưa có (migration chưa chạy) → coi như rỗng.
 */
import { Router } from 'express';
import { z } from 'zod';
import type { CourseRecoBasis, CourseRecoItem, CourseRecommendations } from '@toeic-vstep/shared';
import { prisma } from '../../lib/prisma';
import { onlyStudent, optionalAuth } from '../../core/auth';
import { handler, me, notFound, parse, type AuthUser } from '../../core/http';
import { courseInclude, isUuid, lessonStates, OLD_SLUG, progressMap, PUBLISHED, toCourse } from '../catalog/courses';
import { studentCourseIds } from '../catalog/class-track';
import { buildSeeds, rankForUser, rankRelated, type CourseFeat, type RawSignal } from './course-reco.score';

export const courseRecoRouter = Router();
export const courseRelatedRouter = Router();

// ---------- course_views: kiểm tra bảng đã có (true thì nhớ luôn, false thì hỏi lại sau 60 giây) ----------
let viewsReady: { ok: boolean; at: number } | null = null;
async function courseViewsReady(): Promise<boolean> {
  if (viewsReady && (viewsReady.ok || Date.now() - viewsReady.at < 60_000)) return viewsReady.ok;
  try {
    const r = await prisma.$queryRaw<{ ok: boolean }[]>`SELECT to_regclass('public.course_views') IS NOT NULL AS ok`;
    viewsReady = { ok: !!r[0]?.ok, at: Date.now() };
  } catch {
    viewsReady = { ok: false, at: Date.now() };
  }
  return viewsReady.ok;
}

/** id hoặc slug (kể cả slug cũ) → id khoá đang phát hành */
async function courseIdOf(idOrSlug: string): Promise<string | null> {
  const c = await prisma.course.findFirst({ where: { ...PUBLISHED, ...(isUuid(idOrSlug) ? { id: idOrSlug } : { slug: OLD_SLUG[idOrSlug] ?? idOrSlug }) }, select: { id: true } });
  return c?.id ?? null;
}

/** Đặc trưng mọi khoá đang phát hành, theo thứ tự danh sách công khai (để màu bìa dự phòng khớp) */
async function allCourseFeats() {
  const rows = await prisma.course.findMany({
    where: PUBLISHED,
    select: { id: true, title: true, examType: true, track: true, trackGroup: true, category: true, level: true, isFree: true, ratingAvg: true, _count: { select: { courseEnrollmentCourses: true } } },
    orderBy: [{ trackOrder: 'asc' }, { createdAt: 'asc' }],
  });
  const feats: CourseFeat[] = rows.map((c) => ({
    id: c.id,
    title: c.title,
    examType: c.examType,
    track: c.track,
    trackGroup: c.trackGroup,
    category: c.category,
    level: c.level,
    students: c._count.courseEnrollmentCourses,
    rating: Number(c.ratingAvg),
    isFree: c.isFree,
  }));
  return { feats, order: new Map(rows.map((c, i) => [c.id, i])) };
}

/** Co-enrollment: với mỗi khoá căn cứ → số học viên (khác `exceptUser`) học cả khoá đó và từng khoá khác */
async function coEnrollment(seedIds: string[], exceptUser?: string) {
  const out = new Map<string, Map<string, number>>();
  if (!seedIds.length) return out;
  const seedRows = await prisma.courseEnrollment.findMany({ where: { courseId: { in: seedIds }, ...(exceptUser ? { userId: { not: exceptUser } } : {}) }, select: { userId: true, courseId: true }, take: 5000 });
  const users = [...new Set(seedRows.map((r) => r.userId))];
  if (!users.length) return out;
  const all = await prisma.courseEnrollment.findMany({ where: { userId: { in: users } }, select: { userId: true, courseId: true }, take: 20000 });
  const byUser = new Map<string, string[]>();
  all.forEach((r) => byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r.courseId]));
  for (const r of seedRows) {
    const m = out.get(r.courseId) ?? new Map<string, number>();
    for (const other of byUser.get(r.userId) ?? []) if (other !== r.courseId) m.set(other, (m.get(other) ?? 0) + 1);
    out.set(r.courseId, m);
  }
  return out;
}

/** Khoá theo thứ tự xếp hạng → DTO như danh sách công khai (sections rỗng cho nhẹ) + quyền mở khoá */
async function toItems(ranked: { courseId: string; score: number; reasons: string[] }[], order: Map<string, number>, user?: AuthUser | null): Promise<CourseRecoItem[]> {
  if (!ranked.length) return [];
  const rows = await prisma.course.findMany({ where: { ...PUBLISHED, id: { in: ranked.map((r) => r.courseId) } }, include: courseInclude });
  const byId = new Map(rows.map((c) => [c.id, c]));
  const progress = await progressMap(user?.id, rows.flatMap((c) => c.courseSectionCourses.flatMap((s) => s.lessonSections.map((l) => l.id))));
  const allowed = await studentCourseIds(user ?? null);
  return ranked
    .filter((r) => byId.has(r.courseId))
    .map((r) => {
      const c = byId.get(r.courseId)!;
      return { course: { ...toCourse(c, order.get(c.id) ?? 0, lessonStates(c, progress, !!user)), sections: [] }, score: r.score, reasons: r.reasons, accessible: !allowed || allowed.has(c.id) };
    });
}

/** Tín hiệu của học viên với các khoá */
async function userSignals(userId: string) {
  const [enrolls, studying, classes, follows, views] = await Promise.all([
    prisma.courseEnrollment.findMany({ where: { userId }, select: { courseId: true, updatedAt: true, completedAt: true } }),
    prisma.lessonProgress.findMany({ where: { userId }, select: { status: true, timeSpentSec: true, updatedAt: true, lesson: { select: { section: { select: { courseId: true } } } } }, take: 5000 }),
    prisma.classMember.findMany({ where: { studentId: userId, status: 'ACTIVE', class: { deletedAt: null, isArchived: false, courseId: { not: null } } }, select: { joinedAt: true, class: { select: { courseId: true } } } }),
    prisma.bookmark.findMany({ where: { userId, targetType: 'COURSE' }, select: { targetId: true, createdAt: true } }),
    (async () => {
      if (!(await courseViewsReady())) return [];
      try {
        return await prisma.courseView.findMany({ where: { userId }, select: { courseId: true, viewCount: true, lastViewedAt: true } });
      } catch {
        return [];
      }
    })(),
  ]);
  const signals: RawSignal[] = [];
  enrolls.forEach((e) => signals.push({ courseId: e.courseId, kind: 'ENROLLED', at: e.completedAt ?? e.updatedAt, completed: !!e.completedAt }));
  const study = new Map<string, { min: number; done: number; at: Date }>();
  studying.forEach((p) => {
    const id = p.lesson.section.courseId;
    const cur = study.get(id) ?? { min: 0, done: 0, at: p.updatedAt };
    cur.min += p.timeSpentSec / 60;
    if (p.status === 'COMPLETED') cur.done++;
    if (p.updatedAt > cur.at) cur.at = p.updatedAt;
    study.set(id, cur);
  });
  study.forEach((v, courseId) => signals.push({ courseId, kind: 'STUDYING', at: v.at, count: v.min, done: v.done }));
  classes.forEach((m) => signals.push({ courseId: m.class.courseId!, kind: 'CLASS', at: m.joinedAt }));
  follows.forEach((b) => signals.push({ courseId: b.targetId, kind: 'FOLLOWED', at: b.createdAt }));
  views.forEach((v) => signals.push({ courseId: v.courseId, kind: 'VIEWED', at: v.lastViewedAt, count: v.viewCount }));
  // không gợi ý lại: khoá đã học xong, đang ghi danh, lớp đang học
  const exclude = new Set([...enrolls.map((e) => e.courseId), ...classes.map((m) => m.class.courseId!)]);
  return { signals, exclude };
}

// GET /learner/courses/recommendations?limit=8
courseRecoRouter.get(
  '/courses/recommendations',
  handler(async (req): Promise<CourseRecommendations> => {
    const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(20).default(8) }), req.query);
    const user = me(req);
    const now = new Date();
    const [{ feats, order }, { signals, exclude }, goal] = await Promise.all([
      allCourseFeats(),
      userSignals(user.id),
      prisma.learningGoal.findFirst({ where: { userId: user.id, isActive: true }, orderBy: { updatedAt: 'desc' }, select: { examType: true } }),
    ]);
    const known = new Set(feats.map((f) => f.id));
    const seeds = buildSeeds(signals, now).filter((s) => known.has(s.courseId));
    const co = await coEnrollment(seeds.map((s) => s.courseId), user.id);
    const ranked = rankForUser(feats, seeds, { now, goalExam: goal?.examType ?? null, co, exclude }).slice(0, limit);
    const title = new Map(feats.map((f) => [f.id, f.title]));
    const basedOn: CourseRecoBasis[] = seeds.slice(0, 5).map((s) => ({ courseId: s.courseId, title: title.get(s.courseId)!, signal: s.followed && s.kind === 'VIEWED' ? 'FOLLOWED' : s.kind }));
    return { items: await toItems(ranked, order, user), basedOn };
  })
);

// POST /learner/courses/:idOrSlug/view — gộp các lần mở trong 30 phút thành 1 lượt
courseRecoRouter.post(
  '/courses/:idOrSlug/view',
  onlyStudent,
  handler(async (req) => {
    const userId = me(req).id;
    if (!(await courseViewsReady())) return { ok: false };
    const courseId = await courseIdOf(String(req.params.idOrSlug));
    if (!courseId) throw notFound('Khoá học');
    const now = new Date();
    try {
      const r = await prisma.courseView.updateMany({ where: { userId, courseId, lastViewedAt: { lt: new Date(now.getTime() - 30 * 60_000) } }, data: { viewCount: { increment: 1 }, lastViewedAt: now } });
      if (!r.count) await prisma.courseView.createMany({ data: [{ userId, courseId, lastViewedAt: now }], skipDuplicates: true });
      return { ok: true };
    } catch {
      return { ok: false };
    }
  })
);

// GET /catalog/courses/:idOrSlug/related?limit=6
courseRelatedRouter.get(
  '/courses/:idOrSlug/related',
  optionalAuth,
  handler(async (req) => {
    const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(20).default(6) }), req.query);
    const courseId = await courseIdOf(String(req.params.idOrSlug));
    if (!courseId) throw notFound('Khoá học');
    const { feats, order } = await allCourseFeats();
    const base = feats.find((f) => f.id === courseId)!;
    const co = (await coEnrollment([courseId])).get(courseId) ?? new Map<string, number>();
    const ranked = rankRelated(base, feats, co).slice(0, limit);
    // kèm khoá gốc: trang khoá bị khoá (chưa vào lớp) vẫn có id để nút Theo dõi dùng
    return { course: { id: base.id, title: base.title }, items: await toItems(ranked, order, req.user) };
  })
);
