import crypto from 'node:crypto';
import { z } from 'zod';
import type { Class, Course, CourseTrack, ExamType, Prisma, UserRole } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, HttpError } from '../../core/http';

/**
 * Khoá học viên được thấy / học: khoá của các lớp đang học (thành viên ACTIVE, lớp chưa xoá, chưa lưu trữ).
 * null = không giới hạn — khách (trang giới thiệu), giáo viên, trưởng bộ môn, admin.
 */
export async function studentCourseIds(user?: { id: string; role: UserRole } | null): Promise<Set<string> | null> {
  if (!user || user.role !== 'STUDENT') return null;
  const rows = await prisma.classMember.findMany({
    where: { studentId: user.id, status: 'ACTIVE', class: { deletedAt: null, isArchived: false, courseId: { not: null } } },
    select: { class: { select: { courseId: true } } },
  });
  return new Set(rows.map((r) => r.class.courseId!));
}
/** Học viên mở khoá không thuộc lớp mình → 403 NOT_IN_CLASS (giao diện hiện hướng dẫn nhập mã lớp) */
export const notInClass = () => new HttpError(403, 'NOT_IN_CLASS', 'Khoá học này chỉ dành cho học viên trong lớp. Hãy nhập mã lớp giáo viên cung cấp để tham gia.');
export async function assertCourseAccess(user: { id: string; role: UserRole } | undefined | null, courseId: string) {
  const allowed = await studentCourseIds(user);
  if (allowed && !allowed.has(courseId)) throw notInClass();
}

/** Mục của lớp — trùng 3 mục khoá học của học viên: TOEIC / VSTEP / Tiếng Anh THPT */
export const CLASS_TRACK = z.enum(['TOEIC', 'VSTEP', 'THPT']);

/**
 * Body tạo / sửa lớp gửi `track` hoặc `examType` (lớp chưa gắn khoá) → ghi cả hai cột.
 * exam_type dùng để quy đổi điểm, thống kê theo Part: lớp THPT chấm thang 10 như VSTEP.
 */
export function classTrackData(b: { track?: CourseTrack | null; examType?: ExamType | null }): { track?: CourseTrack; examType?: ExamType } {
  const track = b.track ?? b.examType ?? undefined;
  if (!track) return {};
  return { track, examType: b.examType ?? (track === 'THPT' ? 'VSTEP' : track) };
}

/** Mục hiển thị của lớp: theo khoá học của lớp, lớp cũ chưa gắn khoá → cột track / kỳ thi */
export const trackOfClass = (c: Pick<Class, 'examType'> & { track?: CourseTrack | null; course?: Pick<Course, 'track'> | null }): CourseTrack => c.course?.track ?? c.track ?? c.examType;

/** include lớp dùng chung: giáo viên phụ trách + khoá học của lớp */
export const classCourseSelect = { select: { id: true, slug: true, title: true, track: true, trackGroup: true, coverUrl: true } } as const;

/** Khoá học của lớp trả về cho giao diện */
export const courseOfClass = (c: { course?: { id: string; slug: string; title: string; track: CourseTrack | null; trackGroup?: string | null } | null }) =>
  c.course ? { id: c.course.id, slug: c.course.slug, title: c.course.title, track: c.course.track ?? undefined, trackGroup: c.course.trackGroup ?? undefined } : undefined;

/**
 * Lớp gắn khoá học (id hoặc slug, khoá đã xuất bản) → courseId + mục + kỳ thi quy đổi điểm của lớp.
 * Khoá THPT chấm thang 10 như VSTEP; khoá chưa xếp mục → theo kỳ thi của khoá.
 */
export async function classCourseData(idOrSlug: string) {
  const isId = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const c = await prisma.course.findFirst({ where: { ...(isId ? { id: idOrSlug } : { slug: idOrSlug }), deletedAt: null }, select: { id: true, track: true, examType: true, status: true } });
  if (!c || c.status !== 'PUBLISHED') throw badRequest('Khoá học không tồn tại hoặc chưa xuất bản', 'COURSE_NOT_FOUND');
  const track: CourseTrack = c.track ?? c.examType ?? 'TOEIC';
  return { courseId: c.id, track, examType: (c.examType ?? (track === 'THPT' ? 'VSTEP' : track)) as ExamType };
}

/** Tên ngắn của khoá dùng đặt tên lớp: "TOEIC", "VSTEP", "Tiếng Anh 10", "Ôn thi tốt nghiệp" */
export const courseShortName = (c: { title: string; track?: CourseTrack | null }) =>
  c.track === 'TOEIC' || c.track === 'VSTEP'
    ? c.track
    : c.title
        .replace(/\s*\(Global Success\)\s*/i, '')
        .replace(/^Ôn thi tốt nghiệp THPT.*$/i, 'Ôn thi tốt nghiệp')
        .trim();

/**
 * Chữ đầu mã lớp theo khoá — mỗi khoá một chữ riêng để mã lớp không lẫn giữa các khoá:
 * TOEIC toàn diện T, TOEIC 550+ P, TOEIC 750+ Q · VSTEP toàn diện V, VSTEP B1 S, VSTEP B2 U ·
 * Tiếng Anh 10 / 11 / 12 A / B / C, Ôn thi tốt nghiệp G
 */
const CLASS_PREFIX: Record<string, string> = {
  'luyen-thi-toeic': 'T',
  'toeic-550-nghe-doc': 'P',
  'toeic-750-nghe-doc': 'Q',
  'luyen-thi-vstep': 'V',
  'vstep-b1-4-ky-nang': 'S',
  'vstep-b2-4-ky-nang': 'U',
  'tieng-anh-lop-10': 'A',
  'tieng-anh-lop-11': 'B',
  'tieng-anh-lop-12': 'C',
  'on-thi-tot-nghiep-thpt': 'G',
};
export const classPrefix = (c: { slug: string; track?: CourseTrack | null }) => CLASS_PREFIX[c.slug] ?? (c.track === 'VSTEP' ? 'V' : c.track === 'THPT' ? 'H' : 'T');

/** Trình độ của lớp (CEFR) — phần cuối mã lớp */
export const CLASS_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const CLASS_LEVEL = z.enum(CLASS_LEVELS);

/** Mã lớp có sẵn → số thứ tự + trình độ: "T203A1" → { no: "203", level: "A1" } */
export const splitClassCode = (code: string) => {
  const m = /^([A-Z])(\d{3})(A1|A2|B1|B2|C1|C2)?$/.exec(code);
  return m ? { prefix: m[1], no: m[2], level: m[3] ?? null } : null;
};

/**
 * Lớp của một khoá (cùng nội dung, khác lịch học) đặt mã: chữ đầu khoá + số thứ tự + trình độ lớp, vd T203A1, V201B1 —
 * mã lớp đồng thời là tên lớp và mã mời học viên nhập để vào lớp. Số đánh chung mọi lớp cùng chữ đầu nên không trùng;
 * trình độ chọn theo từng lớp.
 */
export async function nextClassCode(tx: Prisma.TransactionClient | typeof prisma, courseId: string, level: string) {
  const c = await tx.course.findUniqueOrThrow({ where: { id: courseId }, select: { slug: true, track: true } });
  const prefix = classPrefix(c);
  const codes = (await tx.class.findMany({ where: { code: { startsWith: prefix } }, select: { code: true } })).map((x) => x.code);
  const used = codes.map((x) => Number(splitClassCode(x)?.prefix === prefix ? splitClassCode(x)!.no : 0));
  return `${prefix}${Math.max(200, ...used) + 1}${level}`;
}

/** Bảng chữ mã mời: bỏ 0/O/1/I/L dễ nhầm khi đọc cho học viên */
const JOIN_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Mã mời vào lớp: 8 ký tự ngẫu nhiên (31^8 ≈ 850 tỉ tổ hợp) — tách khỏi mã lớp (T203A1… đoán được).
 * Kèm giới hạn số lần nhập mã (limits.joinClass) → không dò được.
 */
/**
 * Lớp chưa có mã mời (tạo từ seed / từ bản app cũ dùng chung DB) → cấp mã ngay (ghi DB + sửa luôn object truyền vào).
 * Gọi trước khi trả danh sách lớp cho giáo viên / trưởng bộ môn / admin, và một lần lúc khởi động.
 */
export async function fillJoinCodes<T extends { id: string; joinCode: string | null }>(rows?: T[]) {
  const missing = rows ? rows.filter((r) => !r.joinCode) : await prisma.class.findMany({ where: { joinCode: null }, select: { id: true, joinCode: true } });
  for (const r of missing) {
    const code = await newJoinCode();
    // where joinCode null: hai request cùng cấp → giữ mã của request đầu
    const done = await prisma.class.updateMany({ where: { id: r.id, joinCode: null }, data: { joinCode: code } });
    r.joinCode = done.count ? code : ((await prisma.class.findUnique({ where: { id: r.id }, select: { joinCode: true } }))?.joinCode ?? null);
  }
  return rows;
}

export async function newJoinCode(tx: Prisma.TransactionClient | typeof prisma = prisma) {
  for (let i = 0; i < 10; i++) {
    const bytes = crypto.randomBytes(8);
    const code = Array.from(bytes, (b) => JOIN_ALPHABET[b % JOIN_ALPHABET.length]).join('');
    if (!(await tx.class.findUnique({ where: { joinCode: code }, select: { id: true } }))) return code;
  }
  throw new Error('Không sinh được mã mời');
}

/** Tên gọi (bỏ họ): "Lương Gia Bảo" → "Gia Bảo"; tên 1 chữ giữ nguyên */
export const givenName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(' ') : parts[0] ?? '';
};

/**
 * Mã học viên trong lớp = mã lớp . STT 2 chữ số . tên gọi: T202A2 + 1 + "Lương Gia Bảo" → "T202A2.01.Gia Bảo".
 * Đổi trình độ lớp thì mã đi theo mã lớp mới; đổi tên tài khoản thì phần tên đổi theo.
 */
export const memberCode = (classCode: string, memberNo: number, fullName: string) => `${classCode}.${String(memberNo).padStart(2, '0')}.${givenName(fullName)}`;

/** Đổi trình độ lớp → mã lớp (= tên lớp) đổi phần trình độ, giữ số thứ tự: T203A1 → T203B1 */
export const codeWithLevel = (code: string, level: string) => {
  const p = splitClassCode(code);
  return p ? `${p.prefix}${p.no}${level}` : code;
};

/** Học viên vào lớp (mã mời / giáo viên thêm) → ghi danh khoá học của lớp; đã ghi danh thì giữ nguyên tiến độ */
export async function enrollClassCourse(tx: Prisma.TransactionClient, courseId: string | null | undefined, studentIds: string[]) {
  if (!courseId || !studentIds.length) return;
  const had = new Set((await tx.courseEnrollment.findMany({ where: { courseId, userId: { in: studentIds } }, select: { userId: true } })).map((e) => e.userId));
  const fresh = studentIds.filter((id) => !had.has(id));
  if (!fresh.length) return;
  await tx.courseEnrollment.createMany({ data: fresh.map((userId) => ({ userId, courseId, source: 'CLASS' })), skipDuplicates: true });
  await tx.course.update({ where: { id: courseId }, data: { studentsCount: { increment: fresh.length } } });
}

/**
 * Tiến độ khoá học của từng học viên trong lớp: % hoàn thành, số bài xong / tổng, bài đang học,
 * điểm bài tập trung bình (các bài đã xong có bài tập), lần học gần nhất.
 */
export async function classCourseProgress(courseId: string, studentIds: string[]) {
  const lessons = await prisma.lesson.findMany({
    where: { deletedAt: null, status: 'PUBLISHED', section: { courseId } },
    select: { id: true, title: true },
    orderBy: [{ section: { orderIndex: 'asc' } }, { orderIndex: 'asc' }],
  });
  const ids = lessons.map((l) => l.id);
  const [enrolls, progress] = await Promise.all([
    prisma.courseEnrollment.findMany({ where: { courseId, userId: { in: studentIds } } }),
    prisma.lessonProgress.findMany({ where: { userId: { in: studentIds }, lessonId: { in: ids } }, select: { userId: true, lessonId: true, status: true, bestScorePct: true, updatedAt: true } }),
  ]);
  const title = new Map(lessons.map((l) => [l.id, l.title]));
  return {
    lessonsTotal: ids.length,
    /** từng bài: số học viên trong lớp đã học xong, điểm bài tập trung bình */
    lessons: ids.map((lessonId) => {
      const done = progress.filter((p) => p.lessonId === lessonId && p.status === 'COMPLETED');
      const scored = done.filter((p) => p.bestScorePct !== null);
      return { lessonId, done: done.length, avgPct: scored.length ? Math.round(scored.reduce((t, p) => t + (p.bestScorePct ?? 0), 0) / scored.length) : null };
    }),
    students: studentIds.map((sid) => {
      const mine = progress.filter((p) => p.userId === sid);
      const done = mine.filter((p) => p.status === 'COMPLETED');
      const scored = done.filter((p) => p.bestScorePct !== null);
      const e = enrolls.find((x) => x.userId === sid);
      const last = mine.reduce<Date | null>((a, p) => (!a || p.updatedAt > a ? p.updatedAt : a), null);
      const next = ids.find((id) => !done.some((d) => d.lessonId === id));
      return {
        studentId: sid,
        enrolled: !!e,
        lessonsDone: done.length,
        progressPct: ids.length ? Math.round((done.length / ids.length) * 100) : 0,
        avgExercisePct: scored.length ? Math.round(scored.reduce((t, p) => t + (p.bestScorePct ?? 0), 0) / scored.length) : null,
        /** bài tiếp theo cần học (null = đã học hết khoá) */
        currentLesson: next ? (title.get(next) ?? null) : null,
        lastStudyAt: last?.toISOString() ?? null,
      };
    }),
  };
}
