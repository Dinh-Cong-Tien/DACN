/**
 * Chấm sơ bộ bài Viết / Nói bằng Gemini theo rubric VSTEP (4 tiêu chí, thang 10) — bản nháp để học viên tự sửa và giáo viên tham khảo.
 *
 *   GET  /learner/ai/status                 bật hay chưa, model, hạn mức còn lại hôm nay
 *   POST /learner/ai/preview                chấm thử bài đang viết / bản chép lời (không lưu)
 *   POST /learner/ai/grade                  chấm bài đã nộp trong lượt làm (attemptId + questionId) → lưu Grading(AI, isFinal=false)
 *   POST /learner/ai/grade-submission       chấm bài nộp của bài được giao (submissionId hoặc assignmentId) → lưu Grading(AI, isFinal=false)
 *   GET  /learner/ai/grading?answerId=|submissionId=   bản chấm AI gần nhất
 *
 * Điểm AI KHÔNG phải điểm chính thức: không cập nhật attempt_answers.score, không đổi trạng thái chờ chấm; mọi nơi đọc điểm chính thức
 * đều lọc graderType = TEACHER / isFinal = true. Giáo viên thấy bản chấm AI ở màn chấm bài và có thể dùng làm điểm gợi ý.
 * Bài Nói: chấm trên bản chép lời (trình duyệt nhận giọng nói) → tiêu chí Phát âm chỉ là ước lượng, có ghi chú rõ.
 */
import { Router } from 'express';
import { z } from 'zod';
import type { Prisma, Rubric } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, forbidden, handler, me, notFound, parse } from '../../core/http';
import { env } from '../../config/env';
import { GeminiError, geminiEnabled, geminiJson } from '../../lib/gemini';
import { vnDate } from './learner.shared';

type Kind = 'WRITING' | 'SPEAKING';
export interface Criterion { key: string; label: string; weight?: number; description?: string }
export interface AiResult {
  criteria: { key: string; label: string; score: number; comment: string }[];
  total: number;
  overall: string;
  strengths: string[];
  improvements: string[];
  errors: { quote: string; correction: string; type: string; explanation: string }[];
  suggestions: { original: string; improved: string; why: string }[];
  wordCount: number;
  minWords: number | null;
  transcript?: string;
  model: string;
  /** bài Nói: điểm phát âm chỉ ước lượng từ bản chép lời */
  pronunciationEstimated?: boolean;
}

const words = (t: string) => (t.trim().match(/[A-Za-z0-9'’-]+/g) ?? []).length;
const half = (x: number) => Math.round(Math.min(10, Math.max(0, x)) * 2) / 2;

// ---------------- Hạn mức / ngày ----------------
const previewCount = new Map<string, number>(); // `${userId}|${YYYY-MM-DD}` → số lần chấm thử (không lưu DB)
const dayKey = (userId: string) => `${userId}|${vnDate().toISOString().slice(0, 10)}`;
async function usedToday(userId: string) {
  const since = vnDate();
  const stored = await prisma.grading.count({
    where: { graderType: 'AI', gradedAt: { gte: since }, OR: [{ answer: { attempt: { userId } } }, { submission: { studentId: userId } }] },
  });
  return stored + (previewCount.get(dayKey(userId)) ?? 0);
}
async function assertQuota(userId: string) {
  if (!geminiEnabled()) throw badRequest('Tính năng chấm AI chưa được bật (thiếu GEMINI_API_KEY)');
  if ((await usedToday(userId)) >= env.AI_DAILY_LIMIT) throw badRequest(`Bạn đã dùng hết ${env.AI_DAILY_LIMIT} lượt chấm AI hôm nay — quay lại vào ngày mai`);
}

// ---------------- Rubric ----------------
async function rubricOf(kind: Kind, examType: 'TOEIC' | 'VSTEP', rubricId?: string | null, title?: string): Promise<Rubric | null> {
  if (rubricId) {
    const r = await prisma.rubric.findUnique({ where: { id: rubricId } });
    if (r) return r;
  }
  const t = (title ?? '').toLowerCase();
  const codes =
    examType === 'VSTEP'
      ? kind === 'WRITING'
        ? [/task 1|letter|email|thư/.test(t) ? 'VSTEP_WRITING_T1' : 'VSTEP_WRITING_T2']
        : [/part 1/.test(t) ? 'VSTEP_SPEAKING_P1' : /part 3/.test(t) ? 'VSTEP_SPEAKING_P3' : 'VSTEP_SPEAKING_P2']
      : [`TOEIC_${kind}`];
  return (await prisma.rubric.findFirst({ where: { code: { in: codes } } })) ?? (await prisma.rubric.findFirst({ where: { skill: kind, examType } })) ?? (await prisma.rubric.findFirst({ where: { skill: kind } }));
}

// ---------------- Gọi Gemini ----------------
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    criteria: { type: 'ARRAY', items: { type: 'OBJECT', properties: { key: { type: 'STRING' }, score: { type: 'NUMBER' }, comment: { type: 'STRING' } }, required: ['key', 'score', 'comment'] } },
    overall: { type: 'STRING' },
    strengths: { type: 'ARRAY', items: { type: 'STRING' } },
    improvements: { type: 'ARRAY', items: { type: 'STRING' } },
    errors: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { quote: { type: 'STRING' }, correction: { type: 'STRING' }, type: { type: 'STRING', enum: ['GRAMMAR', 'VOCABULARY', 'SPELLING', 'COHESION', 'TASK'] }, explanation: { type: 'STRING' } },
        required: ['quote', 'correction', 'type', 'explanation'],
      },
    },
    suggestions: { type: 'ARRAY', items: { type: 'OBJECT', properties: { original: { type: 'STRING' }, improved: { type: 'STRING' }, why: { type: 'STRING' } }, required: ['original', 'improved', 'why'] } },
  },
  required: ['criteria', 'overall', 'strengths', 'improvements', 'errors', 'suggestions'],
};

const SYSTEM = `Bạn là giám khảo chấm thi VSTEP (Khung năng lực ngoại ngữ 6 bậc Việt Nam) giàu kinh nghiệm, chấm khách quan và nhất quán.
Nguyên tắc:
- Chấm từng tiêu chí của rubric trên thang 0–10, bước 0.5. Mốc tham chiếu: 4.0–5.5 ≈ B1, 6.0–8.0 ≈ B2, 8.5–10 ≈ C1. Không chấm rộng tay.
- Bài lạc đề, quá ngắn hoặc không phải tiếng Anh: tiêu chí hoàn thành nhiệm vụ ≤ 3 và các tiêu chí khác bị giới hạn tương ứng.
- Thiếu số từ tối thiểu: trừ ở tiêu chí hoàn thành nhiệm vụ (Task Fulfilment) tỉ lệ với phần thiếu.
- Nhận xét, giải thích bằng TIẾNG VIỆT, ngắn gọn, cụ thể, có dẫn chứng từ bài. Câu sửa / câu gợi ý viết bằng TIẾNG ANH.
- errors: tối đa 10 lỗi quan trọng nhất; "quote" chép NGUYÊN VĂN đoạn sai trong bài (≤ 12 từ), "correction" là cách sửa.
- suggestions: 2–3 câu trong bài viết lại hay hơn ở trình độ cao hơn một bậc.
- strengths / improvements: mỗi mục 2–4 ý.
- Trả đúng JSON theo schema, "key" trong criteria phải trùng key của rubric.`;

async function runGrading(p: { kind: Kind; examType: 'TOEIC' | 'VSTEP'; title: string; prompt: string; minWords: number | null; text: string; rubric: Rubric }): Promise<AiResult> {
  const criteria = (p.rubric.criteria as unknown as Criterion[]) ?? [];
  const wc = words(p.text);
  if (wc < 5) throw badRequest(p.kind === 'WRITING' ? 'Bài viết quá ngắn để chấm' : 'Bản chép lời quá ngắn — hãy nói rõ hơn hoặc gõ lại nội dung bạn đã nói');
  const prompt = [
    `KỲ THI: ${p.examType} · KỸ NĂNG: ${p.kind === 'WRITING' ? 'Viết' : 'Nói'} · PHẦN: ${p.title}`,
    `ĐỀ BÀI:\n${p.prompt}`,
    p.minWords ? `SỐ TỪ TỐI THIỂU: ${p.minWords} · SỐ TỪ BÀI LÀM: ${wc}` : `SỐ TỪ BÀI LÀM: ${wc}`,
    `RUBRIC (key | tiêu chí | trọng số | mô tả):\n${criteria.map((c) => `${c.key} | ${c.label} | ${c.weight ?? 1 / criteria.length} | ${c.description ?? ''}`).join('\n')}`,
    p.kind === 'SPEAKING'
      ? 'LƯU Ý: Đây là BẢN CHÉP LỜI TỰ ĐỘNG từ giọng nói (có thể sai vài từ do nhận dạng, không có dấu câu). Đừng trừ điểm lỗi chính tả / dấu câu. Tiêu chí phát âm chỉ ước lượng qua độ rõ ràng của bản chép lời (từ bị nhận sai nhiều → có thể phát âm chưa rõ) và phải nói rõ là ước lượng trong comment.'
      : '',
    `BÀI LÀM CỦA HỌC VIÊN:\n"""\n${p.text.slice(0, 12000)}\n"""`,
  ]
    .filter(Boolean)
    .join('\n\n');
  let out: { data: Omit<AiResult, 'total' | 'wordCount' | 'minWords' | 'model'>; model: string };
  try {
    out = await geminiJson({ system: SYSTEM, prompt, schema: SCHEMA, temperature: 0.2 });
  } catch (e) {
    if (e instanceof GeminiError) throw badRequest(`Chấm AI chưa thành công: ${e.message}`);
    throw e;
  }
  const d = out.data;
  const { rows, total } = normalizeCriteria(criteria, d.criteria);
  return {
    criteria: rows,
    total,
    overall: String(d.overall ?? ''),
    strengths: (d.strengths ?? []).slice(0, 5).map(String),
    improvements: (d.improvements ?? []).slice(0, 5).map(String),
    errors: (d.errors ?? []).slice(0, 10),
    suggestions: (d.suggestions ?? []).slice(0, 3),
    wordCount: wc,
    minWords: p.minWords,
    model: out.model,
    pronunciationEstimated: p.kind === 'SPEAKING' || undefined,
  };
}

/**
 * Chuẩn hoá điểm AI trả về theo rubric: đủ đúng các tiêu chí (thiếu → 0, thừa → bỏ), điểm 0–10 bước 0.5,
 * tổng = trung bình có trọng số làm tròn 0.5 — không tin điểm tổng do AI tự tính.
 */
export function normalizeCriteria(criteria: Criterion[], raw: { key: string; score: unknown; comment?: unknown }[] | undefined) {
  const byKey = new Map((raw ?? []).map((c) => [c.key, c]));
  const rows = criteria.map((c) => ({ key: c.key, label: c.label, score: half(Number(byKey.get(c.key)?.score ?? 0) || 0), comment: String(byKey.get(c.key)?.comment ?? '') }));
  const wsum = criteria.reduce((a, c) => a + (c.weight ?? 1), 0) || 1;
  const total = half(rows.reduce((a, r, i) => a + r.score * (criteria[i].weight ?? 1), 0) / wsum);
  return { rows, total };
}

/** Thông tin đề từ câu hỏi (ESSAY / SPEAKING_RESPONSE) */
async function taskOf(questionId: string) {
  const q = await prisma.question.findUnique({ where: { id: questionId }, select: { id: true, type: true, examType: true, stem: true, taskConfig: true, rubricId: true, passage: { select: { contentMd: true } } } });
  if (!q || !['ESSAY', 'SPEAKING_RESPONSE'].includes(q.type)) throw notFound('Đề Viết / Nói');
  const cfg = (q.taskConfig ?? {}) as { title?: string; minWords?: number };
  const kind: Kind = q.type === 'ESSAY' ? 'WRITING' : 'SPEAKING';
  const title = cfg.title ?? (kind === 'WRITING' ? 'Bài viết' : 'Bài nói');
  const rubric = await rubricOf(kind, q.examType as 'TOEIC' | 'VSTEP', q.rubricId, title);
  if (!rubric) throw badRequest('Chưa cấu hình rubric chấm cho dạng bài này');
  return { q, kind, title, minWords: cfg.minWords ?? null, prompt: [q.passage?.contentMd, q.stem].filter(Boolean).join('\n\n'), rubric };
}

const toStored = (r: AiResult) => ({
  criteriaScores: Object.fromEntries(r.criteria.map((c) => [c.key, c.score])) as Prisma.InputJsonObject,
  totalScore: r.total,
  feedback: r.overall,
  inlineComments: { ...r, criteria: r.criteria } as unknown as Prisma.InputJsonObject,
});
/** Bản chấm AI đã lưu → kết quả hiển thị */
export const fromStored = (g: { inlineComments: Prisma.JsonValue; totalScore: Prisma.Decimal; gradedAt: Date; id: string }) => ({ id: g.id, gradedAt: g.gradedAt.toISOString(), ...(g.inlineComments as unknown as AiResult), total: Number(g.totalScore) });

export const aiGradingRouter = Router();

aiGradingRouter.get(
  '/ai/status',
  handler(async (req) => {
    const enabled = geminiEnabled();
    const used = enabled ? await usedToday(me(req).id) : 0;
    return { enabled, model: enabled ? env.GEMINI_MODEL : null, limit: env.AI_DAILY_LIMIT, used, left: Math.max(0, env.AI_DAILY_LIMIT - used) };
  })
);

/** Chấm thử (không lưu): bài đang viết, hoặc bản chép lời trước khi nộp */
aiGradingRouter.post(
  '/ai/preview',
  handler(async (req) => {
    const userId = me(req).id;
    const b = parse(z.object({ questionId: z.string().uuid(), text: z.string().max(20000) }), req.body);
    await assertQuota(userId);
    const t = await taskOf(b.questionId);
    const r = await runGrading({ kind: t.kind, examType: t.q.examType as 'TOEIC' | 'VSTEP', title: t.title, prompt: t.prompt, minWords: t.minWords, text: b.text, rubric: t.rubric });
    previewCount.set(dayKey(userId), (previewCount.get(dayKey(userId)) ?? 0) + 1);
    return { ...r, transcript: t.kind === 'SPEAKING' ? b.text : undefined, stored: false };
  })
);

/** Chấm bài đã nộp trong một lượt làm (luyện Viết / Nói, đề thi thử) → lưu bản nháp AI cho giáo viên */
aiGradingRouter.post(
  '/ai/grade',
  handler(async (req) => {
    const userId = me(req).id;
    const b = parse(z.object({ attemptId: z.string().uuid(), questionId: z.string().uuid(), transcript: z.string().max(20000).optional() }), req.body);
    const ans = await prisma.attemptAnswer.findUnique({ where: { attemptId_questionId: { attemptId: b.attemptId, questionId: b.questionId } }, include: { attempt: { select: { userId: true } } } });
    if (!ans) throw notFound('Bài làm');
    if (ans.attempt.userId !== userId) throw forbidden();
    await assertQuota(userId);
    const t = await taskOf(b.questionId);
    // Bài Nói: lưu bản chép lời vào text_answer (giáo viên đọc kèm file ghi âm)
    const text = t.kind === 'SPEAKING' ? (b.transcript?.trim() || ans.textAnswer || '') : ans.textAnswer ?? '';
    if (t.kind === 'SPEAKING' && b.transcript?.trim() && !ans.textAnswer) await prisma.attemptAnswer.update({ where: { id: ans.id }, data: { textAnswer: b.transcript.trim() } });
    const r = await runGrading({ kind: t.kind, examType: t.q.examType as 'TOEIC' | 'VSTEP', title: t.title, prompt: t.prompt, minWords: t.minWords, text, rubric: t.rubric });
    const full = { ...r, transcript: t.kind === 'SPEAKING' ? text : undefined };
    const g = await prisma.grading.create({ data: { answerId: ans.id, graderType: 'AI', rubricId: t.rubric.id, ...toStored(full), isFinal: false } });
    return { ...fromStored(g), stored: true };
  })
);

/** Chấm bài nộp của bài được giao (Viết: nội dung; Nói: bản chép lời gửi kèm) */
aiGradingRouter.post(
  '/ai/grade-submission',
  handler(async (req) => {
    const userId = me(req).id;
    const b = parse(z.object({ submissionId: z.string().uuid().optional(), assignmentId: z.string().uuid().optional(), transcript: z.string().max(20000).optional() }).refine((x) => x.submissionId || x.assignmentId, 'Thiếu submissionId / assignmentId'), req.body);
    const include = { assignment: { select: { targetId: true, type: true } } } as const;
    const sub = b.submissionId
      ? await prisma.assignmentSubmission.findUnique({ where: { id: b.submissionId }, include })
      : await prisma.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId: b.assignmentId!, studentId: userId } }, include });
    if (!sub) throw notFound('Bài nộp');
    if (sub.studentId !== userId) throw forbidden();
    if (!sub.assignment.targetId || !['ESSAY', 'SPEAKING'].includes(sub.assignment.type)) throw badRequest('Bài được giao này không phải bài Viết / Nói');
    await assertQuota(userId);
    const t = await taskOf(sub.assignment.targetId);
    const text = t.kind === 'SPEAKING' ? (b.transcript?.trim() || sub.content || '') : sub.content ?? '';
    if (t.kind === 'SPEAKING' && b.transcript?.trim() && !sub.content) await prisma.assignmentSubmission.update({ where: { id: sub.id }, data: { content: b.transcript.trim() } });
    const r = await runGrading({ kind: t.kind, examType: t.q.examType as 'TOEIC' | 'VSTEP', title: t.title, prompt: t.prompt, minWords: t.minWords, text, rubric: t.rubric });
    const full = { ...r, transcript: t.kind === 'SPEAKING' ? text : undefined };
    const g = await prisma.grading.create({ data: { submissionId: sub.id, graderType: 'AI', rubricId: t.rubric.id, ...toStored(full), isFinal: false } });
    return { ...fromStored(g), stored: true };
  })
);

/** Bản chấm AI gần nhất của một bài (học viên chủ bài) */
aiGradingRouter.get(
  '/ai/grading',
  handler(async (req) => {
    const userId = me(req).id;
    const q = parse(z.object({ answerId: z.string().uuid().optional(), submissionId: z.string().uuid().optional() }), req.query);
    if (!q.answerId && !q.submissionId) throw badRequest('Thiếu answerId / submissionId');
    const g = await prisma.grading.findFirst({
      where: { graderType: 'AI', ...(q.answerId ? { answerId: q.answerId, answer: { attempt: { userId } } } : { submissionId: q.submissionId, submission: { studentId: userId } }) },
      orderBy: { gradedAt: 'desc' },
    });
    return g ? fromStored(g) : null;
  })
);
