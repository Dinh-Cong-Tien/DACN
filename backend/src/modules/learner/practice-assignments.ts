/**
 * Tự chấm bài giáo viên giao dạng luyện tập (không cần nộp tay):
 *   - TRANSLATION (assignments.type = GRAMMAR, target_config.kind = TRANSLATION, lessonId): xong khi ≥ 80% câu của bài dịch đạt (≥ 70 điểm)
 *   - FLASHCARD   (assignments.type = VOCAB,   target_config.kind = FLASHCARD, courseId + sessionNo): xong khi ≥ 80% từ của buổi đã nhớ
 * Điểm = % hoàn thành quy về thang điểm của bài giao, giữ điểm cao nhất. Dùng lại loại bài có sẵn (GRAMMAR / VOCAB) để không phải
 * thêm giá trị enum vào database dùng chung — phân biệt bằng target_config.kind.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { dueOf, openedWhere } from './assignment-rules';

export const PRACTICE_DONE_PCT = 80;
type Tx = Prisma.TransactionClient | typeof prisma;

async function openSubs(tx: Tx, userId: string, kind: 'TRANSLATION' | 'FLASHCARD', match: Record<string, string | number>) {
  const subs = await tx.assignmentSubmission.findMany({
    where: {
      studentId: userId,
      status: { in: ['TODO', 'SUBMITTED', 'LATE', 'GRADED'] },
      // đã mở + học viên còn trong lớp (rời lớp / bài hẹn giờ chưa mở → không tự chấm)
      assignment: { deletedAt: null, status: 'OPEN', targetConfig: { path: ['kind'], equals: kind }, ...openedWhere(), class: { classMemberClasss: { some: { studentId: userId, status: 'ACTIVE' } } } },
    },
    include: { assignment: true },
  });
  return subs.filter((s) => Object.entries(match).every(([k, v]) => (s.assignment.targetConfig as Record<string, unknown>)[k] === v));
}

async function grade(tx: Tx, subs: Awaited<ReturnType<typeof openSubs>>, pct: number) {
  const now = new Date();
  for (const s of subs) {
    const a = s.assignment;
    const due = dueOf(a, s);
    if (due && due < now && !a.allowLate) continue;
    if (pct < PRACTICE_DONE_PCT) continue;
    const score = Math.round(((pct * Number(a.maxScore)) / 100) * 10) / 10;
    const best = Math.max(score, s.score === null ? 0 : Number(s.score));
    if (s.status === 'GRADED' && best === Number(s.score)) continue;
    await tx.assignmentSubmission.update({ where: { id: s.id }, data: { status: 'GRADED', score: best, submittedAt: s.submittedAt ?? now, gradedAt: now, ...(s.submittedAt ? {} : { isLate: !!due && due < now }) } });
  }
}

/** Sau khi lưu một câu dịch: % câu đạt của bài → chấm các bài giao luyện dịch tương ứng */
export async function gradeTranslationAssignments(userId: string, lessonId: string, totalSentences: number, countPassed: () => Promise<number>) {
  const subs = await openSubs(prisma, userId, 'TRANSLATION', { lessonId });
  if (!subs.length) return;
  // số câu tự làm đạt (bỏ câu đã xem đáp án trước khi đạt — kể cả ở bài khác cùng câu mẫu), do translation.ts tính
  const passed = await countPassed();
  await grade(prisma, subs, Math.round((passed / Math.max(1, totalSentences)) * 100));
}

/** Sau khi chấm một thẻ: % từ đã nhớ của buổi được giao → chấm các bài giao flashcard của khoá */
export async function gradeFlashcardAssignments(userId: string, courseId: string, deckOf: (sessionNo: number) => Promise<{ keys: string[] } | null>) {
  const subs = await openSubs(prisma, userId, 'FLASHCARD', { courseId });
  for (const s of subs) {
    const no = Number((s.assignment.targetConfig as { sessionNo?: number }).sessionNo);
    const deck = await deckOf(no);
    if (!deck?.keys.length) continue;
    const learned = await prisma.courseCardProgress.count({ where: { userId, courseId, cardKey: { in: deck.keys }, state: 2 } });
    await grade(prisma, [s], Math.round((learned / deck.keys.length) * 100));
  }
}
