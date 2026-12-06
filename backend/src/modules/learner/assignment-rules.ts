/**
 * Luật nghiệp vụ bài giao dùng chung cho MỌI đường làm / nộp bài (đề thi, Part, chép chính tả, Viết/Nói, tự chấm luyện tập, bài giảng):
 *  - thấy bài: đã giao (≠ DRAFT), tới giờ mở, học viên còn ACTIVE trong lớp
 *  - làm / nộp: thêm chưa đóng, chưa quá hạn (trừ khi cho nộp trễ)
 *  - điểm luôn quy về thang của bài giao (maxScore)
 */
import type { Assignment, Prisma } from '@prisma/client';
import { badRequest, forbidden, notFound } from '../../core/http';
import type { Tx } from './learner.shared';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Điểm thô → thang bài giao: (raw / rawMax) × maxScore, kẹp [0, maxScore] */
export const toAssignmentScale = (raw: number, rawMax: number, maxScore: unknown) =>
  round1(Math.min(1, Math.max(0, rawMax > 0 ? raw / rawMax : 0)) * Number(maxScore ?? 10));

/** Điều kiện "đã mở" (không hẹn giờ hoặc đã tới giờ) */
export const openedWhere = (now = new Date()): Prisma.AssignmentWhereInput => ({ OR: [{ openAt: null }, { openAt: { lte: now } }] });

/** Bài học viên được NHÌN THẤY */
export const visibleAssignmentWhere = (studentId: string, now = new Date()): Prisma.AssignmentWhereInput => ({
  deletedAt: null,
  status: { not: 'DRAFT' },
  ...openedWhere(now),
  class: { deletedAt: null, classMemberClasss: { some: { studentId, status: 'ACTIVE' } } },
});

/** Bài học viên được LÀM / NỘP lúc này → { late } */
/** Hạn nộp hiệu lực của MỘT học viên: gia hạn riêng (giáo viên cấp) thay hạn chung */
export const dueOf = (a: { dueAt: Date | null }, s?: { extendedDueAt?: Date | null } | null) => s?.extendedDueAt ?? a.dueAt;

export function assertWorkable(a: Pick<Assignment, 'status' | 'openAt' | 'dueAt' | 'allowLate' | 'deletedAt'>, now = new Date(), sub?: { extendedDueAt?: Date | null } | null) {
  if (a.deletedAt) throw notFound('Bài tập');
  if (a.status === 'DRAFT') throw forbidden('Bài tập chưa được giao');
  if (a.status === 'CLOSED') throw badRequest('Bài tập đã đóng', 'CLOSED');
  if (a.openAt && a.openAt > now) throw badRequest('Bài tập chưa tới giờ mở', 'NOT_OPEN');
  const due = dueOf(a, sub);
  const late = !!due && due < now;
  if (late && !a.allowLate) throw badRequest('Đã quá hạn nộp', 'OVERDUE');
  return { late };
}

export async function assertActiveMember(db: Pick<Tx, 'classMember'>, classId: string, studentId: string) {
  const m = await db.classMember.findUnique({ where: { classId_studentId: { classId, studentId } }, select: { status: true } });
  if (m?.status !== 'ACTIVE') throw forbidden('Bạn không còn ở trong lớp này');
}

/** Điểm tối đa thô của một lượt làm bài (khớp toAttemptSummary) */
export function attemptRawMax(at: { mode: string; totalCount: number; scoreListening: unknown; scoreReading: unknown }, examType: string) {
  if (at.mode === 'DICTATION') return 100;
  if (at.mode !== 'FULL') return at.totalCount;
  if (examType === 'VSTEP') return 10;
  return (at.scoreListening !== null ? 495 : 0) + (at.scoreReading !== null ? 495 : 0) || 990;
}

/**
 * Ghi điểm bài giao từ lượt thi được tính (submission.attemptId = attemptId), quy về thang bài giao.
 * Gọi sau khi nộp và sau mỗi lần tính lại điểm VSTEP (giáo viên chấm Viết/Nói, trưởng bộ môn điều chỉnh).
 */
export async function syncAssignmentScore(tx: Tx, attemptId: string) {
  const sub = await tx.assignmentSubmission.findFirst({ where: { attemptId }, include: { assignment: { select: { maxScore: true } } } });
  if (!sub) return;
  const at = await tx.examAttempt.findUnique({
    where: { id: attemptId },
    select: { status: true, mode: true, totalCount: true, scoreTotal: true, scoreListening: true, scoreReading: true, selectedParts: true, test: { select: { examType: true } } },
  });
  if (!at || at.status !== 'COMPLETED' || at.scoreTotal === null) return;
  const examType = at.test?.examType ?? (at.selectedParts[0]?.startsWith('VSTEP') ? 'VSTEP' : 'TOEIC');
  const score = toAssignmentScale(Number(at.scoreTotal), attemptRawMax(at, examType), sub.assignment.maxScore);
  await tx.assignmentSubmission.update({ where: { id: sub.id }, data: { status: 'GRADED', score, gradedAt: sub.gradedAt ?? new Date() } });
}
