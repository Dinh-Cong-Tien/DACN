/**
 * Exam / Practice engine phía học viên — luồng #3 (bắt đầu), #4 (auto-save), #5 (nộp bài), #6 (nộp Viết/Nói) mục 10.7.
 */
import { Router } from 'express';
import { pid } from './learner.shared';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import type { AttemptMode, ExamPart, ExamType, MistakeCause, Question } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, conflict, forbidden, handler, me, notFound, pageQuery, paged, parse } from '../../core/http';
import { selectPracticeQuestions, type PracticeSelection } from './practice-select';
import {
  PART_NAME,
  correctKeyOf,
  feToParts,
  findTest,
  isListeningPart,
  isObjective,
  partToFe,
  toIQuestion,
  recordActivity,
  selectedKeyOf,
  toIMockTest,
  toeicScaled,
  vstepCefr,
  vstepScaled,
  asOfVersions,
  applyMistakeOutcomes,
  type Tx,
} from './learner.shared';
import { evaluateAchievements } from './progress';
import { completedAttempts } from '../catalog/counts';
import { broadcast } from '../../lib/realtime';
import { assertCourseAccess } from '../catalog/class-track';
import { lockedQuestionIds } from '../catalog/tests';
import { EMPTY_EXAM_STATE, canWriteAnswer, examClockSec, mergeExamState, planStages, stageKeyOfPart, type ExamState, typedAnswerMatches } from '@toeic-vstep/shared';
import { refreshPathMeta } from './path-sync';
import { assertActiveMember, assertWorkable, dueOf, syncAssignmentScore } from './assignment-rules';
import { aiDraftFor } from './ai-grading';
import { geminiEnabled } from '../../lib/gemini';
import { recordTagResults, type TagResult } from './tag-mastery';
import { assertWithin, entitlementOf, vipExams } from '../../core/entitlements';
import { settingNum } from '../../lib/settings';

export const attemptsRouter = Router();

/** Đẩy số lượt làm mới của đề qua WebSocket → thẻ đề / trang chi tiết đề cập nhật ngay, không cần F5 */
export async function pushTestAttempts(testId: string, slug: string) {
  try {
    const n = (await completedAttempts([testId])).get(testId) ?? 0;
    broadcast({ type: 'test.attempts', testId, slug, attempts: n });
  } catch {
    /* không chặn luồng nộp bài */
  }
}

const vstepSkill = (p: ExamPart) => (p.startsWith('VSTEP_L') ? 'L' : p.startsWith('VSTEP_R') ? 'R' : p.startsWith('VSTEP_W') ? 'W' : p.startsWith('VSTEP_S') ? 'S' : null);
const half = (x: number) => Math.round(x * 2) / 2;

/**
 * Điểm VSTEP đề full theo quy chế: điểm tổng = trung bình 4 kỹ năng (thang 10), làm tròn 0,5.
 * - Nghe, Đọc: tự chấm theo tỉ lệ câu đúng.
 * - Viết: Task 1 hệ số 1, Task 2 hệ số 2. Nói: trung bình các phần. Điểm do giáo viên chấm (attempt_answers.score).
 * - Câu Viết/Nói bỏ trống = 0. Còn bài đã nộp mà chưa chấm → trạng thái GRADING, chưa có điểm tổng/CEFR.
 * Gọi khi nộp bài, khi giáo viên công bố điểm, khi trưởng bộ môn điều chỉnh điểm.
 */
export async function recomputeVstep(tx: Tx, attemptId: string) {
  const at = await tx.examAttempt.findUnique({ where: { id: attemptId }, include: { test: { select: { examType: true } } } });
  if (!at || !at.submittedAt) return;
  if (at.mode !== 'FULL' || at.test?.examType !== 'VSTEP') return completeManualAttempt(tx, at.id, at.status);
  const rows = await tx.attemptAnswer.findMany({ where: { attemptId }, include: { question: { select: { part: true, type: true } } } });
  const obj = { L: { c: 0, t: 0 }, R: { c: 0, t: 0 } };
  const manual: Record<'W' | 'S', { id: string; waiting: boolean; w: number; v: number }[]> = { W: [], S: [] };
  const waiting = { W: false, S: false };
  for (const r of rows) {
    const k = vstepSkill(r.question.part);
    if (!k) continue;
    if (k === 'L' || k === 'R') {
      if (!isObjective(r.question)) continue;
      obj[k].t += 1;
      if (r.isCorrect) obj[k].c += 1;
      continue;
    }
    const answered = !!(r.textAnswer?.trim() || r.audioUrl);
    if (answered && r.score === null) waiting[k] = true;
    manual[k].push({ id: r.id, waiting: answered && r.score === null, w: r.question.part === 'VSTEP_W2' ? 2 : 1, v: answered && r.score !== null ? Number(r.score) : 0 });
  }
  const wavg = (xs: { w: number; v: number }[]) => (xs.length ? half(xs.reduce((a, x) => a + x.w * x.v, 0) / xs.reduce((a, x) => a + x.w, 0)) : null);
  const L = obj.L.t ? vstepScaled(obj.L.c, obj.L.t) : null;
  const R = obj.R.t ? vstepScaled(obj.R.c, obj.R.t) : null;
  // Kỹ năng còn bài chưa chấm → chưa có điểm kỹ năng đó
  const W = waiting.W ? null : wavg(manual.W);
  const S = waiting.S ? null : wavg(manual.S);
  const pending = waiting.W || waiting.S;
  const skills = [L, R, W, S].filter((x): x is number => x !== null);
  const total = pending || !skills.length ? null : half(skills.reduce((a, b) => a + b, 0) / skills.length);
  // Còn bài chưa chấm: điểm TẠM theo bản chấm AI (đủ AI cho mọi bài đang chờ) — lưu riêng, không ghi score_total / CEFR chính thức
  let provisional: Prisma.InputJsonObject | null = null;
  if (pending) {
    const waitIds = [...manual.W, ...manual.S].filter((m) => m.waiting).map((m) => m.id);
    const ai = await tx.grading.findMany({ where: { answerId: { in: waitIds }, graderType: 'AI' }, orderBy: { gradedAt: 'desc' }, select: { answerId: true, totalScore: true } });
    const aiOf = new Map<string, number>();
    for (const g of ai) if (g.answerId && !aiOf.has(g.answerId)) aiOf.set(g.answerId, Number(g.totalScore));
    if (waitIds.every((id) => aiOf.has(id))) {
      const fill = (xs: typeof manual.W) => wavg(xs.map((m) => (m.waiting ? { ...m, v: aiOf.get(m.id)! } : m)));
      const pw = fill(manual.W);
      const ps = fill(manual.S);
      const pskills = [L, R, pw, ps].filter((x): x is number => x !== null);
      const pt = pskills.length ? half(pskills.reduce((a, b) => a + b, 0) / pskills.length) : null;
      if (pt !== null) provisional = { total: pt, writing: pw, speaking: ps, cefr: vstepCefr(pt), by: 'AI' };
    }
    // chưa đủ bản AI (không có key Gemini / hết lượt): dùng điểm TỰ CHẤM của học viên nếu đã nhập (giữ qua các lần tính lại)
    const self = at.provisionalScores as { by?: string; selfWriting?: number | null; selfSpeaking?: number | null } | null;
    if (!provisional && self?.by === 'SELF') {
      const pw = waiting.W ? (self.selfWriting ?? null) : W;
      const ps = waiting.S ? (self.selfSpeaking ?? null) : S;
      const pskills = [L, R, pw, ps].filter((x): x is number => x !== null);
      // kỹ năng đang chờ mà chưa tự chấm → chưa đủ để tính điểm tạm
      const complete = (!waiting.W || pw !== null) && (!waiting.S || ps !== null);
      const pt = complete && pskills.length ? half(pskills.reduce((a, b) => a + b, 0) / pskills.length) : null;
      provisional = { by: 'SELF', selfWriting: self.selfWriting ?? null, selfSpeaking: self.selfSpeaking ?? null, ...(pt !== null ? { total: pt, writing: pw, speaking: ps, cefr: vstepCefr(pt) } : {}) };
    }
  }
  await tx.examAttempt.update({
    where: { id: attemptId },
    data: {
      scoreListening: L,
      scoreReading: R,
      scoreWriting: W,
      scoreSpeaking: S,
      scoreTotal: total,
      cefrResult: (total === null ? null : vstepCefr(total)) as never,
      status: pending ? 'GRADING' : 'COMPLETED',
      provisionalScores: provisional ?? Prisma.DbNull,
    },
  });
  // bài giao trỏ tới lượt này: chấm xong đủ 4 kỹ năng → sổ điểm có điểm (quy thang bài giao)
  await syncAssignmentScore(tx, attemptId);
}

/**
 * Lượt luyện (không phải VSTEP full) có bài Viết / Nói: chấm đủ → COMPLETED, điểm = số câu trắc nghiệm đúng + điểm tự luận quy về 0–1 câu
 * (cùng thang totalCount của luyện tập), rồi đồng bộ điểm bài giao.
 */
async function completeManualAttempt(tx: Tx, attemptId: string, status: string) {
  if (status !== 'GRADING') return;
  const rows = await tx.attemptAnswer.findMany({ where: { attemptId }, include: { question: { select: { part: true, type: true } } } });
  let total = 0;
  for (const r of rows) {
    if (isObjective(r.question)) {
      if (r.isCorrect) total += 1;
      continue;
    }
    const answered = !!(r.textAnswer?.trim() || r.audioUrl);
    if (answered && r.score === null) return; // còn bài chưa chấm
    if (answered) total += Math.min(1, Math.max(0, Number(r.score) / 10));
  }
  await tx.examAttempt.update({ where: { id: attemptId }, data: { status: 'COMPLETED', scoreTotal: Math.round(total * 10) / 10 } });
  await syncAssignmentScore(tx, attemptId);
}

/** Số bài Viết/Nói AI chấm tạm tối đa / học viên / ngày (VSTEP tự luyện) */
const PROVISIONAL_DAILY = 10;
/**
 * VSTEP đề full tự luyện: AI chấm tạm các bài Viết/Nói đang chờ → học viên có điểm (tạm) ngay, không treo "chờ chấm" mãi
 * khi không có giáo viên. Bản AI chỉ là gợi ý cho giáo viên (isFinal = false); điểm chính thức vẫn do giáo viên chấm.
 * graderId = học viên → không trừ lượt "AI chấm thử" của học viên (đếm graderId null) và không tính vào hạn mức giáo viên.
 */
const provisionalRunning = new Set<string>();
export async function provisionalAiGrade(attemptId: string, userId: string) {
  if (!geminiEnabled() || provisionalRunning.has(attemptId)) return;
  provisionalRunning.add(attemptId);
  try {
    await runProvisional(attemptId, userId);
  } finally {
    provisionalRunning.delete(attemptId);
  }
}
async function runProvisional(attemptId: string, userId: string) {
  const at = await prisma.examAttempt.findUnique({ where: { id: attemptId }, select: { userId: true, mode: true, status: true, test: { select: { examType: true } } } });
  if (!at || at.userId !== userId || at.mode !== 'FULL' || at.status !== 'GRADING' || at.test?.examType !== 'VSTEP') return;
  const waiting = await prisma.attemptAnswer.findMany({
    where: { attemptId, score: null, question: { part: { in: ['VSTEP_W1', 'VSTEP_W2', 'VSTEP_S1', 'VSTEP_S2', 'VSTEP_S3'] } }, OR: [{ textAnswer: { not: null } }, { audioUrl: { not: null } }], gradingAnswers: { none: { graderType: 'AI' } } },
    select: { id: true, textAnswer: true, audioUrl: true },
  });
  const todo = waiting.filter((w) => w.textAnswer?.trim() || w.audioUrl);
  if (!todo.length) return;
  const dayStart = new Date(Date.now() - ((Date.now() + 7 * 3600_000) % 86_400_000));
  const used = await prisma.grading.count({ where: { graderType: 'AI', graderId: userId, gradedAt: { gte: dayStart } } });
  for (const w of todo.slice(0, Math.max(0, PROVISIONAL_DAILY - used))) await aiDraftFor({ answerId: w.id }, userId).catch(() => undefined);
  await prisma.$transaction((tx) => recomputeVstep(tx, attemptId));
}


type OrderItem = { questionId: string; version: number };

const startBody = z.object({
  /** id hoặc slug đề; bỏ trống = luyện theo Part từ ngân hàng câu hỏi */
  testId: z.string().optional(),
  mode: z.enum(['FULL', 'PRACTICE']).default('FULL'),
  /** Id phần theo frontend (PART_1…PART_7, VSTEP_LISTENING…) */
  parts: z.array(z.string()).optional(),
  /** Phút làm bài; null = không giới hạn */
  minutes: z.number().int().min(1).max(300).nullable().optional(),
  /** Số câu khi luyện theo Part không gắn đề */
  questionCount: z.number().int().min(1).max(100).optional(),
  examType: z.enum(['TOEIC', 'VSTEP']).optional(),
  assignmentId: z.string().uuid().optional(),
  lessonId: z.string().uuid().optional(),
  /** true = bỏ lượt đang dở (ABANDONED) và tạo lượt mới */
  restart: z.boolean().optional(),
  /** Làm trên các câu chỉ định (vd. một đề Viết/Nói tự luyện để nộp giáo viên chấm) */
  questionIds: z.array(z.string().uuid()).min(1).max(50).optional(),
  /** Chế độ thi thật (chỉ đề FULL có giờ): máy chủ khoá chặng theo giờ — bật lúc bắt đầu, client không tắt được */
  strict: z.boolean().optional(),
});

const answerItem = z.object({
  questionId: z.string().uuid(),
  // chữ cái phương án; câu tự gõ (FILL_IN_BLANK) gửi cả câu trả lời
  selectedKey: z.string().max(500).nullable().optional(),
  textAnswer: z.string().max(20000).nullable().optional(),
  audioUrl: z.string().max(2000).nullable().optional(),
  isFlagged: z.boolean().optional(),
  timeSpentMs: z.number().int().min(0).max(3_600_000).optional(),
});
/** Tiến trình phòng thi client báo lên — máy chủ gộp kiểu chỉ tăng (mergeExamState) */
const examStateBody = z.object({ shiftSec: z.number().int().min(0).optional(), lockBefore: z.number().int().min(0).optional(), played: z.array(z.string().max(64)).max(500).optional() }).optional();
const saveBody = z.object({ answers: z.array(answerItem).max(250).default([]), timeSpentSec: z.number().int().min(0).optional(), examState: examStateBody });
/** Chỉ nhận số liệu nghiêm túc khi làm bài đúng khuôn (không cho ghi đè userAgent / examState / khoá lạ vào client_info) */
const integrityBody = z.object({ tabSwitches: z.number().int().min(0).max(10_000), fullscreenExits: z.number().int().min(0).max(10_000) });
const submitBody = saveBody.extend({ clientInfo: z.object({ integrity: integrityBody.passthrough().optional() }).optional() });

// ================= Đồng hồ thi do máy chủ quyết định =================
type ClientInfo = { userAgent?: string; integrity?: { strict: boolean; tabSwitches: number; fullscreenExits: number }; examState?: ExamState };
type AttemptRow = { mode: AttemptMode; timeLimitSec: number | null; startedAt: Date; clientInfo: Prisma.JsonValue | null; questionOrder: Prisma.JsonValue };

const infoOf = (at: Pick<AttemptRow, 'clientInfo'>) => (at.clientInfo ?? {}) as ClientInfo;
export const examStateOf = (at: Pick<AttemptRow, 'clientInfo'>): ExamState => ({ ...EMPTY_EXAM_STATE, ...(infoOf(at).examState ?? {}) });
/**
 * Đề full có giờ: thời gian tính theo đồng hồ thật (không dừng khi thoát ra).
 * Chỉ lượt bắt đầu SAU khi có đồng hồ máy chủ (start ghi examState) — lượt cũ dừng-được-giờ giữ cách tính cũ, không bị tự nộp khi mở lại.
 */
const serverTimed = (at: Pick<AttemptRow, 'mode' | 'timeLimitSec' | 'clientInfo'>) => at.mode === 'FULL' && !!at.timeLimitSec && !!infoOf(at).examState;

/**
 * Thứ tự câu phẳng như phòng thi hiển thị (toIMockTest gom câu theo Part theo thứ tự xuất hiện) + chặng thi.
 * Chỉ số câu (lockBefore, chặng) client gửi lên đều theo thứ tự này.
 */
async function examLayout(at: AttemptRow & { test?: { examType: ExamType } | null }) {
  const order = at.questionOrder as unknown as OrderItem[];
  const parts = await prisma.question.findMany({ where: { id: { in: order.map((o) => o.questionId) } }, select: { id: true, part: true, examType: true } });
  const partOf = new Map(parts.map((q) => [q.id, q.part]));
  // gom theo phần của PHÒNG THI (partToFe — VSTEP L1/L2/L3 chung một phần Nghe), y như toIMockTest → chỉ số câu khớp từng câu với client
  const groups: { fe: string; items: { id: string; part: string }[] }[] = [];
  for (const o of order) {
    const part = partOf.get(o.questionId);
    if (!part) continue;
    const fe = partToFe(part);
    const g = groups.find((x) => x.fe === fe);
    if (g) g.items.push({ id: o.questionId, part });
    else groups.push({ fe, items: [{ id: o.questionId, part }] });
  }
  const flat = groups.flatMap((g) => g.items.map((x) => ({ id: x.id, key: stageKeyOfPart(x.part) })));
  const exam = (at.test?.examType ?? parts[0]?.examType ?? 'TOEIC') === 'VSTEP' ? 'VSTEP' : 'TOEIC';
  const limitSec = at.timeLimitSec ?? 0;
  return {
    indexOf: new Map(flat.map((f, i) => [f.id, i])),
    questions: flat.length,
    limitSec,
    stages: serverTimed(at) ? planStages(exam, limitSec, flat.map((f) => f.key)) : [],
  };
}

/**
 * Lọc đáp án được phép ghi theo đồng hồ máy chủ. Đề không tính giờ theo máy chủ (luyện tập) → giữ nguyên.
 * Trả `timeUp` khi đã quá hạn nộp (kể cả gia hạn) — tự lưu bị từ chối, nộp bài chỉ giữ đáp án đã lưu trước đó.
 */
async function guardAnswers<T extends { questionId: string }>(at: AttemptRow & { test?: { examType: ExamType } | null }, answers: T[], incoming?: Partial<ExamState>) {
  if (!serverTimed(at)) return { allowed: answers, dropped: 0, timeUp: false, state: examStateOf(at), clockSec: null as number | null, limits: null };
  const lay = await examLayout(at);
  const limits = { maxShiftSec: lay.limitSec, questions: lay.questions };
  // Lọc theo trạng thái ĐÃ LƯU (trước khi gộp phần client gửi kèm): đáp án chọn ngay trước khi chuyển câu / sang chặng
  // đi CÙNG request với lockBefore / shiftSec mới — lọc theo trạng thái mới sẽ bỏ nhầm chính các đáp án hợp lệ đó.
  const saved = examStateOf(at);
  const clockSec = examClockSec(at.startedAt.getTime(), Date.now(), saved.shiftSec);
  const allowed = answers.filter((a) => {
    const index = lay.indexOf.get(a.questionId);
    return index !== undefined && canWriteAnswer({ index, clockSec, limitSec: lay.limitSec, state: saved, stages: lay.stages });
  });
  const state = mergeExamState(saved, incoming, limits);
  return { allowed, dropped: answers.length - allowed.length, timeUp: !canWriteAnswer({ index: 0, clockSec, limitSec: lay.limitSec, state: { ...saved, strict: false }, stages: [] }), state, clockSec, limits };
}

const questionInclude = { passage: true } as const;

/** Lấy câu hỏi theo thứ tự snapshot */
export async function loadOrdered(order: OrderItem[]) {
  const ids = order.map((o) => o.questionId);
  const qs = await prisma.question.findMany({ where: { id: { in: ids } }, include: questionInclude });
  return { ids, qs };
}

/** Trạng thái lượt làm + đề (ẩn đáp án) — dùng cho cả start và resume */
export async function attemptPayload(attemptId: string, userId: string) {
  const at = await prisma.examAttempt.findUnique({ where: { id: attemptId }, include: { test: true, attemptAnswerAttempts: true } });
  if (!at || at.userId !== userId) throw notFound('Lượt làm bài');
  const order = at.questionOrder as unknown as OrderItem[];
  const loaded = await loadOrdered(order);
  const ids = loaded.ids;
  let qs = loaded.qs;
  const done = at.status !== 'IN_PROGRESS';
  // đề / đáp án theo phiên bản lượt đã chốt — cả lúc ĐANG làm (bản hiển thị = bản dùng để chấm khi nộp)
  qs = await asOfVersions(order, qs);
  if (done) {
    // xem lại bài: đáp án = đáp án lúc chấm (hiệu đính sau đó không đổi kết quả cũ)
    const snap = new Map(at.attemptAnswerAttempts.map((a) => [a.questionId, a]));
    qs = qs.map((q) => {
      const a = snap.get(q.id);
      if (a?.correctSnapshot != null) return { ...q, correctAnswer: a.correctSnapshot };
      const sel = a?.isCorrect === true ? selectedKeyOf(a.selected) : undefined;
      return sel ? { ...q, correctAnswer: { keys: [sel] } } : q;
    });
  }
  const examType = at.test?.examType ?? qs[0]?.examType ?? 'TOEIC';
  const partNames = [...new Set(at.selectedParts.map(partToFe))].map((p) => PART_NAME[p]?.split(' · ')[0] ?? p).join(', ');
  const title = at.test ? (at.mode === 'FULL' ? at.test.title : `${at.test.title} · Luyện ${partNames}`) : `Luyện ${partNames}`;
  const test = toIMockTest(
    { id: at.test?.id ?? at.id, slug: at.test?.slug ?? at.id, title, examType, durationMinutes: at.timeLimitSec ? Math.round(at.timeLimitSec / 60) : 0, targetLevel: at.test?.level },
    ids,
    qs,
    // Phiên luyện Part (PracticeEngine) chấm ngay từng câu nên trả kèm đáp án; thi thử chỉ lộ đáp án sau khi nộp
    done || at.mode === 'PART_SESSION'
  );
  // Phiên luyện Part tạo TRƯỚC khi vào thi: câu trùng bài thi mình đang làm dở → không trả đáp án (chặn lúc tạo chưa đủ)
  if (!done && at.mode === 'PART_SESSION') {
    const locked = await lockedQuestionIds(ids, true, userId);
    if (locked.size) {
      const qById = new Map(qs.map((q) => [q.id, q]));
      for (const sec of test.sections) sec.questions = sec.questions.map((x) => (locked.has(x.id) && qById.get(x.id) ? toIQuestion(qById.get(x.id)!, false) : x));
    }
  }
  return {
    attempt: {
      id: at.id,
      testId: at.testId,
      mode: at.mode,
      status: at.status,
      startedAt: at.startedAt.toISOString(),
      timeLimitSec: at.timeLimitSec,
      timeSpentSec: at.timeSpentSec,
      // Đồng hồ máy chủ: client tính thời gian còn lại = deadlineAt − serverNow (bù lệch giờ máy), không tự dừng khi thoát ra
      serverNow: new Date().toISOString(),
      deadlineAt: serverTimed(at) ? new Date(at.startedAt.getTime() + (at.timeLimitSec! - examStateOf(at).shiftSec) * 1000).toISOString() : null,
      examState: serverTimed(at) ? examStateOf(at) : null,
      // chế độ thi thật: số lần rời màn hình thi / thoát toàn màn hình (frontend gửi khi nộp, lưu trong client_info)
      integrity: ((at.clientInfo as { integrity?: unknown } | null)?.integrity ?? null) as { strict: boolean; tabSwitches: number; fullscreenExits: number } | null,
      // phiên luyện Part: vì sao chọn các câu này (câu mới gần độ khó mục tiêu / câu sai đến hạn ôn / làm lại)
      selection: at.mode === 'PART_SESSION' ? ((at.catState as { picker?: PracticeSelection } | null)?.picker ?? null) : null,
      setup: { mode: at.mode === 'FULL' ? 'FULL' : 'PRACTICE', parts: [...new Set(at.selectedParts.map(partToFe))], minutes: at.timeLimitSec ? Math.round(at.timeLimitSec / 60) : null },
      answers: at.attemptAnswerAttempts.map((a) => ({
        questionId: a.questionId,
        selectedKey: selectedKeyOf(a.selected),
        textAnswer: a.textAnswer ?? undefined,
        audioUrl: a.audioUrl ?? undefined,
        isFlagged: a.isFlagged,
        answeredAt: a.answeredAt?.toISOString(),
      })),
    },
    test,
  };
}

attemptsRouter.post(
  '/attempts',
  handler(async (req) => {
    const user = me(req);
    let body = parse(startBody, req.body);
    const test = body.testId ? await findTest(body.testId) : null;
    if (test && test.status !== 'PUBLISHED') throw forbidden('Đề thi chưa được phát hành');
    // Luồng #3: kiểm tra quyền đề VIP theo gói
    if (test && !test.isFree && !(await vipExams(user.id)).includes(test.examType)) throw forbidden(`Đề này dành cho gói VIP ${test.examType}`);

    // Bài giao: đúng đề được giao, còn trong lớp, đã mở / chưa đóng / chưa quá hạn, chưa nộp; cấu hình theo bài giao (không theo URL)
    if (body.assignmentId) {
      const sub = await prisma.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId: body.assignmentId, studentId: user.id } }, include: { assignment: true } });
      if (!sub) throw forbidden('Bạn không được giao bài này');
      const asg = sub.assignment;
      if (!test || !['MOCK_TEST', 'PRACTICE'].includes(asg.type) || asg.targetId !== test.id) throw badRequest('Bài giao không khớp đề', 'ASSIGNMENT_MISMATCH');
      await assertActiveMember(prisma, asg.classId, user.id);
      // đang làm dở lượt của bài giao này (vd bắt đầu trước hạn, tải lại trang sau hạn) → cho làm tiếp, nộp do luật nộp quyết định
      const resumable = await prisma.examAttempt.findFirst({ where: { userId: user.id, assignmentId: asg.id, testId: test.id, status: 'IN_PROGRESS' }, select: { id: true } });
      if (!resumable) assertWorkable(asg, new Date(), sub);
      if (sub.attemptId && ['SUBMITTED', 'LATE', 'GRADED'].includes(sub.status)) throw conflict('Bạn đã nộp bài này — muốn luyện lại hãy làm ở chế độ tự luyện', 'ALREADY_SUBMITTED');
      const s = ((asg.targetConfig ?? {}) as { setup?: { parts?: string[]; minutes?: number | null } }).setup ?? {};
      body = { ...body, lessonId: undefined, mode: asg.type === 'MOCK_TEST' ? 'FULL' : 'PRACTICE', parts: s.parts ?? body.parts, minutes: s.minutes !== undefined ? s.minutes : body.minutes };
    }

    // Bài kiểm tra trong bài học: học viên phải thuộc lớp của khoá
    if (body.lessonId) {
      const l = await prisma.lesson.findFirst({ where: { id: body.lessonId, deletedAt: null }, select: { section: { select: { courseId: true } } } });
      if (!l) throw notFound('Bài học');
      await assertCourseAccess(user, l.section.courseId);
    }

    // Lượt đang dở cùng đề → trả lại để làm tiếp (partial unique trong DB)
    if (test) {
      const open = await prisma.examAttempt.findFirst({ where: { userId: user.id, testId: test.id, status: 'IN_PROGRESS' } });
      if (open) {
        // Chỉ làm tiếp khi cùng cấu hình (chế độ, các Part, bài giao); khác thì huỷ lượt cũ và mở lượt mới
        const wantMode: AttemptMode = body.lessonId ? 'LESSON_QUIZ' : body.mode === 'FULL' ? 'FULL' : 'PRACTICE';
        const wantParts = wantMode === 'PRACTICE' && body.parts?.length ? [...new Set(body.parts.flatMap(feToParts))].sort().join(',') : null;
        const sameSetup =
          open.mode === wantMode && (wantParts === null || [...open.selectedParts].sort().join(',') === wantParts) && (open.assignmentId ?? null) === (body.assignmentId ?? null);
        // resumed: trình duyệt hỏi học viên "Tiếp tục" hay "Làm lại từ đầu" (restart = true)
        if (!body.restart && sameSetup) return { ...(await attemptPayload(open.id, user.id)), resumed: true };
        await prisma.examAttempt.update({ where: { id: open.id }, data: { status: 'ABANDONED' } });
      }
    }

    // Giới hạn đề thi thử theo gói: đếm số ĐỀ khác nhau đã làm full (tự luyện) trong 7 ngày — làm lại cùng đề không tốn thêm lượt; bài giao không tính
    if (test && body.mode === 'FULL' && !body.assignmentId && !body.lessonId) {
      const ent = await entitlementOf(user.id, 'MOCK_TEST', test.examType);
      if (ent.limit !== null) {
        const since = new Date(Date.now() - 7 * 86400_000);
        const used = await prisma.examAttempt.findMany({
          where: { userId: user.id, mode: 'FULL', purpose: 'SELF', startedAt: { gte: since }, testId: { not: null } },
          distinct: ['testId'],
          select: { testId: true },
        });
        if (!used.some((u) => u.testId === test.id)) assertWithin(ent, used.length, 'đề thi thử');
      }
    }

    let questionIds: string[];
    let parts: ExamPart[];
    let selection: PracticeSelection | null = null;
    if (test) {
      const rows = await prisma.mockTestQuestion.findMany({ where: { testId: test.id }, orderBy: { questionNo: 'asc' }, select: { questionId: true, part: true } });
      if (!rows.length) throw badRequest('Đề chưa có câu hỏi');
      const wanted = body.mode === 'PRACTICE' && body.parts?.length ? new Set(body.parts.flatMap(feToParts)) : null;
      const chosen = wanted ? rows.filter((r) => wanted.has(r.part)) : rows;
      if (!chosen.length) throw badRequest('Đề không có phần đã chọn');
      questionIds = chosen.map((r) => r.questionId);
      parts = [...new Set(chosen.map((r) => r.part))];
    } else if (body.questionIds?.length) {
      const qs = await prisma.question.findMany({ where: { id: { in: body.questionIds }, status: 'PUBLISHED', deletedAt: null }, select: { id: true, part: true } });
      if (qs.length !== new Set(body.questionIds).size) throw badRequest('Có câu hỏi không tồn tại hoặc chưa xuất bản');
      // Phiên luyện (PART_SESSION) trả kèm đáp án → không cho tạo từ câu của đề mình đang thi dở / câu chỉ thuộc đề VIP khi chưa có gói
      const locked = await lockedQuestionIds(body.questionIds, await vipExams(user.id), user.id);
      if (locked.size) throw forbidden('Có câu hỏi đang nằm trong bài thi bạn chưa nộp hoặc thuộc đề VIP');
      questionIds = body.questionIds.filter((id, i, a) => a.indexOf(id) === i);
      parts = [...new Set(qs.map((q) => q.part))];
    } else {
      if (!body.parts?.length) throw badRequest('Chọn ít nhất một phần để luyện');
      parts = body.parts.flatMap(feToParts);
      const perPart = body.questionCount ?? 10;
      // chọn theo năng lực + câu chưa làm + câu sai đến hạn ôn (practice-picker.ts), thay cho chọn ngẫu nhiên
      selection = await selectPracticeQuestions({ userId: user.id, vip: await vipExams(user.id), parts, perPart, examType: body.examType });
      questionIds = selection.ids;
      if (!questionIds.length) throw badRequest('Chưa có câu hỏi cho phần này');
    }

    const versions = await prisma.question.findMany({ where: { id: { in: questionIds } }, select: { id: true, version: true } });
    const vmap = new Map(versions.map((v) => [v.id, v.version]));
    const order: OrderItem[] = questionIds.map((id) => ({ questionId: id, version: vmap.get(id) ?? 1 }));
    const mode: AttemptMode = body.lessonId ? 'LESSON_QUIZ' : test ? (body.mode === 'FULL' ? 'FULL' : 'PRACTICE') : 'PART_SESSION';
    const timeLimitSec = body.minutes === null ? null : body.minutes ? body.minutes * 60 : test && mode === 'FULL' ? test.durationMin * 60 : null;

    try {
      const at = await prisma.examAttempt.create({
        data: {
          userId: user.id,
          testId: test?.id,
          testVersion: test?.version,
          lessonId: body.lessonId,
          assignmentId: body.assignmentId,
          mode,
          purpose: body.assignmentId ? 'ASSIGNMENT' : body.lessonId ? 'CHECKPOINT' : 'SELF',
          selectedParts: parts,
          timeLimitSec,
          questionOrder: order as unknown as Prisma.InputJsonValue,
          totalCount: order.length,
          ...(selection ? { catState: { picker: selection } as unknown as Prisma.InputJsonValue } : {}),
          clientInfo: {
            userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300),
            ...(mode === 'FULL' && timeLimitSec ? { examState: { ...EMPTY_EXAM_STATE, strict: !!body.strict } } : {}),
          } as Prisma.InputJsonValue,
        },
      });
      return attemptPayload(at.id, user.id);
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw conflict('Bạn đang có một lượt làm dở của đề này');
      throw e;
    }
  })
);

/** Ghi đáp án (UPSERT attempt_answers). selectedKey = null → xoá lựa chọn. */
async function saveAnswers(tx: Tx, attemptId: string, order: OrderItem[], answers: z.infer<typeof answerItem>[]) {
  if (!answers.length) return;
  const pos = new Map(order.map((o, i) => [o.questionId, { i, v: o.version }]));
  // trùng câu trong một lần gửi → gộp theo thứ tự (trường gửi sau đè trường gửi trước, trường không gửi giữ) — như ghi lần lượt
  const merged = new Map<string, z.infer<typeof answerItem>>();
  for (const a of answers) merged.set(a.questionId, { ...merged.get(a.questionId), ...(Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)) as typeof a) });
  const list = [...merged.values()];
  for (const a of list) if (!pos.has(a.questionId)) throw badRequest('Câu hỏi không thuộc lượt làm bài này');
  // trường KHÔNG gửi (undefined) giữ nguyên; null = xoá — như upsert từng câu trước đây, nhưng 2 câu SQL thay vì 1 / câu
  const col = {
    qid: list.map((a) => a.questionId),
    ver: list.map((a) => pos.get(a.questionId)!.v),
    idx: list.map((a) => pos.get(a.questionId)!.i),
    selSet: list.map((a) => !!a.selectedKey || a.selectedKey === null),
    sel: list.map((a) => a.selectedKey || null),
    txtSet: list.map((a) => a.textAnswer !== undefined),
    txt: list.map((a) => a.textAnswer ?? null),
    audSet: list.map((a) => a.audioUrl !== undefined),
    aud: list.map((a) => a.audioUrl ?? null),
    flag: list.map((a) => a.isFlagged ?? null),
    tms: list.map((a) => a.timeSpentMs ?? null),
    has: list.map((a) => !!(a.selectedKey || a.textAnswer || a.audioUrl)),
  };
  await tx.$executeRaw`
    INSERT INTO attempt_answers (attempt_id, question_id, question_version, order_index)
    SELECT ${attemptId}::uuid, v.qid, v.ver, v.idx FROM unnest(${col.qid}::uuid[], ${col.ver}::int[], ${col.idx}::int[]) AS v(qid, ver, idx)
    ON CONFLICT (attempt_id, question_id) DO NOTHING`;
  await tx.$executeRaw`
    UPDATE attempt_answers a SET
      selected = CASE WHEN v.sel_set THEN CASE WHEN v.sel IS NULL THEN NULL ELSE jsonb_build_object('keys', jsonb_build_array(v.sel)) END ELSE a.selected END,
      text_answer = CASE WHEN v.txt_set THEN v.txt ELSE a.text_answer END,
      audio_url = CASE WHEN v.aud_set THEN v.aud ELSE a.audio_url END,
      is_flagged = coalesce(v.flag, a.is_flagged),
      time_spent_ms = coalesce(v.tms, a.time_spent_ms),
      answered_at = CASE WHEN v.has THEN now() ELSE a.answered_at END
    FROM unnest(${col.qid}::uuid[], ${col.selSet}::boolean[], ${col.sel}::text[], ${col.txtSet}::boolean[], ${col.txt}::text[], ${col.audSet}::boolean[], ${col.aud}::text[],
                ${col.flag}::boolean[], ${col.tms}::int[], ${col.has}::boolean[])
      AS v(qid, sel_set, sel, txt_set, txt, aud_set, aud, flag, tms, has)
    WHERE a.attempt_id = ${attemptId}::uuid AND a.question_id = v.qid`;
}

async function ownOpenAttempt(id: string, userId: string) {
  const at = await prisma.examAttempt.findUnique({ where: { id } });
  if (!at || at.userId !== userId) throw notFound('Lượt làm bài');
  if (at.status !== 'IN_PROGRESS') throw conflict('Lượt làm bài đã nộp', 'ALREADY_SUBMITTED');
  // bài đầu vào thích ứng chấm theo chặng ở /placement (không tự lưu / nộp kiểu thường)
  if (at.purpose === 'PLACEMENT') throw badRequest('Bài đầu vào nộp theo chặng', 'PLACEMENT_ONLY');
  return at;
}

attemptsRouter.get(
  '/attempts/:id',
  handler(async (req) => {
    const user = me(req);
    const base = await attemptPayload(pid(req), user.id);
    if (base.attempt.status === 'IN_PROGRESS') return base;
    return { ...base, result: await resultOf(pid(req)) };
  })
);

// Luồng #4: auto-save 15 giây
attemptsRouter.put(
  '/attempts/:id/answers',
  handler(async (req) => {
    const user = me(req);
    const body = parse(saveBody, req.body);
    const at = await ownOpenAttempt(pid(req), user.id);
    // loại đề lấy theo đề thi (như lúc nộp) — không đoán theo câu đầu tiên
    const test = at.testId ? await prisma.mockTest.findUnique({ where: { id: at.testId }, select: { examType: true } }) : null;
    const g = await guardAnswers({ ...at, test }, body.answers, body.examState);
    if (g.timeUp) throw conflict('Đã hết giờ làm bài — bài sẽ được nộp với các câu đã lưu', 'TIME_UP');
    let state = g.state;
    await prisma.$transaction(async (tx) => {
      // Khoá theo trạng thái ngay trong transaction: tab khác vừa nộp → không ghi đè bài đã nộp
      const ok = await tx.examAttempt.updateMany({
        where: { id: at.id, status: 'IN_PROGRESS' },
        data: {
          lastSavedAt: new Date(),
          timeSpentSec: g.clockSec !== null ? Math.min(at.timeLimitSec ?? g.clockSec, Math.floor((Date.now() - at.startedAt.getTime()) / 1000)) : (body.timeSpentSec ?? undefined),
        },
      });
      if (!ok.count) throw conflict('Lượt làm bài đã nộp', 'ALREADY_SUBMITTED');
      // Dòng đã bị khoá bởi updateMany ở trên → đọc lại client_info MỚI NHẤT rồi gộp (2 lần lưu chồng nhau không làm lùi lockBefore / played)
      if (g.limits && body.examState) {
        const fresh = await tx.examAttempt.findUniqueOrThrow({ where: { id: at.id }, select: { clientInfo: true } });
        state = mergeExamState(examStateOf(fresh), body.examState, g.limits);
        await tx.examAttempt.update({ where: { id: at.id }, data: { clientInfo: { ...infoOf(fresh), examState: state } as unknown as Prisma.InputJsonValue } });
      }
      await saveAnswers(tx, at.id, at.questionOrder as unknown as OrderItem[], g.allowed);
    });
    return { savedAt: new Date().toISOString(), count: g.allowed.length, dropped: g.dropped, examState: serverTimed(at) ? state : null };
  })
);

/** Quy tắc phân loại nguyên nhân lỗi (cause_source = RULE) */
function causeOf(q: Question, timeMs: number, rushed = false): MistakeCause {
  // hết giờ và câu nằm ở phần cuối đề (câu Đọc — Nghe đi theo audio nên không bị dồn giờ)
  if (rushed && !isListeningPart(q.part)) return 'TIME_PRESSURE';
  if (timeMs > 0 && timeMs < 3000) return 'CARELESS';
  if (q.skill === 'GRAMMAR') return 'GRAMMAR';
  if (q.skill === 'VOCABULARY') return 'VOCABULARY';
  if (isListeningPart(q.part)) return 'LISTENING';
  if (q.part === 'TOEIC_P5') return 'GRAMMAR';
  return 'READING';
}

const SOURCE_OF: Record<AttemptMode, string> = { FULL: 'MOCK_TEST', PRACTICE: 'PRACTICE', ADAPTIVE: 'PRACTICE', DRILL: 'DRILL', PART_SESSION: 'PRACTICE', LESSON_QUIZ: 'LESSON_QUIZ', DICTATION: 'PRACTICE' };

type OpenAttempt = Awaited<ReturnType<typeof ownOpenAttempt>>;
type SubmitBody = z.infer<typeof submitBody>;

/**
 * Lõi nộp bài (chấm, quy đổi điểm, Sổ tay lỗi sai, ghi phút học, bài giao, lộ trình) — dùng cho nút "Nộp bài" và cho job
 * tự chốt phiên luyện bỏ dở (auto: `studiedAt` = lúc làm câu cuối → phút học ghi đúng ngày đã học, không gọi AI chấm tạm).
 */
export async function finalizeAttempt(at: OpenAttempt, userId: string, body: SubmitBody, opts: { auto?: boolean; studiedAt?: Date } = {}) {
  const user = { id: userId };
  const order = at.questionOrder as unknown as OrderItem[];
  // câu bị sửa trong lúc đang làm → chấm theo phiên bản lúc bắt đầu
  const qs = await asOfVersions(order, (await loadOrdered(order)).qs);
  const qmap = new Map(qs.map((q) => [q.id, q]));
  const test = at.testId ? await prisma.mockTest.findUnique({ where: { id: at.testId } }) : null;
  // Quá giờ → bỏ đáp án gửi kèm (chỉ chấm các câu đã tự lưu trong giờ); strict → bỏ câu của chặng đã khoá
  const g = await guardAnswers({ ...at, test }, body.answers, body.examState);
  const xpPerQuestion = await settingNum('effort_points_per_question', 2, 0, 50);
  // Dùng gần hết giờ (còn < 1 phút, hoặc đã quá giờ) → câu sai ở phần cuối đề tính là "thiếu thời gian"
  const usedSec = g.clockSec ?? (Date.now() - at.startedAt.getTime()) / 1000;
  const ranOut = !opts.auto && !!at.timeLimitSec && at.mode === 'FULL' && usedSec >= at.timeLimitSec - 60;

  const xpGained = await prisma.$transaction(
    async (tx) => {
      // Nhận bài đúng 1 lần: 2 yêu cầu nộp cùng lúc (bấm đúp / 2 tab) → yêu cầu sau chờ khoá dòng rồi thấy count = 0
      const claim = await tx.examAttempt.updateMany({ where: { id: at.id, status: 'IN_PROGRESS' }, data: { status: 'SUBMITTED' } });
      if (!claim.count) throw conflict('Lượt làm bài đã nộp', 'ALREADY_SUBMITTED');
      await saveAnswers(tx, at.id, order, g.allowed);
      const existing = await tx.attemptAnswer.findMany({ where: { attemptId: at.id } });
      const amap = new Map(existing.map((a) => [a.questionId, a]));

      // Câu chưa trả lời: tạo dòng rỗng để thống kê đúng tổng số câu
      const missing = order.filter((o) => !amap.has(o.questionId));
      if (missing.length)
        await tx.attemptAnswer.createMany({
          data: missing.map((o) => ({ attemptId: at.id, questionId: o.questionId, questionVersion: o.version, orderIndex: order.indexOf(o) })),
        });

      // Chấm trắc nghiệm
      const partAgg = new Map<ExamPart, { correct: number; total: number; timeMs: number }>();
      let correct = 0;
      let objectiveTotal = 0;
      let pendingManual = false;
      const wrong: { q: Question; selected: string; timeMs: number; idx: number }[] = [];
      const graded: { id: string; ok: boolean; snap: string }[] = [];
      const tagResults: TagResult[] = [];
      for (const o of order) {
        const q = qmap.get(o.questionId);
        if (!q) continue;
        const a = amap.get(o.questionId);
        const agg = partAgg.get(q.part) ?? { correct: 0, total: 0, timeMs: 0 };
        agg.timeMs += a?.timeSpentMs ?? 0;
        if (!isObjective(q)) {
          if (a?.textAnswer || a?.audioUrl) pendingManual = true;
          partAgg.set(q.part, agg);
          continue;
        }
        objectiveTotal += 1;
        agg.total += 1;
        const sel = selectedKeyOf(a?.selected);
        // câu tự gõ (điền / viết lại / sắp xếp): khớp một trong các đáp án chấp nhận, bỏ qua hoa thường & dấu câu cuối
        const ok = !!sel && (q.type === 'FILL_IN_BLANK' ? typedAnswerMatches(sel, correctKeyOf(q)) : sel.toUpperCase() === correctKeyOf(q).toUpperCase());
        if (ok) {
          correct += 1;
          agg.correct += 1;
        } else if (sel) wrong.push({ q, selected: sel, timeMs: a?.timeSpentMs ?? 0, idx: order.indexOf(o) });
        partAgg.set(q.part, agg);
        graded.push({ id: q.id, ok, snap: JSON.stringify(q.correctAnswer ?? null) });
        // câu bỏ trống không phản ánh độ thành thạo chủ điểm
        if (sel && q.tagIds.length) tagResults.push({ tagIds: q.tagIds, examType: q.examType, skill: q.skill, ok });
      }
      // một câu UPDATE cho mọi câu trắc nghiệm (trước: 1 truy vấn / câu — đề TOEIC full 200 câu)
      if (graded.length)
        await tx.$executeRaw`
          UPDATE attempt_answers a SET is_correct = v.ok, score = CASE WHEN v.ok THEN 1 ELSE 0 END, correct_snapshot = v.snap::jsonb
          FROM unnest(${graded.map((g) => g.id)}::uuid[], ${graded.map((g) => g.ok)}::boolean[], ${graded.map((g) => g.snap)}::text[]) AS v(qid, ok, snap)
          WHERE a.attempt_id = ${at.id}::uuid AND a.question_id = v.qid`;
      await recordTagResults(at.userId, tagResults, tx, opts.studiedAt ?? new Date());

      // Quy đổi điểm
      const examType: ExamType = test?.examType ?? qs[0]?.examType ?? 'TOEIC';
      const lAgg = [...partAgg].filter(([p]) => isListeningPart(p)).reduce((s, [, v]) => ({ c: s.c + v.correct, t: s.t + v.total }), { c: 0, t: 0 });
      const rAgg = [...partAgg].filter(([p]) => !isListeningPart(p)).reduce((s, [, v]) => ({ c: s.c + v.correct, t: s.t + v.total }), { c: 0, t: 0 });
      let scoreListening: number | null = null;
      let scoreReading: number | null = null;
      let scoreTotal: number;
      let cefr: string | null = null;
      if (examType === 'TOEIC' && at.mode === 'FULL') {
        if (lAgg.t) scoreListening = await toeicScaled('LISTENING', lAgg.c, lAgg.t);
        if (rAgg.t) scoreReading = await toeicScaled('READING', rAgg.c, rAgg.t);
        scoreTotal = (scoreListening ?? 0) + (scoreReading ?? 0);
      } else if (examType === 'VSTEP' && at.mode === 'FULL') {
        // Tạm thời; recomputeVstep() bên dưới tính lại đủ 4 kỹ năng sau khi lưu
        scoreTotal = 0;
      } else {
        scoreTotal = correct; // luyện tập: điểm = số câu đúng, max = tổng câu
      }

      const partResults = await Promise.all(
        [...partAgg].map(async ([p, v]) => ({
          part: partToFe(p),
          correct: v.correct,
          total: v.total,
          timeSec: Math.round(v.timeMs / 1000),
          scaled: v.total ? Math.round((v.correct / v.total) * 100) : null,
        }))
      );

      // tự chốt: mốc nộp = lúc làm câu cuối (không phải lúc job chạy) → thời gian & ngày học đúng thực tế
      const now = opts.studiedAt ?? new Date();
      const wallSec = Math.max(0, Math.round((now.getTime() - at.startedAt.getTime()) / 1000));
      // Đề full có giờ: thời gian theo máy chủ; luyện tập (được tạm dừng): theo client nhưng không vượt thời gian thực
      const timeSpentSec = serverTimed(at) ? Math.min(at.timeLimitSec!, wallSec) : Math.min(body.timeSpentSec ?? wallSec, wallSec);
      await tx.examAttempt.update({
        where: { id: at.id },
        data: {
          status: pendingManual ? 'GRADING' : 'COMPLETED',
          submittedAt: now,
          timeSpentSec,
          correctCount: correct,
          totalCount: order.length,
          scoreTotal,
          scoreListening,
          scoreReading,
          cefrResult: cefr as never,
          partResults: partResults as unknown as Prisma.InputJsonValue,
          clientInfo: {
            ...infoOf(at),
            ...(opts.auto ? { autoFinalized: true } : {}),
            ...(serverTimed(at) ? { examState: g.state } : {}),
            // strict lấy theo máy chủ (bật lúc bắt đầu), không theo client
            ...(body.clientInfo?.integrity ? { integrity: { strict: g.state.strict, tabSwitches: body.clientInfo.integrity.tabSwitches, fullscreenExits: body.clientInfo.integrity.fullscreenExits } } : {}),
          } as Prisma.InputJsonValue,
        },
      });

      if (examType === 'VSTEP' && at.mode === 'FULL') await recomputeVstep(tx, at.id);

      // Sổ tay lỗi sai + thẻ SRS: câu sai ghi lỗi; câu đúng của lỗi đang mở tính lần làm lại đúng (đủ 2 lần cách ngày → tự gỡ)
      await applyMistakeOutcomes(
        tx,
        user.id,
        at.id,
        at.assignmentId ? 'ASSIGNMENT' : SOURCE_OF[at.mode],
        wrong.map((w) => ({ questionId: w.q.id, selected: w.selected, cause: causeOf(w.q, w.timeMs, ranOut && w.idx >= order.length * 0.85), tagId: w.q.tagIds[0] ?? null })),
        graded.filter((g) => g.ok).map((g) => g.id),
        now
      );

      // XP: 10 điểm hoàn thành + N điểm mỗi câu đúng (Cấu hình hệ thống "Điểm nỗ lực / câu hỏi", mặc định 2)
      const xp = 10 + correct * xpPerQuestion;
      const answered = existing.filter((a) => a.selected || a.textAnswer || a.audioUrl).length;
      const { xpGranted } = await recordActivity(tx, user.id, { minutes: Math.max(1, Math.round(timeSpentSec / 60)), questions: answered, xp, source: at.mode === 'FULL' ? 'EXAM' : 'PRACTICE' }, opts.studiedAt);

      if (test) await tx.mockTest.update({ where: { id: test.id }, data: { attemptsCount: { increment: 1 } } });

      // Bài được giao: chỉ LẦN NỘP ĐẦU được tính (attemptId null — chống ghi đè điểm, chống 2 tab); điểm quy thang bài giao
      let assignmentAccepted: boolean | undefined;
      if (at.assignmentId) {
        const asg = await tx.assignment.findUnique({ where: { id: at.assignmentId } });
        const member = asg && (await tx.classMember.findUnique({ where: { classId_studentId: { classId: asg.classId, studentId: user.id } }, select: { status: true } }));
        const mySub = asg && (await tx.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId: asg.id, studentId: user.id } }, select: { extendedDueAt: true } }));
        const due = asg ? dueOf(asg, mySub) : null;
        const late = !!due && due < now;
        // bắt đầu trước hạn, nộp sau hạn (đề có giờ) vẫn nhận + đánh dấu trễ; bắt đầu sau hạn mà không cho trễ thì không nhận
        // quá hạn mà không cho trễ: chỉ nhận lượt CÓ GIỜ bắt đầu trước hạn và nộp trong giờ làm (+2 phút) — lượt không giờ bỏ treo tới sau hạn không được nhận
        const inTime = !!at.timeLimitSec && !!due && at.startedAt < due && now.getTime() <= at.startedAt.getTime() + (at.timeLimitSec + 120) * 1000;
        const accepted = !!asg && !asg.deletedAt && asg.status === 'OPEN' && member?.status === 'ACTIVE' && (!late || asg.allowLate || inTime);
        assignmentAccepted = false;
        if (accepted) {
          const linked = await tx.assignmentSubmission.updateMany({
            where: { assignmentId: asg.id, studentId: user.id, attemptId: null },
            data: { attemptId: at.id, submittedAt: now, isLate: late, status: late ? 'LATE' : 'SUBMITTED' },
          });
          assignmentAccepted = linked.count > 0;
          if (linked.count) await syncAssignmentScore(tx, at.id);
        }
      }

      // Nhiệm vụ lộ trình trỏ tới đề này
      if (test) {
        const hit = await tx.learningPathItem.findMany({ where: { refId: test.id, status: { not: 'COMPLETED' }, path: { userId: user.id, isActive: true } }, select: { id: true, pathId: true } });
        if (hit.length) {
          await tx.learningPathItem.updateMany({ where: { id: { in: hit.map((h) => h.id) } }, data: { status: 'COMPLETED', completedAt: now } });
          // mở mục kế tiếp + cập nhật % lộ trình
          for (const pathId of new Set(hit.map((h) => h.pathId))) await refreshPathMeta(tx, pathId);
        }
      }
      return { xp: xpGranted, assignmentAccepted };
    },
    { timeout: 30_000 }
  );

  // huy hiệu tính nền — không giữ phản hồi nộp bài
  void evaluateAchievements(user.id).catch(() => undefined);
  if (test) void pushTestAttempts(test.id, test.slug);
  // VSTEP full còn Viết/Nói chờ chấm → AI chấm tạm (nền) để học viên có điểm tạm
  if (!opts.auto) void provisionalAiGrade(at.id, user.id).catch(() => undefined);
  return xpGained;
}

// Luồng #5 + #6: nộp bài
/**
 * VSTEP đề full đang chờ chấm Viết/Nói mà chưa có điểm tạm AI: học viên TỰ CHẤM theo tiêu chí (thang 10, bước 0,5)
 * → điểm tổng + bậc TẠM (ghi rõ "tự chấm"). Không ghi điểm kỹ năng chính thức; giáo viên chấm xong thì thay thế.
 */
attemptsRouter.post(
  '/attempts/:id/self-score',
  handler(async (req) => {
    const userId = me(req).id;
    const step = z.number().min(0).max(10).refine((v) => Number.isInteger(v * 2), 'Điểm theo bước 0,5');
    const body = parse(z.object({ writing: step.nullable().optional(), speaking: step.nullable().optional() }), req.body);
    const at = await prisma.examAttempt.findUnique({ where: { id: pid(req) }, include: { test: { select: { examType: true } } } });
    if (!at || at.userId !== userId) throw notFound('Lượt làm bài');
    if (at.mode !== 'FULL' || at.test?.examType !== 'VSTEP' || at.status !== 'GRADING') throw badRequest('Chỉ tự chấm được đề VSTEP full đang chờ chấm', 'NOT_SELF_SCORABLE');
    if ((at.provisionalScores as { by?: string } | null)?.by === 'AI') throw conflict('Bài đã có điểm tạm do AI chấm', 'HAS_AI_SCORE');
    await prisma.$transaction(async (tx) => {
      await tx.examAttempt.update({ where: { id: at.id }, data: { provisionalScores: { by: 'SELF', selfWriting: body.writing ?? null, selfSpeaking: body.speaking ?? null } } });
      await recomputeVstep(tx, at.id);
    });
    const after = await prisma.examAttempt.findUniqueOrThrow({ where: { id: at.id }, select: { provisionalScores: true, status: true } });
    return { status: after.status, provisional: after.provisionalScores };
  })
);

attemptsRouter.post(
  '/attempts/:id/submit',
  handler(async (req) => {
    const user = me(req);
    const body = parse(submitBody, req.body);
    const at = await ownOpenAttempt(pid(req), user.id);
    const xpGained = await finalizeAttempt(at, user.id, body);
    return { ...(await attemptPayload(at.id, user.id)), result: await resultOf(at.id), xpGained: xpGained.xp, assignmentAccepted: xpGained.assignmentAccepted };
  })
);

/** VSTEP tự luyện: yêu cầu AI chấm tạm Viết/Nói đang chờ (khi lần tự động lúc nộp lỗi / hết lượt hôm trước) */
attemptsRouter.post(
  '/attempts/:id/provisional-grade',
  handler(async (req) => {
    const user = me(req);
    const at = await prisma.examAttempt.findFirst({ where: { id: pid(req), userId: user.id }, select: { id: true } });
    if (!at) throw notFound('Lượt làm bài');
    if (!geminiEnabled()) throw badRequest('Tính năng chấm AI chưa được bật');
    await provisionalAiGrade(at.id, user.id);
    return resultOf(at.id);
  })
);

/** Bỏ lượt đang làm */
attemptsRouter.post(
  '/attempts/:id/abandon',
  handler(async (req) => {
    const at = await ownOpenAttempt(pid(req), me(req).id);
    await prisma.examAttempt.update({ where: { id: at.id }, data: { status: 'ABANDONED' } });
    return { ok: true };
  })
);

/** AttemptSummary */
export function toAttemptSummary(a: {
  id: string;
  testId: string | null;
  mode: AttemptMode;
  status: string;
  scoreTotal: Prisma.Decimal | null;
  scoreListening: Prisma.Decimal | null;
  scoreReading: Prisma.Decimal | null;
  scoreWriting?: Prisma.Decimal | null;
  scoreSpeaking?: Prisma.Decimal | null;
  cefrResult?: string | null;
  correctCount: number | null;
  totalCount: number;
  submittedAt: Date | null;
  startedAt: Date;
  timeSpentSec: number;
  selectedParts: ExamPart[];
  test?: { title: string; examType: ExamType; slug: string } | null;
  provisionalScores?: Prisma.JsonValue | null;
}) {
  const examType: ExamType = a.test?.examType ?? (a.selectedParts[0]?.startsWith('VSTEP') ? 'VSTEP' : 'TOEIC');
  const parts = [...new Set(a.selectedParts.map(partToFe))].map((p) => PART_NAME[p]?.split(' · ')[0] ?? p);
  const full = a.mode === 'FULL';
  const maxScore = full ? (examType === 'VSTEP' ? 10 : (a.scoreListening !== null ? 495 : 0) + (a.scoreReading !== null ? 495 : 0) || 990) : a.totalCount;
  return {
    id: a.id,
    testId: a.test?.slug ?? a.testId ?? '',
    testTitle: a.test ? (full ? a.test.title : `${a.test.title} · ${parts.join(', ')}`) : a.mode === 'DICTATION' ? 'Nghe chép chính tả' : `Luyện ${parts.join(', ')}`,
    examType,
    score: a.scoreTotal === null ? 0 : Number(a.scoreTotal),
    maxScore: a.mode === 'DICTATION' ? 100 : maxScore,
    correct: a.correctCount ?? 0,
    total: a.totalCount,
    date: (a.submittedAt ?? a.startedAt).toISOString(),
    durationSec: a.timeSpentSec,
    listening: a.scoreListening === null ? undefined : Number(a.scoreListening),
    reading: a.scoreReading === null ? undefined : Number(a.scoreReading),
    writing: a.scoreWriting == null ? undefined : Number(a.scoreWriting),
    speaking: a.scoreSpeaking == null ? undefined : Number(a.scoreSpeaking),
    cefr: a.cefrResult ?? undefined,
    mode: a.mode,
    status: a.status,
    /** VSTEP đang chờ giáo viên chấm Viết/Nói: điểm TẠM theo AI (không phải điểm chính thức) */
    provisional:
      a.status === 'GRADING' && a.provisionalScores && (a.provisionalScores as { total?: number }).total != null
        ? (a.provisionalScores as { total: number; writing: number | null; speaking: number | null; cefr: string | null; by?: 'AI' | 'SELF' })
        : undefined,
  };
}

/** Điểm hiệu lực của bản chấm: trưởng bộ môn đã điều chỉnh (kiểm định / phúc khảo) thì lấy điểm điều chỉnh */
function gradingView(g: { totalScore: Prisma.Decimal; criteriaScores: Prisma.JsonValue; feedback: string | null; reviewStatus: string | null; reviewTotal: Prisma.Decimal | null; reviewScores: Prisma.JsonValue; reviewNote: string | null } | undefined) {
  if (!g) return undefined;
  const adj = g.reviewStatus === 'ADJUSTED' && g.reviewTotal !== null;
  return {
    totalScore: Number(adj ? g.reviewTotal : g.totalScore),
    criteria: adj ? g.reviewScores : g.criteriaScores,
    feedback: g.feedback,
    ...(adj ? { adjusted: true, adjustNote: g.reviewNote ?? undefined } : {}),
  };
}

/**
 * Đáp án dùng để chấm câu này (gradedKey) + đáp án hiện tại nếu đã được hiệu đính sau đó (revisedKey).
 * Lượt cũ chưa lưu snapshot: chấm đúng ⇒ đáp án lúc chấm = đáp án đã chọn.
 */
function keysOf(x: { correctSnapshot: Prisma.JsonValue; isCorrect: boolean | null; selected: Prisma.JsonValue; question: { correctAnswer: Prisma.JsonValue } }) {
  if (x.isCorrect === null) return {};
  const graded = x.correctSnapshot != null ? correctKeyOf({ correctAnswer: x.correctSnapshot }) : x.isCorrect ? selectedKeyOf(x.selected) : undefined;
  const now = correctKeyOf(x.question);
  return { gradedKey: graded || undefined, revisedKey: graded && now && now.toUpperCase() !== graded.toUpperCase() ? now : undefined };
}

/** Kết quả chi tiết: tóm tắt + đáp án từng câu */
export async function resultOf(attemptId: string) {
  const a = await prisma.examAttempt.findUniqueOrThrow({ where: { id: attemptId }, include: { test: true, attemptAnswerAttempts: { include: { question: { select: { correctAnswer: true } } } } } });
  const gradings = await prisma.grading.findMany({ where: { answerId: { in: a.attemptAnswerAttempts.map((x) => x.id) }, isFinal: true } });
  const gmap = new Map(gradings.map((g) => [g.answerId, g]));
  return {
    summary: toAttemptSummary(a),
    partResults: a.partResults,
    cefr: a.cefrResult,
    answers: a.attemptAnswerAttempts
      .sort((x, y) => x.orderIndex - y.orderIndex)
      .map((x) => ({
        questionId: x.questionId,
        selectedKey: selectedKeyOf(x.selected),
        textAnswer: x.textAnswer ?? undefined,
        audioUrl: x.audioUrl ?? undefined,
        isCorrect: x.isCorrect,
        isFlagged: x.isFlagged,
        timeSpentMs: x.timeSpentMs,
        ...keysOf(x),
        grading: gradingView(gmap.get(x.id)),
      })),
  };
}

// Lịch sử làm bài (MOCK_ATTEMPTS)
attemptsRouter.get(
  '/attempts',
  handler(async (req) => {
    const user = me(req);
    const q = parse(pageQuery.extend({ examType: z.enum(['TOEIC', 'VSTEP']).optional(), mode: z.string().optional(), testId: z.string().optional() }), req.query);
    const testFilter = q.testId ? { testId: (await findTest(q.testId)).id } : {};
    const where: Prisma.ExamAttemptWhereInput = {
      userId: user.id,
      status: { in: ['COMPLETED', 'GRADING', 'SUBMITTED'] },
      ...(q.mode ? { mode: q.mode as AttemptMode } : {}),
      ...(q.examType ? { OR: [{ test: { examType: q.examType } }, { testId: null }] } : {}),
      ...testFilter,
    };
    const [rows, total] = await Promise.all([
      prisma.examAttempt.findMany({ where, include: { test: { select: { title: true, examType: true, slug: true } } }, orderBy: { submittedAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      prisma.examAttempt.count({ where }),
    ]);
    return paged(rows.map(toAttemptSummary), total, q);
  })
);

// Lượt đang làm dở (nút "Làm tiếp")
attemptsRouter.get(
  '/attempts-in-progress',
  handler(async (req) => {
    const rows = await prisma.examAttempt.findMany({
      where: { userId: me(req).id, status: 'IN_PROGRESS' },
      include: { test: { select: { title: true, examType: true, slug: true } } },
      orderBy: { startedAt: 'desc' },
      take: 10,
    });
    return rows.map((r) => ({ ...toAttemptSummary(r), startedAt: r.startedAt.toISOString(), lastSavedAt: r.lastSavedAt?.toISOString() }));
  })
);
