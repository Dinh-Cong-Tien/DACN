/** Mục tiêu học + lộ trình cơ bản 3 chặng (luồng #2, phần không dùng thuật toán nâng cao). */
import { Router } from 'express';
import { pid } from './learner.shared';
import { z } from 'zod';
import type { ExamType, LearningPathItem, PathItemType, Prisma, SkillType } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { handler, me, notFound, parse } from '../../core/http';
import { ymd } from '../../core/dto';
import { extendPath, itemProgress, refreshPathMeta, replanPath, splitWeeks, syncPathProgress } from './path-sync';
import { latestPlacement } from './placement';
import { goalPlan, levelToScore, studyHoursNeeded } from './goal-plan';
import { VSTEP_MIN } from './pace';
import { vnDateStr } from './learner.shared';

export const pathRouter = Router();

const goalBody = z
  .object({
    examType: z.enum(['TOEIC', 'VSTEP']),
    currentLevel: z.string().max(20).nullable().optional(),
    targetScore: z.number().int().min(10).max(990).nullable().optional(),
    targetLevel: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).nullable().optional(),
    targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    purpose: z.enum(['GRADUATION', 'CAREER', 'STUDY_ABROAD', 'PERSONAL']).nullable().optional(),
    studyDays: z.array(z.number().int().min(1).max(7)).min(1).max(7).default([1, 2, 3, 4, 5]),
    minutesPerDay: z.number().int().min(10).max(480).default(60),
    preferredSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING']).nullable().optional(),
    /** lượt bài đầu vào (máy chủ chấm) → trình độ hiện tại + thứ tự phần yếu lấy từ máy chủ, không tin client */
    placementAttemptId: z.string().uuid().optional(),
    /** tự đánh giá 1–5 (onboarding, không làm bài xếp lớp) → ước trình độ hiện tại + thứ tự phần cần luyện trước */
    selfAssessment: z.object({ Listening: z.number().int().min(1).max(5), Reading: z.number().int().min(1).max(5), Writing: z.number().int().min(1).max(5).optional(), Speaking: z.number().int().min(1).max(5).optional() }).optional(),
  })
  // TOEIC đo bằng điểm 10–990, VSTEP đo bằng bậc — VSTEP kèm điểm kiểu TOEIC (vd 900) làm lộ trình tính sai mức
  .refine((g) => (g.examType === 'TOEIC' ? !!g.targetScore : !!g.targetLevel && g.targetScore == null), 'TOEIC cần điểm mục tiêu (10–990); VSTEP cần bậc mục tiêu (B1/B2/C1), không dùng điểm');
// ngày thi đã qua → lộ trình / nhịp học tính sai (số ngày còn lại âm)
const goalInput = goalBody.refine((g) => !g.targetDate || g.targetDate >= vnDateStr(), { message: 'Ngày thi phải từ hôm nay trở đi', path: ['targetDate'] });

const toGoal = (g: Prisma.LearningGoalGetPayload<object>) => ({
  id: g.id,
  examType: g.examType,
  currentLevel: g.currentLevel,
  targetScore: g.targetScore,
  targetLevel: g.targetLevel,
  targetDate: ymd(g.targetDate),
  purpose: g.purpose,
  studyDays: g.studyDays,
  minutesPerDay: g.minutesPerDay,
  preferredSlot: g.preferredSlot,
});

pathRouter.get(
  '/goal',
  handler(async (req) => {
    const g = await prisma.learningGoal.findFirst({ where: { userId: me(req).id, isActive: true } });
    return g ? toGoal(g) : null;
  })
);

/** Đặt mục tiêu mới: giữ lịch sử (bản cũ is_active=false) và sinh lại lộ trình */
pathRouter.put(
  '/goal',
  handler(async (req) => {
    const userId = me(req).id;
    const body = parse(goalInput, req.body);
    const placement = body.placementAttemptId ? await latestPlacement(userId, body.examType, body.placementAttemptId) : null;
    if (body.placementAttemptId && !placement) throw notFound('Kết quả bài đầu vào');
    if (placement) body.currentLevel = body.examType === 'VSTEP' ? (placement.level ?? String(placement.score)) : String(placement.score);
    const seed: PathSeed | null = placement ? { source: 'PLACEMENT', parts: placement.parts, weakParts: placement.weakParts } : body.selfAssessment ? selfSeed(body.examType, body.selfAssessment) : null;
    if (!placement && body.selfAssessment && !body.currentLevel) body.currentLevel = selfLevel(body.examType, body.selfAssessment);
    const goal = await prisma.$transaction(async (tx) => {
      await tx.learningGoal.updateMany({ where: { userId, isActive: true }, data: { isActive: false } });
      const g = await tx.learningGoal.create({
        data: {
          userId,
          examType: body.examType,
          currentLevel: body.currentLevel ?? null,
          targetScore: body.targetScore ?? null,
          targetLevel: body.targetLevel ?? null,
          targetDate: body.targetDate ? new Date(`${body.targetDate}T00:00:00.000Z`) : null,
          purpose: body.purpose ?? null,
          studyDays: body.studyDays,
          minutesPerDay: body.minutesPerDay,
          preferredSlot: body.preferredSlot ?? null,
        },
      });
      await generatePath(tx, userId, g.id, body.examType, seed);
      const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { settings: true } });
      await tx.user.update({ where: { id: userId }, data: { settings: { ...((u.settings ?? {}) as object), dailyGoalMinutes: body.minutesPerDay, ...(body.selfAssessment ? { selfAssessment: body.selfAssessment } : {}) } as Prisma.InputJsonObject } });
      return g;
    });
    return { goal: toGoal(goal), path: await pathOf(userId), plan: planOf(goal) };
  })
);

/** Nguồn sắp thứ tự lộ trình: bài xếp lớp (máy chủ chấm) hoặc tự đánh giá lúc onboarding */
type PathSeed = { source: 'PLACEMENT' | 'SELF'; parts: { part: string; pct: number }[]; weakParts: string[] };
type SelfRating = { Listening: number; Reading: number; Writing?: number; Speaking?: number };

/** Tự đánh giá 1–5 → % "đúng" giả định theo phần: Nghe cho Part 1–4 / VSTEP Nghe; Đọc cho Part 5–7 / VSTEP Đọc.
 *  Part 1–2 / Part 5 dễ hơn (+10%) để cùng mức tự đánh giá thì phần khó (Part 3–4, 6–7) được luyện trước. */
export function selfSeed(exam: ExamType, r: SelfRating): PathSeed {
  const base = (v: number) => v * 20 - 10; // 1→10% … 5→90%
  const parts =
    exam === 'TOEIC'
      ? [
          ['PART_1', r.Listening, 10], ['PART_2', r.Listening, 5], ['PART_3', r.Listening, 0], ['PART_4', r.Listening, 0],
          ['PART_5', r.Reading, 10], ['PART_6', r.Reading, 5], ['PART_7', r.Reading, 0],
        ]
      : [['VSTEP_LISTENING', r.Listening, 0], ['VSTEP_READING', r.Reading, 0]];
  const list = parts.map(([part, v, bonus]) => ({ part: part as string, pct: Math.min(95, base(v as number) + (bonus as number)) }));
  return { source: 'SELF', parts: list, weakParts: [...list].sort((a, b) => a.pct - b.pct).map((p) => p.part) };
}

/** Trình độ ước lượng từ tự đánh giá (chỉ để hiển thị / làm mốc tới khi có đề full) */
export function selfLevel(exam: ExamType, r: SelfRating): string {
  const vals = [r.Listening, r.Reading, r.Writing, r.Speaking].filter((v): v is number => typeof v === 'number');
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (exam === 'VSTEP') return avg < 1.75 ? 'A2' : avg < 3 ? 'B1' : avg < 4.25 ? 'B2' : 'C1';
  // TOEIC: Nghe + Đọc quyết định điểm (mỗi kỹ năng 5–495) — 1→~250 … 5→~850
  const lr = (r.Listening + r.Reading) / 2;
  return String(Math.round((100 + lr * 150) / 5) * 5);
}

/** Kế hoạch về đích lúc đặt mục tiêu: tổng giờ cần + phút/buổi cần để kịp ngày thi (null khi thiếu ngày thi / điểm) */
function planOf(g: Prisma.LearningGoalGetPayload<object>) {
  const exam = g.examType === 'VSTEP' ? 'VSTEP' : 'TOEIC';
  const target = exam === 'TOEIC' ? g.targetScore ?? null : g.targetLevel ? VSTEP_MIN[g.targetLevel] ?? null : null;
  const start = levelToScore(exam, g.currentLevel);
  if (target === null || start === null) return null;
  const hours = studyHoursNeeded(exam, start, target);
  if (!g.targetDate) return { hours, neededPerDay: null, status: null, suggestDate: null, reachableScore: null, studyDays: null, cap: null };
  const today = vnDateStr();
  const p = goalPlan({ exam, base: g.minutesPerDay, start, measured: null, target, studyDays: g.studyDays, startDate: today, today, targetDate: g.targetDate.toISOString().slice(0, 10), doneMinutes: 0 });
  return { hours, neededPerDay: p.neededPerDay, status: p.status, suggestDate: p.suggestDate, reachableScore: p.reachableScore, studyDays: p.studyDaysLeft, cap: p.cap };
}

type ItemSeed = { phase: 1 | 2 | 3; title: string; itemType: PathItemType; refId?: string; refConfig?: Prisma.InputJsonValue; skill?: SkillType; durationMin: number };

/** Lộ trình theo quy tắc: Chặng 1 nền tảng · Chặng 2 luyện từng phần · Chặng 3 thi thử. Nội dung lấy từ dữ liệu đã PUBLISHED. */
export async function generatePath(tx: Prisma.TransactionClient, userId: string, goalId: string, examType: ExamType, placement?: PathSeed | null) {
  // % đúng theo phần ở bài đầu vào (chưa có → 60 = trung tính): phần yếu luyện trước
  const pctOf = (fe: string) => placement?.parts.find((p) => p.part === fe)?.pct ?? 60;
  const reasonOf = (fe: string) => (!placement?.parts.find((p) => p.part === fe) ? {} : placement.source === 'SELF' ? { reason: 'Ưu tiên theo phần tự đánh giá' } : { reason: `Bài đầu vào: đúng ${pctOf(fe)}%` });
  const [course, vocab, allTests] = await Promise.all([
    tx.course.findFirst({
      // khoá đúng kỳ thi (TOEIC / VSTEP) của lớp học viên đang học — 3 bài đầu; chưa vào lớp nào thì lộ trình không có bài học khoá
      where: { status: 'PUBLISHED', deletedAt: null, track: examType, classes: { some: { deletedAt: null, isArchived: false, classMemberClasss: { some: { studentId: userId, status: 'ACTIVE' } } } } },
      orderBy: [{ trackOrder: 'asc' }, { createdAt: 'asc' }],
      include: { courseSectionCourses: { orderBy: { orderIndex: 'asc' }, include: { lessonSections: { where: { status: 'PUBLISHED', deletedAt: null }, orderBy: { orderIndex: 'asc' }, take: 3 } } } },
    }),
    tx.vocabTopic.findMany({ where: { deletedAt: null, OR: [{ examType }, { examType: null }] }, orderBy: { orderIndex: 'asc' }, take: 2 }),
    tx.mockTest.findMany({ where: { examType, status: 'PUBLISHED', deletedAt: null, kind: 'FULL', year: { not: null } }, select: { id: true, slug: true, title: true, kind: true, durationMin: true, isFree: true } }),
  ]);
  const tests = pickRealTests(allTests);
  const lessons = (course?.courseSectionCourses ?? []).flatMap((s) => s.lessonSections).slice(0, 3);
  const toeic = examType === 'TOEIC';
  const items: ItemSeed[] = [];
  const isListen = (p: string) => /PART_[1-4]|LISTENING/.test(p);
  const partLabel = (p: string) => p.replace('PART_', 'Part ').replace('VSTEP_LISTENING', 'Listening').replace('VSTEP_READING', 'Reading');
  const skillOf = (p: string): SkillType => (p === 'PART_5' ? 'GRAMMAR' : isListen(p) ? 'LISTENING' : 'READING');

  // ---- "Học trước, luyện sau": hướng dẫn cách làm (đọc xong bấm hoàn thành) + chủ điểm ngữ pháp (làm 10 câu) trước khi luyện Part ----
  const guide = (skill: 'L' | 'R', phase: 1 | 2): ItemSeed => {
    const g = GUIDES[examType][skill];
    return { phase, title: `Học cách làm: ${g.title}`, itemType: 'LESSON', refConfig: { guide: g.slug, link: `/${examType.toLowerCase()}?bai=${g.slug}`, manual: true }, skill: skill === 'L' ? 'LISTENING' : 'READING', durationMin: g.min };
  };
  const slugs = [...new Set([...GRAMMAR_BASE[examType], ...Object.values(GRAMMAR_FOR_PART)])];
  const topics = await tx.grammarTopic.findMany({ where: { slug: { in: slugs }, status: 'PUBLISHED', deletedAt: null, tagId: { not: null } }, select: { slug: true, title: true, tagId: true } });
  const abil = await tx.userAbility.findMany({ where: { userId, tagId: { in: topics.map((t) => t.tagId!) } }, select: { tagId: true, totalCount: true } });
  const usedGrammar = new Set<string>();
  const grammar = (slug: string | undefined, phase: 1 | 2, why?: string): ItemSeed | null => {
    const t = slug && !usedGrammar.has(slug) ? topics.find((x) => x.slug === slug) : undefined;
    if (!t) return null;
    usedGrammar.add(slug!);
    const base = abil.find((a) => a.tagId === t.tagId)?.totalCount ?? 0;
    return { phase, title: `Học ngữ pháp: ${t.title}`, itemType: 'GRAMMAR', refConfig: { slug: t.slug, tagId: t.tagId!, baseTotal: base, questions: 10, ...(why ? { reason: why } : {}) }, skill: 'GRAMMAR', durationMin: 15 };
  };
  const push = (...xs: (ItemSeed | null)[]) => xs.forEach((x) => x && items.push(x));

  // CHẶNG 1 — Nền tảng: bài học khoá (học viên trong lớp) · hướng dẫn cách làm 2 kỹ năng (kỹ năng yếu trước) · ngữ pháp nền · flashcard · luyện nhẹ phần yếu nhất
  lessons.forEach((l) => items.push({ phase: 1, title: l.title, itemType: 'LESSON', refId: l.id, refConfig: { courseSlug: course!.slug }, skill: l.skill ?? undefined, durationMin: l.durationMin }));
  const p1 = placement?.weakParts[0] ?? (toeic ? 'PART_5' : 'VSTEP_READING');
  const first: 'L' | 'R' = isListen(p1) ? 'L' : 'R';
  push(guide(first, 1));
  push(...GRAMMAR_BASE[examType].map((g) => grammar(g, 1)));
  if (vocab[0]) items.push({ phase: 1, title: `Flashcard: ${vocab[0].name}`, itemType: 'VOCAB', refId: vocab[0].id, skill: 'VOCABULARY', durationMin: 10 });
  push(grammar(GRAMMAR_FOR_PART[p1], 1, `Chuẩn bị cho ${partLabel(p1)}`));
  items.push({ phase: 1, title: `Luyện ${partLabel(p1)} — 10 câu`, itemType: 'PRACTICE', refConfig: { parts: [p1], questions: 10, ...reasonOf(p1) }, skill: skillOf(p1), durationMin: 10 });

  // CHẶNG 2 — Chuyên sâu: từng phần còn lại (yếu trước) · mỗi phần: học (hướng dẫn kỹ năng lần đầu gặp / ngữ pháp liên quan) rồi luyện 15 câu
  const all = toeic ? ['PART_1', 'PART_2', 'PART_3', 'PART_4', 'PART_5', 'PART_6', 'PART_7'] : ['VSTEP_LISTENING', 'VSTEP_READING'];
  // TOEIC: 6 Part còn lại · VSTEP chỉ 2 kỹ năng → luyện lại cả kỹ năng đã luyện ở chặng 1
  const phase2Parts = all.filter((p) => !toeic || p !== p1).sort((a, b) => pctOf(a) - pctOf(b));
  const seenSkill = new Set<'L' | 'R'>([first]);
  for (const p of phase2Parts) {
    const sk: 'L' | 'R' = isListen(p) ? 'L' : 'R';
    if (!seenSkill.has(sk)) (seenSkill.add(sk), push(guide(sk, 2)));
    push(grammar(GRAMMAR_FOR_PART[p], 2, `Chuẩn bị cho ${partLabel(p)}`));
    items.push({ phase: 2, title: `Luyện ${partLabel(p)} — 15 câu`, itemType: 'PRACTICE', refConfig: { parts: [p], questions: 15, ...reasonOf(p) }, skill: skillOf(p), durationMin: 15 });
  }
  items.push({ phase: 2, title: 'Ôn tập lỗi sai', itemType: 'REVIEW', skill: undefined, durationMin: 10 });
  if (vocab[1]) items.push({ phase: 2, title: `Flashcard: ${vocab[1].name}`, itemType: 'VOCAB', refId: vocab[1].id, skill: 'VOCABULARY', durationMin: 10 });

  // CHẶNG 3 — Thực chiến: đề thật trong ngân hàng đề (dễ → khó), xen ôn lỗi sai
  tests.forEach((t, i) => {
    items.push({ phase: 3, title: `${t.title}${t.kind === 'FULL' ? ' (Full)' : ''}`, itemType: 'MOCK_TEST', refId: t.id, refConfig: { slug: t.slug }, durationMin: t.durationMin });
    if (i < tests.length - 1) items.push({ phase: 3, title: 'Xem lại lỗi sai của đề vừa làm', itemType: 'REVIEW', refConfig: { link: '/app/mistakes' }, durationMin: 15 });
  });
  items.push({ phase: 3, title: 'Phân tích lỗi & luyện điểm yếu', itemType: 'REVIEW', refConfig: { link: '/app/drills' }, durationMin: 30 });

  await tx.learningPath.updateMany({ where: { userId, isActive: true }, data: { isActive: false } });
  const prev = await tx.learningPath.count({ where: { userId } });
  const path = await tx.learningPath.create({
    data: {
      userId,
      goalId,
      examType,
      version: prev + 1,
      generatedBy: placement?.source === 'PLACEMENT' ? 'PLACEMENT' : placement ? 'SELF' : 'ALGORITHM',
      replannedAt: new Date(),
      milestones: MILESTONES as unknown as Prisma.InputJsonValue,
    },
  });
  const counters = { 1: 0, 2: 0, 3: 0 };
  await tx.learningPathItem.createMany({
    data: items.map((it, idx) => ({
      pathId: path.id,
      phase: it.phase,
      title: it.title.slice(0, 160),
      itemType: it.itemType,
      refId: it.refId,
      refConfig: it.refConfig,
      skill: it.skill,
      durationMin: it.durationMin,
      orderIndex: ++counters[it.phase],
      status: idx === 0 ? 'AVAILABLE' : 'LOCKED',
    })),
  });
}

/** Hướng dẫn cách làm theo kỹ năng (trang /toeic?bai=… · /vstep?bai=…, nội dung ở frontend skillGuides.ts) */
const GUIDES: Record<ExamType, Record<'L' | 'R', { slug: string; title: string; min: number }>> = {
  TOEIC: { L: { slug: 'on-ky-nang-listening', title: 'Listening TOEIC (Part 1–4)', min: 8 }, R: { slug: 'on-ky-nang-reading', title: 'Reading TOEIC (Part 5–7)', min: 8 } },
  VSTEP: { L: { slug: 'on-ky-nang-nghe', title: 'Nghe VSTEP', min: 8 }, R: { slug: 'on-ky-nang-doc', title: 'Đọc VSTEP', min: 8 } },
} as Record<ExamType, Record<'L' | 'R', { slug: string; title: string; min: number }>>;
/** Ngữ pháp nền của chặng 1 (chủ điểm có nhiều câu luyện trong ngân hàng) */
const GRAMMAR_BASE: Record<string, string[]> = {
  TOEIC: ['tu-loai-trong-toeic-parts-of-speech', 'thi-hien-tai-don'],
  VSTEP: ['thi-hien-tai-don', 'hien-tai-hoan-thanh'],
};
/** Ngữ pháp cần trước khi luyện từng phần */
const GRAMMAR_FOR_PART: Record<string, string> = {
  PART_1: 'thi-hien-tai-tiep-dien-present-continuous',
  PART_5: 'gioi-tu-prepositions',
  PART_6: 'menh-de-tinh-tu',
  PART_7: 'cau-truc-cau-so-sanh-comparison',
  VSTEP_READING: 'menh-de-tinh-tu',
  VSTEP_LISTENING: 'cau-truc-cau-so-sanh-comparison',
};

/** 3 đề thật cho chặng thực chiến: đề miễn phí trước; bộ cơ bản (Pass TOEIC) trước bộ nâng cao; trong bộ theo số đề */
function pickRealTests<T extends { slug: string; isFree: boolean }>(tests: T[]) {
  const series = (s: string) => (/^pass-/.test(s) ? 0 : /vol-1/.test(s) ? 1 : /vol-2/.test(s) ? 2 : 3);
  const num = (s: string) => Number(s.match(/(\d+)$/)?.[1] ?? 999);
  return [...tests].sort((a, b) => Number(b.isFree) - Number(a.isFree) || series(a.slug) - series(b.slug) || num(a.slug) - num(b.slug)).slice(0, 3);
}

const MILESTONES = [
  { phase: 1, title: 'Chặng 1 — Nền tảng', subtitle: 'Tuần 1–4', weeksLabel: '4 tuần', description: 'Củng cố ngữ pháp cốt lõi, từ vựng thông dụng và làm quen cấu trúc đề.' },
  { phase: 2, title: 'Chặng 2 — Chuyên sâu', subtitle: 'Tuần 5–9', weeksLabel: '5 tuần', description: 'Luyện chiến thuật từng phần thi, ôn lỗi sai và mở rộng vốn từ.' },
  { phase: 3, title: 'Chặng 3 — Thực chiến', subtitle: 'Tuần 10–12', weeksLabel: '3 tuần', description: 'Thi thử đề đầy đủ, phân tích điểm yếu và tinh chỉnh trước ngày thi.' },
];

function linkOf(it: LearningPathItem): string {
  const cfg = (it.refConfig ?? {}) as { courseSlug?: string; parts?: string[]; slug?: string; link?: string; questions?: number };
  switch (it.itemType) {
    case 'LESSON':
      return cfg.link ?? `/app/courses/${cfg.courseSlug ?? ''}/lessons/${it.refId}`;
    case 'PRACTICE':
      return `/app/practice/session/${cfg.parts?.[0] ?? 'PART_5'}`;
    case 'MOCK_TEST':
      return `/app/mock-tests/${cfg.slug ?? it.refId}`;
    case 'VOCAB':
      return it.refId ? `/app/vocabulary/flashcards/${it.refId}` : '/app/vocabulary';
    case 'GRAMMAR':
      return `/app/grammar/${cfg.slug ?? ''}`;
    default:
      return cfg.link ?? '/app/review';
  }
}

/** Lý do mục có mặt / được bỏ qua (bài đầu vào, điều chỉnh tuần) */
function noteOf(it: LearningPathItem): string | undefined {
  const c = (it.refConfig ?? {}) as { reason?: string; skippedReason?: string; pct?: number; autoDone?: string };
  if (c.skippedReason === 'MASTERED') return 'Bỏ qua — đã thành thạo';
  if (c.autoDone === 'NO_MISTAKES') return 'Tự hoàn thành vì bạn chưa có câu sai nào để ôn (đã luyện ≥ 30 câu) — bấm Làm lại để ôn thẻ đến hạn';
  if (c.reason === 'WEAK') return 'Thêm vì tuần qua phần này còn yếu';
  if (c.reason === 'WEAK_GRAMMAR') return `Thêm vì chủ điểm này mới đúng ${c.pct ?? 0}% — làm thêm 10 câu trong trang ngữ pháp`;
  if (c.reason === 'NEXT_ROUND') return c.pct != null ? `Vòng luyện mới theo điểm yếu gần đây (đang đúng ${c.pct}%)` : 'Vòng luyện mới theo điểm yếu gần đây';
  return c.reason;
}

/** Học xong chặng được gì (hiện ở đầu mỗi chặng) */
const REWARD: Record<number, string> = {
  1: 'Mở khoá Chặng 2 — Chuyên sâu · hệ thống đo lại phần yếu từ bài bạn đã làm để xếp thứ tự luyện Chặng 2',
  2: 'Mở khoá Chặng 3 — Thực chiến · được làm đề thi thử có chấm điểm quy đổi và phân tích lỗi',
  3: 'Hoàn thành lộ trình · hệ thống tự thêm vòng luyện mới theo điểm yếu gần nhất để bạn không bị hết bài',
};

/** Tên mục luyện: Part đã có mục luyện ở trước (vd chặng 1 rồi chặng 2) → ghi rõ "lần 2" để không tưởng là trùng */
function titlesOf(items: LearningPathItem[]) {
  const seen = new Map<string, number>();
  return new Map(
    items.map((i) => {
      const part = i.itemType === 'PRACTICE' ? ((i.refConfig ?? {}) as { parts?: string[] }).parts?.[0] : undefined;
      if (!part || /^Vòng \d|^Củng cố/.test(i.title)) return [i.id, i.title];
      const n = (seen.get(part) ?? 0) + 1;
      seen.set(part, n);
      return [i.id, n > 1 ? i.title.replace(/^Luyện /, `Luyện lần ${n}: `) : i.title];
    })
  );
}

/** Thống kê học từ khi bắt đầu lộ trình: ngày thứ mấy / tổng ngày, số từ, số câu, bài học, đề thi, phút học */
async function pathStats(userId: string, examType: ExamType, start: Date, targetDate: Date | null) {
  const day0 = new Date(`${vnDateStr(start)}T00:00:00.000Z`);
  const today = new Date(`${vnDateStr()}T00:00:00.000Z`);
  const dayIdx = Math.floor((today.getTime() - day0.getTime()) / 86400_000) + 1;
  const totalDays = targetDate ? Math.max(dayIdx, Math.floor((targetDate.getTime() - day0.getTime()) / 86400_000) + 1) : null;
  const [act, words, mastered, totalWords, mocks, acc] = await Promise.all([
    prisma.dailyActivity.aggregate({ where: { userId, activityDate: { gte: day0 } }, _sum: { minutes: true, questionsAnswered: true, lessonsCompleted: true, cardsReviewed: true }, _count: { _all: true } }),
    prisma.srsCard.count({ where: { userId, wordId: { not: null }, status: { not: 'NEW' } } }),
    prisma.srsCard.count({ where: { userId, wordId: { not: null }, OR: [{ status: 'MASTERED' }, { intervalDays: { gte: 21 } }] } }),
    prisma.word.count({ where: { topic: { deletedAt: null, OR: [{ examType }, { examType: null }] } } }),
    prisma.examAttempt.count({ where: { userId, testId: { not: null }, submittedAt: { gte: start } } }),
    prisma.$queryRaw<{ n: number; c: number }[]>`
      SELECT count(*)::int AS n, count(*) FILTER (WHERE a.is_correct)::int AS c
      FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id
      WHERE e.user_id = ${userId}::uuid AND a.is_correct IS NOT NULL AND a.answered_at >= ${start}`,
  ]);
  const activeDays = await prisma.dailyActivity.count({ where: { userId, activityDate: { gte: day0 }, minutes: { gt: 0 } } });
  return {
    day: dayIdx,
    totalDays,
    activeDays,
    minutes: act._sum.minutes ?? 0,
    questions: act._sum.questionsAnswered ?? 0,
    correctPct: acc[0]?.n ? Math.round((acc[0].c / acc[0].n) * 100) : null,
    lessons: act._sum.lessonsCompleted ?? 0,
    cardsReviewed: act._sum.cardsReviewed ?? 0,
    wordsLearned: words,
    wordsMastered: mastered,
    wordsTotal: totalWords,
    mockTests: mocks,
  };
}

const SKILL_LABEL: Record<string, string> = { LISTENING: 'Listening', READING: 'Reading', WRITING: 'Writing', SPEAKING: 'Speaking', VOCABULARY: 'Vocabulary', GRAMMAR: 'Grammar' };

/** Milestone[] / PathItem[] theo hợp đồng frontend */
async function pathOf(userId: string) {
  // mục lộ trình tự hoàn thành theo dữ liệu học thật (bài học, số câu luyện, ôn thẻ…)
  await syncPathProgress(userId).catch(() => undefined);
  await replanPath(userId).catch(() => undefined);
  // học hết lộ trình → tự thêm vòng luyện tiếp theo theo điểm yếu gần đây
  await extendPath(userId).catch(() => undefined);
  const path = await prisma.learningPath.findFirst({ where: { userId, isActive: true }, include: { learningPathItemPaths: { orderBy: [{ phase: 'asc' }, { orderIndex: 'asc' }] }, goal: true } });
  if (!path) return null;
  const weeks = phaseWeeks(path.goal, path.createdAt);
  // bài học của khoá ngoài lớp học viên đang học (lộ trình sinh trước khi đổi lớp) → ẩn
  const mine = new Set(
    (await prisma.classMember.findMany({ where: { studentId: userId, status: 'ACTIVE', class: { deletedAt: null, isArchived: false, courseId: { not: null } } }, select: { class: { select: { course: { select: { slug: true } } } } } })).map((m) => m.class.course!.slug)
  );
  const items = path.learningPathItemPaths.filter((i) => {
    const slug = (i.refConfig as { courseSlug?: string } | null)?.courseSlug;
    return i.itemType !== 'LESSON' || !slug || mine.has(slug);
  });
  const firstOpen = items.find((i) => i.status !== 'COMPLETED');
  // mốc tính tiến độ của mục đang học = lúc xong mục liền trước (giống syncPathProgress)
  const since = items.filter((i) => i.status === 'COMPLETED' && i.completedAt).reduce((a, i) => (i.completedAt! > a ? i.completedAt! : a), path.createdAt);
  const [curProgress, stats] = await Promise.all([
    firstOpen ? itemProgress(userId, firstOpen, since, path.createdAt).catch(() => null) : null,
    pathStats(userId, path.examType, path.createdAt, path.goal?.targetDate ?? null),
  ]);
  const titles = titlesOf(items);
  const ms = (path.milestones as { phase: number; title: string; subtitle: string; description: string; weeksLabel: string }[]).map((raw) => {
    const m = weeks ? { ...raw, ...weeks[raw.phase - 1] } : raw;
    const its = items.filter((i) => i.phase === m.phase);
    const done = its.filter((i) => i.status === 'COMPLETED').length;
    const status = its.length && done === its.length ? 'DONE' : its.some((i) => i.id === firstOpen?.id) ? 'CURRENT' : 'LOCKED';
    return {
      id: `${path.id}-m${m.phase}`,
      phase: m.phase as 1 | 2 | 3,
      title: m.title,
      subtitle: m.subtitle,
      description: m.description,
      weeks: m.weeksLabel,
      reward: REWARD[m.phase],
      status,
      progress: its.length ? Math.round((done / its.length) * 100) : 0,
      items: its.map((i) => ({
        id: i.id,
        title: titles.get(i.id) ?? i.title,
        type: (i.itemType === 'GRAMMAR' ? 'LESSON' : i.itemType) as 'LESSON' | 'PRACTICE' | 'MOCK_TEST' | 'REVIEW' | 'VOCAB',
        durationMin: i.durationMin,
        status: i.status === 'COMPLETED' ? 'DONE' : i.id === firstOpen?.id ? 'CURRENT' : 'LOCKED',
        link: linkOf(i),
        note: noteOf(i),
        progress: i.id === firstOpen?.id ? curProgress ?? undefined : undefined,
        // bài hướng dẫn đọc: không đo được → học viên tự bấm "Đã học xong"
        manual: (i.refConfig as { manual?: boolean } | null)?.manual || undefined,
        completedAt: i.completedAt?.toISOString(),
        skill: i.skill ? SKILL_LABEL[i.skill] : i.itemType === 'REVIEW' ? 'Review' : i.itemType === 'MOCK_TEST' ? 'Full' : undefined,
      })),
    };
  });
  const total = items.length;
  const done = items.filter((i) => i.status === 'COMPLETED').length;
  return {
    id: path.id,
    examType: path.examType,
    version: path.version,
    generatedBy: path.generatedBy,
    replan: path.replanNotes ? { at: path.replannedAt?.toISOString() ?? null, notes: path.replanNotes as string[] } : null,
    progress: total ? Math.round((done / total) * 100) : 0,
    stats,
    milestones: ms };
}

pathRouter.get(
  '/path',
  handler(async (req) => pathOf(me(req).id))
);

/** Đánh dấu hoàn thành nhiệm vụ; mở nhiệm vụ kế tiếp */
pathRouter.post(
  '/path/items/:id/complete',
  handler(async (req) => {
    const userId = me(req).id;
    const item = await prisma.learningPathItem.findUnique({ where: { id: pid(req) }, include: { path: true } });
    if (!item || item.path.userId !== userId) throw notFound('Nhiệm vụ');
    await prisma.$transaction(async (tx) => {
      await tx.learningPathItem.update({ where: { id: item.id }, data: { status: 'COMPLETED', completedAt: new Date() } });
      await refreshPathMeta(tx, item.pathId);
    });
    return pathOf(userId);
  })
);

/**
 * Số tuần của 3 chặng theo mục tiêu (thay mốc cố định "Tuần 1–4 / 5–9 / 10–12"):
 *  có ngày thi → số tuần từ lúc tạo lộ trình tới ngày thi; chưa có → số giờ cần học ÷ giờ học mỗi tuần; thiếu cả hai → mốc mặc định.
 */
function phaseWeeks(goal: Prisma.LearningGoalGetPayload<object> | null, start: Date) {
  if (!goal) return null;
  const exam = goal.examType === 'VSTEP' ? 'VSTEP' : 'TOEIC';
  let total: number | null = null;
  if (goal.targetDate) total = Math.ceil((goal.targetDate.getTime() - start.getTime()) / (7 * 86400_000));
  else {
    const target = exam === 'TOEIC' ? goal.targetScore ?? null : goal.targetLevel ? VSTEP_MIN[goal.targetLevel] ?? null : null;
    const from = levelToScore(exam, goal.currentLevel);
    const perWeek = (goal.minutesPerDay * Math.max(1, goal.studyDays.length)) / 60;
    if (target !== null && from !== null && perWeek > 0) total = Math.ceil(studyHoursNeeded(exam, from, target) / perWeek);
  }
  if (total === null || !Number.isFinite(total)) return null;
  total = Math.min(104, Math.max(3, total));
  const [a, b, c] = splitWeeks(total);
  const span = (x: number, y: number) => (x === y ? `Tuần ${x}` : `Tuần ${x}–${y}`);
  const exam_ = goal.targetDate ? ` · thi ${goal.targetDate.toISOString().slice(8, 10)}/${goal.targetDate.toISOString().slice(5, 7)}` : '';
  return [
    { subtitle: span(1, a), weeksLabel: `${a} tuần` },
    { subtitle: span(a + 1, a + b), weeksLabel: `${b} tuần` },
    { subtitle: span(a + b + 1, a + b + c) + exam_, weeksLabel: `${c} tuần` },
  ];
}
