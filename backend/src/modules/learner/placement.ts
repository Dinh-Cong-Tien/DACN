/**
 * Bài kiểm tra đầu vào THÍCH ỨNG 2 chặng, chấm trên máy chủ (thay bài 12 câu ngẫu nhiên chấm ở trình duyệt):
 *  - Chặng 1: câu độ khó trung bình (b ≈ 0) mỗi phần → ước lượng θ₁ (EAP, Rasch, b = questions.irt_b)
 *  - Chặng 2: câu có b gần θ₁ (nhiều thông tin nhất) → θ cuối + SE trên toàn bộ câu
 *  - Quy θ → % đúng kỳ vọng → bảng quy đổi điểm (system_settings), kèm khoảng tin cậy 95% (θ ± 1,96·SE)
 * Đáp án KHÔNG gửi về trình duyệt trong lúc làm; trạng thái chặng lưu ở exam_attempts.cat_state (mode ADAPTIVE, purpose PLACEMENT).
 * Câu sai vào sổ lỗi sai (nguồn PLACEMENT); kết quả theo phần dùng để sinh lộ trình (path.ts — weakParts).
 */
import { Router } from 'express';
import { z } from 'zod';
import type { ExamPart, ExamType, Prisma, Question } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, conflict, handler, me, notFound, parse } from '../../core/http';
import { applyMistakeOutcomes, correctKeyOf, feToParts, isListeningPart, partToFe, pid, PART_NAME, recordActivity, toeicScaled, toIMockTest } from './learner.shared';
import { eap, expectedPct, pickNearest } from './irt';

export const placementRouter = Router();

/** Cấu trúc mỗi chặng: phần thi (mã frontend) + số câu */
const BLUEPRINT: Record<ExamType, { fe: string; n: number }[]> = {
  // đủ 7 Part (trước chỉ Part 2/5/7 → không biết Part 1/3/4/6 yếu hay mạnh); Part 3/4/6 lấy trọn 1 nhóm câu
  TOEIC: [
    { fe: 'PART_1', n: 2 },
    { fe: 'PART_2', n: 3 },
    { fe: 'PART_3', n: 3 },
    { fe: 'PART_4', n: 3 },
    { fe: 'PART_5', n: 4 },
    { fe: 'PART_6', n: 4 },
    { fe: 'PART_7', n: 3 },
  ],
  VSTEP: [
    { fe: 'VSTEP_LISTENING', n: 4 },
    { fe: 'VSTEP_READING', n: 5 },
  ],
};
/** Thời gian làm bài: TOEIC 2 × 22 câu (có audio Part 3/4) → 35 phút; VSTEP 2 × 9 câu → 20 phút */
export const PLACEMENT_MINUTES = 20;
export const placementMinutes = (exam: ExamType) => (exam === 'TOEIC' ? 35 : PLACEMENT_MINUTES);
/** Bù trễ mạng khi nộp chặng sát giờ */
const GRACE_SEC = 60;

type Cat = {
  examType: ExamType;
  stage: 1 | 2;
  stages: string[][];
  theta?: number;
  se?: number;
  result?: PlacementResult;
};
export type PlacementResult = {
  attemptId: string;
  examType: ExamType;
  theta: number;
  se: number;
  correct: number;
  total: number;
  /** điểm ước lượng + khoảng tin cậy 95% */
  score: number;
  scoreLow: number;
  scoreHigh: number;
  level: string | null;
  parts: { part: string; label: string; correct: number; total: number; pct: number }[];
  /** phần yếu (tỉ lệ đúng thấp nhất trước) — dùng sắp lộ trình */
  weakParts: string[];
  completedAt: string;
};

/** Chọn câu theo độ khó mục tiêu; phần có đoạn văn lấy theo nhóm (b nhóm = trung bình), cắt bớt nếu nhóm dài hơn số cần */
async function pickStage(examType: ExamType, target: number, exclude: Set<string>) {
  const out: string[] = [];
  for (const { fe, n } of BLUEPRINT[examType]) {
    const pool = await prisma.question.findMany({
      where: { part: { in: feToParts(fe) }, examType, status: 'PUBLISHED', deletedAt: null, skill: { in: ['LISTENING', 'READING'] }, type: { notIn: ['ESSAY', 'SPEAKING_RESPONSE'] } },
      select: { id: true, passageId: true, orderInPassage: true, irtB: true },
    });
    const groups = new Map<string, { qs: { id: string; o: number; b: number }[] }>();
    for (const q of pool) {
      if (exclude.has(q.id)) continue;
      const k = q.passageId ?? q.id;
      const g = groups.get(k) ?? { qs: [] };
      g.qs.push({ id: q.id, o: q.orderInPassage ?? 0, b: Number(q.irtB) });
      groups.set(k, g);
    }
    const cands = [...groups.values()].map((g) => ({ qs: g.qs.sort((a, b) => a.o - b.o), b: g.qs.reduce((s, x) => s + x.b, 0) / g.qs.length }));
    let left = n;
    for (const g of pickNearest(cands, target, n)) {
      if (left <= 0) break;
      const take = g.qs.slice(0, left);
      take.forEach((x) => out.push(x.id));
      left -= take.length;
    }
  }
  return out;
}

async function stagePayload(at: { id: string; startedAt: Date; timeLimitSec: number | null }, cat: Cat) {
  const ids = cat.stages[cat.stage - 1];
  const qs = await prisma.question.findMany({ where: { id: { in: ids } }, include: { passage: true } });
  const test = toIMockTest({ id: at.id, slug: at.id, title: 'Bài kiểm tra đầu vào', examType: cat.examType, durationMinutes: placementMinutes(cat.examType) }, ids, qs, false);
  return {
    attemptId: at.id,
    examType: cat.examType,
    stage: cat.stage,
    stages: 2 as const,
    serverNow: new Date().toISOString(),
    deadlineAt: new Date(at.startedAt.getTime() + (at.timeLimitSec ?? placementMinutes(cat.examType) * 60) * 1000).toISOString(),
    questions: test.sections.flatMap((s) => s.questions),
  };
}

/** Bắt đầu / làm tiếp bài đầu vào */
placementRouter.post(
  '/placement',
  handler(async (req) => {
    const user = me(req);
    const { examType } = parse(z.object({ examType: z.enum(['TOEIC', 'VSTEP']) }), req.body);
    const open = await prisma.examAttempt.findFirst({ where: { userId: user.id, purpose: 'PLACEMENT', status: 'IN_PROGRESS' }, orderBy: { startedAt: 'desc' } });
    if (open) {
      const cat = open.catState as unknown as Cat;
      const expired = Date.now() > open.startedAt.getTime() + ((open.timeLimitSec ?? 0) + GRACE_SEC) * 1000;
      if (cat?.examType === examType && !expired) return stagePayload(open, cat);
      await prisma.examAttempt.update({ where: { id: open.id }, data: { status: 'ABANDONED' } });
    }
    const ids = await pickStage(examType, 0, new Set());
    if (!ids.length) throw badRequest('Ngân hàng câu hỏi chưa đủ để làm bài đầu vào', 'NO_QUESTIONS');
    const qs = await prisma.question.findMany({ where: { id: { in: ids } }, select: { id: true, version: true, part: true } });
    const vmap = new Map(qs.map((q) => [q.id, q.version]));
    const cat: Cat = { examType, stage: 1, stages: [ids] };
    const at = await prisma.examAttempt.create({
      data: {
        userId: user.id,
        mode: 'ADAPTIVE',
        purpose: 'PLACEMENT',
        selectedParts: [...new Set(qs.map((q) => q.part))],
        timeLimitSec: placementMinutes(examType) * 60,
        questionOrder: ids.map((id) => ({ questionId: id, version: vmap.get(id) ?? 1 })) as unknown as Prisma.InputJsonValue,
        totalCount: ids.length,
        catState: cat as unknown as Prisma.InputJsonValue,
      },
    });
    return stagePayload(at, cat);
  })
);

const answersBody = z.object({ answers: z.array(z.object({ questionId: z.string().uuid(), selectedKey: z.string().max(20).nullable().optional() })).max(60) });

/** Nộp chặng hiện tại → trả chặng kế tiếp hoặc kết quả */
placementRouter.post(
  '/placement/:id/answers',
  handler(async (req) => {
    const user = me(req);
    const body = parse(answersBody, req.body);
    const at = await prisma.examAttempt.findUnique({ where: { id: pid(req) } });
    if (!at || at.userId !== user.id || at.purpose !== 'PLACEMENT') throw notFound('Bài kiểm tra đầu vào');
    if (at.status !== 'IN_PROGRESS') throw conflict('Bài đầu vào đã nộp', 'ALREADY_SUBMITTED');
    const cat = at.catState as unknown as Cat;
    const stageIds = cat.stages[cat.stage - 1];
    const now = new Date();
    const overtime = now.getTime() > at.startedAt.getTime() + ((at.timeLimitSec ?? 0) + GRACE_SEC) * 1000;

    const qs = await prisma.question.findMany({ where: { id: { in: stageIds } } });
    const qmap = new Map(qs.map((q) => [q.id, q]));
    const sent = new Map(body.answers.filter((a) => qmap.has(a.questionId)).map((a) => [a.questionId, a.selectedKey?.trim().toUpperCase() || null]));
    const order = at.questionOrder as unknown as { questionId: string; version: number }[];

    const res = await prisma.$transaction(async (tx) => {
      // nhận chặng đúng 1 lần (bấm đúp / 2 tab): khoá theo stage trong cat_state
      const claim = await tx.$executeRaw`UPDATE exam_attempts SET last_saved_at = now() WHERE id = ${at.id}::uuid AND status = 'IN_PROGRESS' AND (cat_state->>'stage')::int = ${cat.stage}`;
      if (!claim) throw conflict('Chặng này đã nộp', 'ALREADY_SUBMITTED');
      const graded = stageIds.map((id) => {
        const q = qmap.get(id)!;
        const sel = overtime ? null : (sent.get(id) ?? null);
        const ok = !!sel && sel === correctKeyOf(q).toUpperCase();
        return { q, sel, ok };
      });
      await tx.attemptAnswer.createMany({
        skipDuplicates: true,
        data: graded.map((g) => ({
          attemptId: at.id,
          questionId: g.q.id,
          questionVersion: order.find((o) => o.questionId === g.q.id)?.version ?? g.q.version,
          orderIndex: order.findIndex((o) => o.questionId === g.q.id),
          selected: g.sel ? { keys: [g.sel] } : undefined,
          isCorrect: g.ok,
          score: g.ok ? 1 : 0,
          correctSnapshot: (g.q.correctAnswer ?? undefined) as Prisma.InputJsonValue | undefined,
          answeredAt: g.sel ? now : null,
        })),
      });

      // θ trên TẤT CẢ câu đã chấm của lượt
      const all = await tx.attemptAnswer.findMany({ where: { attemptId: at.id }, include: { question: true } });
      const est = eap(all.map((a) => ({ b: Number(a.question.irtB), correct: a.isCorrect === true })));

      if (cat.stage === 1 && !overtime) {
        const exclude = new Set(all.map((a) => a.questionId));
        const next = await pickStage(cat.examType, est.theta, exclude);
        if (next.length) {
          const vs = await tx.question.findMany({ where: { id: { in: next } }, select: { id: true, version: true, part: true } });
          const vmap = new Map(vs.map((v) => [v.id, v.version]));
          const nextOrder = [...order, ...next.map((id) => ({ questionId: id, version: vmap.get(id) ?? 1 }))];
          const nextCat: Cat = { ...cat, stage: 2, stages: [...cat.stages, next], theta: est.theta, se: est.se };
          await tx.examAttempt.update({
            where: { id: at.id },
            data: {
              questionOrder: nextOrder as unknown as Prisma.InputJsonValue,
              totalCount: nextOrder.length,
              selectedParts: [...new Set([...at.selectedParts, ...vs.map((v) => v.part)])],
              catState: nextCat as unknown as Prisma.InputJsonValue,
            },
          });
          return { next: nextCat };
        }
      }

      // Kết thúc: điểm + khoảng tin cậy, kết quả theo phần, sổ lỗi sai, hoạt động học
      const result = await buildResult(at.id, cat.examType, all, est, now);
      const wrongs = all.filter((a) => a.isCorrect === false && a.selected);
      await applyMistakeOutcomes(
        tx,
        user.id,
        at.id,
        'PLACEMENT',
        wrongs.map((a) => ({ questionId: a.questionId, selected: String((a.selected as { keys?: string[] }).keys?.[0] ?? ''), cause: causeOf(a.question), tagId: a.question.tagIds[0] ?? null })),
        all.filter((a) => a.isCorrect).map((a) => a.questionId),
        now
      );
      const timeSpentSec = Math.min(Math.round((now.getTime() - at.startedAt.getTime()) / 1000), (at.timeLimitSec ?? 0) + GRACE_SEC);
      await tx.examAttempt.update({
        where: { id: at.id },
        data: {
          status: 'COMPLETED',
          submittedAt: now,
          timeSpentSec,
          correctCount: result.correct,
          totalCount: result.total,
          scoreTotal: result.score,
          partResults: result.parts.map((p) => ({ part: p.part, correct: p.correct, total: p.total, timeSec: 0, scaled: p.pct })) as unknown as Prisma.InputJsonValue,
          catState: { ...cat, theta: est.theta, se: est.se, result } as unknown as Prisma.InputJsonValue,
        },
      });
      await recordActivity(tx, user.id, { minutes: Math.max(1, Math.round(timeSpentSec / 60)), questions: all.filter((a) => a.selected).length, xp: 10 + result.correct * 2, source: 'PLACEMENT' });
      return { result };
    });

    if ('next' in res && res.next) return { next: await stagePayload(at, res.next) };
    return { result: res.result };
  })
);

/** Kết quả bài đầu vào gần nhất (trang kết quả đọc từ máy chủ, không từ localStorage) */
placementRouter.get(
  '/placement/latest',
  handler(async (req) => {
    const { examType } = parse(z.object({ examType: z.enum(['TOEIC', 'VSTEP']).optional() }), req.query);
    return latestPlacement(me(req).id, examType);
  })
);

export async function latestPlacement(userId: string, examType?: ExamType, attemptId?: string): Promise<PlacementResult | null> {
  const rows = await prisma.examAttempt.findMany({
    where: { userId, purpose: 'PLACEMENT', status: 'COMPLETED', ...(attemptId ? { id: attemptId } : {}) },
    orderBy: { submittedAt: 'desc' },
    take: 10,
    select: { catState: true },
  });
  for (const r of rows) {
    const res = (r.catState as unknown as Cat | null)?.result;
    if (res && (!examType || res.examType === examType)) return res;
  }
  return null;
}

function causeOf(q: Question) {
  if (q.skill === 'GRAMMAR' || q.part === 'TOEIC_P5') return 'GRAMMAR';
  if (q.skill === 'VOCABULARY') return 'VOCABULARY';
  return isListeningPart(q.part) ? 'LISTENING' : 'READING';
}

const TOEIC_CEFR = (s: number) => (s >= 945 ? 'C1' : s >= 785 ? 'B2' : s >= 550 ? 'B1' : s >= 225 ? 'A2' : 'A1');

async function scoreOf(examType: ExamType, theta: number) {
  const pct = expectedPct(theta);
  if (examType === 'TOEIC') {
    const c = Math.round(pct * 100);
    const score = (await toeicScaled('LISTENING', c, 100)) + (await toeicScaled('READING', c, 100));
    return { score, level: TOEIC_CEFR(score) };
  }
  const conv = (await prisma.systemSetting.findUnique({ where: { key: 'score.conversion.VSTEP' } }))?.value as { bands?: { min: number; level: string | null }[]; rounding?: number; perSkillMax?: number } | null;
  const step = Number(conv?.rounding ?? 0.5) || 0.5;
  const max = Number(conv?.perSkillMax ?? 10) || 10;
  const score = Math.round((pct * max) / step) * step;
  return { score, level: conv?.bands?.find((b) => score >= b.min)?.level ?? null };
}

async function buildResult(
  attemptId: string,
  examType: ExamType,
  all: { questionId: string; isCorrect: boolean | null; question: { part: ExamPart } }[],
  est: { theta: number; se: number },
  now: Date
): Promise<PlacementResult> {
  const [mid, lo, hi] = await Promise.all([scoreOf(examType, est.theta), scoreOf(examType, est.theta - 1.96 * est.se), scoreOf(examType, est.theta + 1.96 * est.se)]);
  const agg = new Map<string, { c: number; t: number }>();
  for (const a of all) {
    const fe = partToFe(a.question.part);
    const key = fe.startsWith('VSTEP_L') ? 'VSTEP_LISTENING' : fe.startsWith('VSTEP_R') ? 'VSTEP_READING' : fe;
    const e = agg.get(key) ?? { c: 0, t: 0 };
    e.t++;
    if (a.isCorrect) e.c++;
    agg.set(key, e);
  }
  const parts = [...agg].map(([part, v]) => ({ part, label: PART_NAME[part] ?? part, correct: v.c, total: v.t, pct: Math.round((v.c / v.t) * 100) }));
  const correct = all.filter((a) => a.isCorrect).length;
  return {
    attemptId,
    examType,
    theta: est.theta,
    se: est.se,
    correct,
    total: all.length,
    score: mid.score,
    scoreLow: lo.score,
    scoreHigh: hi.score,
    level: mid.level,
    parts,
    weakParts: [...parts].sort((a, b) => a.pct - b.pct).map((p) => p.part),
    completedAt: now.toISOString(),
  };
}
