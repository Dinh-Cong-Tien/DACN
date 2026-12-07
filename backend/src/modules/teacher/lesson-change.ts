/**
 * Bài học của khoá dùng chung cho NHIỀU lớp: giáo viên (TEACHER) đổi video / đề kiểm tra / phụ đề → tạo ĐỀ XUẤT,
 * trưởng bộ môn duyệt mới áp dụng (hàng chờ "Phê duyệt học liệu", loại LESSON_CHANGE). Trưởng bộ môn / quản trị: áp dụng ngay.
 * Mỗi giáo viên giữ tối đa 1 đề xuất đang chờ cho mỗi (bài, loại) — gửi lại thì cập nhật đề xuất cũ.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { notify } from '../admin/audit';
import { removeFile } from '../../lib/storage';
import { activeStudentIds, notifyUsers } from './teacher.service';

export type LessonChangeKind = 'VIDEO' | 'TEST' | 'TRANSCRIPT';
export const LESSON_VIDEO_URL = '/api/v1/learner/lesson-videos/';
/** Khoá lưu trữ của video tự tải lên (null nếu là link YouTube/Vimeo/ngoài) */
export const localVideoFile = (url?: string | null) => (url?.startsWith(LESSON_VIDEO_URL) ? `lesson-videos/${path.basename(url)}` : null);

type Payload = { videoUrl?: string | null; exercises?: unknown; passScorePct?: number | null; baseUpdatedAt?: string; cues?: unknown };
export const KIND_LABEL: Record<string, string> = { VIDEO: 'Đổi video', TEST: 'Sửa đề kiểm tra', TRANSCRIPT: 'Phụ đề video' };

/** Ghi thay đổi vào bài học (trong transaction). Trả video cũ/mới để xử lý sau khi commit (xoá tệp, báo học viên). */
export async function applyLessonChange(tx: Prisma.TransactionClient, lessonId: string, kind: string, payload: Payload) {
  const l = await tx.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { id: true, type: true, videoUrl: true, contentMd: true } });
  if (kind === 'VIDEO') {
    const videoUrl = payload.videoUrl ?? null;
    // gắn video: bài đọc → bài video (chữ cũ thành ghi chú); gỡ video: bài có nội dung chữ trở lại bài đọc
    const type = videoUrl ? 'VIDEO' : l.type === 'VIDEO' && l.contentMd ? 'READING' : l.type;
    const row = await tx.lesson.update({ where: { id: l.id }, data: { videoUrl, type }, select: { id: true, type: true, videoUrl: true } });
    return { row, oldVideoUrl: l.videoUrl, newVideoUrl: videoUrl };
  }
  if (kind === 'TEST') {
    await tx.lesson.update({ where: { id: l.id }, data: { exercises: payload.exercises as Prisma.InputJsonValue, ...(payload.passScorePct ? { passScorePct: payload.passScorePct } : {}) } });
    return { row: { id: l.id, type: l.type, videoUrl: l.videoUrl } };
  }
  await tx.lesson.update({ where: { id: l.id }, data: { transcript: (payload.cues as Prisma.InputJsonValue | null) ?? Prisma.DbNull } });
  return { row: { id: l.id, type: l.type, videoUrl: l.videoUrl } };
}

/** Sau khi video đổi đã commit: xoá tệp video cũ tự lưu trữ, báo học viên các lớp học khoá này khi bài mới có video */
export async function afterVideoChange(lessonId: string, oldUrl: string | null | undefined, newUrl: string | null | undefined) {
  const old = localVideoFile(oldUrl);
  if (old && oldUrl !== newUrl) await removeFile(old).catch(() => undefined);
  if (!newUrl || oldUrl) return;
  const l = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { id: true, title: true, section: { select: { courseId: true, course: { select: { title: true, slug: true } } } } } });
  if (!l) return;
  const classes = await prisma.class.findMany({ where: { courseId: l.section.courseId, isArchived: false, deletedAt: null }, select: { id: true } });
  const students = [...new Set((await Promise.all(classes.map((c) => activeStudentIds(c.id)))).flat())];
  await notifyUsers(students, { type: 'CLASS', title: `Video bài giảng mới — ${l.section.course.title}`, message: l.title, link: `/app/courses/${l.section.course.slug}/lessons/${l.id}`, refType: 'LESSON', refId: l.id });
}

/** Giáo viên gửi đề xuất (tạo mới hoặc cập nhật đề xuất đang chờ của chính mình) + báo trưởng bộ môn */
export async function proposeLessonChange(authorId: string, lessonId: string, kind: LessonChangeKind, payload: Payload) {
  const { id, replacedVideo } = await prisma.$transaction(async (tx) => {
    const cur = await tx.lessonChangeRequest.findFirst({ where: { lessonId, kind, authorId, status: 'PENDING_REVIEW', deletedAt: null } });
    const json = payload as Prisma.InputJsonObject;
    // chỉ ghi đè khi đề xuất VẪN đang chờ (trưởng bộ môn vừa duyệt / từ chối → tạo đề xuất mới, không sửa bản đã kết luận)
    const upd = cur ? await tx.lessonChangeRequest.updateMany({ where: { id: cur.id, status: 'PENDING_REVIEW', deletedAt: null }, data: { payload: json } }) : { count: 0 };
    const row = upd.count ? { id: cur!.id } : await tx.lessonChangeRequest.create({ data: { lessonId, kind, authorId, payload: json } });
    const replaced = upd.count && kind === 'VIDEO' ? ((cur!.payload as Payload | undefined)?.videoUrl ?? null) : null;
    const l = await tx.lesson.findUniqueOrThrow({ where: { id: lessonId }, select: { title: true } });
    const u = await tx.user.findUnique({ where: { id: authorId }, select: { fullName: true, department: { select: { headId: true } } } });
    if (u?.department?.headId)
      await notify([u.department.headId], { type: 'REVIEW', title: 'Đề xuất sửa bài học chờ duyệt', message: `${u.fullName}: "${l.title.slice(0, 100)}" · ${KIND_LABEL[kind]}`, link: '/head/approvals', refType: 'LESSON_CHANGE', refId: row.id }, tx);
    return { id: row.id, replacedVideo: replaced };
  });
  // video tải lên của đề xuất cũ (bị thay) không còn dùng — trừ khi bài học / đề xuất khác vẫn trỏ tới
  const stillUsed = replacedVideo
    ? (await prisma.lesson.count({ where: { videoUrl: replacedVideo } })) +
      (await prisma.lessonChangeRequest.count({ where: { status: 'PENDING_REVIEW', deletedAt: null, payload: { path: ['videoUrl'], equals: replacedVideo } } }))
    : 0;
  if (replacedVideo && replacedVideo !== payload.videoUrl && !stillUsed) {
    const f = localVideoFile(replacedVideo);
    if (f) await removeFile(f).catch(() => undefined);
  }
  return { pending: true as const, requestId: id };
}

/** Đề xuất đang chờ của giáo viên cho một bài (để hiện "đang chờ duyệt") */
export const myPendingChange = (authorId: string, lessonId: string, kind: LessonChangeKind) =>
  prisma.lessonChangeRequest.findFirst({ where: { lessonId, kind, authorId, status: 'PENDING_REVIEW', deletedAt: null }, select: { id: true, payload: true, createdAt: true, updatedAt: true } });
