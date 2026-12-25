/**
 * Lộ trình tự tiến: mục lộ trình tự hoàn thành theo dữ liệu học THẬT (không cần học viên bấm "xong").
 * Tính lại khi đọc lộ trình / kế hoạch hôm nay (idempotent — gọi nhiều lần cho cùng kết quả, dữ liệu cũ tự đúng ở lần đọc đầu).
 *   LESSON / GRAMMAR: bài học đã hoàn thành; GRAMMAR theo chủ điểm (refConfig.tagId): làm thêm ≥ 10 câu của chủ điểm
 *   PRACTICE:         số câu ĐÃ TRẢ LỜI (khác nhau) của các Part trong mục, sau mốc mục trước ≥ số câu yêu cầu
 *   VOCAB:            số thẻ khác nhau của bộ từ đã ôn kể từ khi tạo lộ trình ≥ min(20, số từ của bộ) — đủ 1 phiên flashcard
 *   REVIEW:           số lần ôn thẻ lỗi sai + số lỗi đã gỡ (sau mốc mục trước) ≥ 5 (chặng 3: 10); hết lỗi sai mà đã luyện ≥ 30 câu → xong
 *   MOCK_TEST:        attempts.ts đánh dấu khi nộp đề
 */
import type { LearningPathItem } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { feToParts, type Tx } from './learner.shared';

/** Mở mục chưa xong đầu tiên + tính lại % hoàn thành của lộ trình */
export async function refreshPathMeta(tx: Tx, pathId: string) {
  const all = await tx.learningPathItem.findMany({ where: { pathId }, orderBy: [{ phase: 'asc' }, { orderIndex: 'asc' }], select: { id: true, status: true } });
  const first = all.find((a) => a.status !== 'COMPLETED');
  if (first && first.status === 'LOCKED') await tx.learningPathItem.update({ where: { id: first.id }, data: { status: 'AVAILABLE' } });
  const pct = all.length ? Math.round((all.filter((a) => a.status === 'COMPLETED').length / all.length) * 10000) / 100 : 0;
  await tx.learningPath.update({ where: { id: pathId }, data: { progressPct: pct } });
}

const partsOf = (parts: string[] | undefined) =>
  (parts ?? []).flatMap((p) => {
    try {
      return feToParts(p) as string[];
    } catch {
      return [];
    }
  });

/** Thời điểm đạt sự kiện thứ n (theo thời gian) — null nếu chưa đủ n */
const nth = (times: Date[], n: number) => (times.length >= n ? times[n - 1] : null);

/**
 * Duyệt mục theo thứ tự lộ trình; mục chỉ tính hoạt động SAU mốc hoàn thành của mục trước (cùng 30 câu luyện không hoàn thành
 * nhiều mục PRACTICE một lúc). Mốc hoàn thành = lúc đạt đủ ngưỡng (câu thứ N), nên mục kế dùng phần dư thật.
 * Dừng ở mục chưa xong đầu tiên hoặc MOCK_TEST (do nộp đề đánh dấu).
 */
export async function syncPathProgress(userId: string) {
  const path = await prisma.learningPath.findFirst({
    where: { userId, isActive: true },
    include: { learningPathItemPaths: { orderBy: [{ phase: 'asc' }, { orderIndex: 'asc' }] } },
  });
  if (!path) return;
  let since = path.createdAt;
  const done: { id: string; at: Date; auto?: string; cfg: object }[] = [];
  for (const it of path.learningPathItemPaths) {
    if (it.status === 'COMPLETED') {
      if (it.completedAt && it.completedAt > since) since = it.completedAt;
      continue;
    }
    if (it.itemType === 'MOCK_TEST') break;
    const hit = await doneAt(userId, it, since, path.createdAt);
    if (!hit) break;
    const at = hit instanceof Date ? hit : hit.at;
    done.push({ id: it.id, at, auto: hit instanceof Date ? undefined : hit.auto, cfg: (it.refConfig ?? {}) as object });
    if (at > since) since = at;
  }
  if (!done.length) return;
  await prisma.$transaction(async (tx) => {
    for (const d of done)
      await tx.learningPathItem.updateMany({ where: { id: d.id, status: { not: 'COMPLETED' } }, data: { status: 'COMPLETED', completedAt: d.at, ...(d.auto ? { refConfig: { ...d.cfg, autoDone: d.auto } } : {}) } });
    await refreshPathMeta(tx, path.id);
  });
}

/** Số từ phải ôn của mục flashcard lộ trình (1 phiên = 20 thẻ) */
export const vocabNeed = (wordsCount: number | null | undefined) => Math.max(1, Math.min(20, wordsCount || 20));

/** Mốc hoàn thành của mục (null = chưa xong); auto = lý do tự hoàn thành không qua đủ ngưỡng */
async function doneAt(userId: string, it: LearningPathItem, since: Date, pathStart: Date): Promise<Date | { at: Date; auto: string } | null> {
  const cfg = (it.refConfig ?? {}) as { parts?: string[]; questions?: number; tagId?: string; baseTotal?: number };
  switch (it.itemType) {
    case 'GRAMMAR':
      if (cfg.tagId) {
        // trang ngữ pháp chấm qua /practice/check (không tạo attempt) → đo bằng số câu tích luỹ của chủ điểm
        const ab = await prisma.userAbility.findUnique({ where: { userId_tagId: { userId, tagId: cfg.tagId } }, select: { totalCount: true, updatedAt: true } });
        return ab && ab.totalCount >= (cfg.baseTotal ?? 0) + (cfg.questions ?? 10) ? ab.updatedAt : null;
      }
    // falls through — mục GRAMMAR cũ trỏ tới bài học
    case 'LESSON': {
      if (!it.refId) return null;
      const lp = await prisma.lessonProgress.findFirst({ where: { userId, lessonId: it.refId, status: 'COMPLETED' }, select: { completedAt: true, updatedAt: true } });
      return lp ? (lp.completedAt ?? lp.updatedAt) : null;
    }
    case 'PRACTICE': {
      const parts = partsOf(cfg.parts);
      if (!parts.length) return null;
      // lần trả lời ĐẦU của mỗi câu (khác nhau) sau mốc, theo thời gian
      const rows = await prisma.$queryRaw<{ t: Date }[]>`
        SELECT min(a.answered_at) AS t
        FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
        WHERE e.user_id = ${userId}::uuid AND q.part::text = ANY(${parts}::text[])
          AND (a.selected IS NOT NULL OR a.text_answer IS NOT NULL OR a.audio_url IS NOT NULL)
          AND a.answered_at > ${since}
        GROUP BY a.question_id ORDER BY t`;
      return nth(rows.map((r) => r.t), cfg.questions ?? 15);
    }
    case 'VOCAB': {
      if (!it.refId) return null;
      const topic = await prisma.vocabTopic.findUnique({ where: { id: it.refId }, select: { wordsCount: true } });
      // từ vựng không dùng chung giữa các bộ → đếm từ đầu lộ trình
      const rows = await prisma.$queryRaw<{ t: Date }[]>`
        SELECT min(l.created_at) AS t
        FROM srs_review_logs l JOIN srs_cards c ON c.id = l.card_id JOIN words w ON w.id = c.word_id
        WHERE l.user_id = ${userId}::uuid AND l.created_at >= ${pathStart} AND w.topic_id = ${it.refId}::uuid
        GROUP BY c.id ORDER BY t`;
      return nth(rows.map((r) => r.t), vocabNeed(topic?.wordsCount));
    }
    case 'REVIEW': {
      const need = it.phase >= 3 ? 10 : 5;
      const [logs, resolved] = await Promise.all([
        prisma.srsReviewLog.findMany({ where: { userId, createdAt: { gt: since }, card: { mistakeId: { not: null } } }, select: { createdAt: true }, orderBy: { createdAt: 'asc' }, take: need }),
        prisma.mistakeEntry.findMany({ where: { userId, isResolved: true, resolvedAt: { gt: since }, OR: [{ resolvedBy: null }, { resolvedBy: { not: 'USER' } }] }, select: { resolvedAt: true }, orderBy: { resolvedAt: 'asc' }, take: need }),
      ]);
      const hit = nth([...logs.map((l) => l.createdAt), ...resolved.map((r) => r.resolvedAt!)].sort((a, b) => a.getTime() - b.getTime()), need);
      if (hit) return hit;
      // hết lỗi sai để ôn mà đã luyện ≥ 30 câu sau mốc → xong (không kẹt)
      const open = await prisma.mistakeEntry.count({ where: { userId, isResolved: false } });
      if (open) return null;
      const [{ n }] = await prisma.$queryRaw<{ n: bigint }[]>`
        SELECT count(DISTINCT a.question_id) AS n FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id
        WHERE e.user_id = ${userId}::uuid AND a.answered_at > ${since}
          AND (a.selected IS NOT NULL OR a.text_answer IS NOT NULL OR a.audio_url IS NOT NULL)`;
      return Number(n) >= 30 ? { at: new Date(), auto: 'NO_MISTAKES' } : null;
    }
    default:
      return null;
  }
}

/**
 * Tiến độ của mục đang học (cùng cách đếm với doneAt) — để học viên thấy "còn bao nhiêu nữa thì xong".
 * since = mốc xong của mục trước (giống syncPathProgress).
 */
export async function itemProgress(userId: string, it: LearningPathItem, since: Date, pathStart: Date): Promise<{ done: number; need: number; unit: string } | null> {
  const cfg = (it.refConfig ?? {}) as { parts?: string[]; questions?: number; tagId?: string; baseTotal?: number };
  switch (it.itemType) {
    case 'PRACTICE': {
      const parts = partsOf(cfg.parts);
      if (!parts.length) return null;
      const [{ n }] = await prisma.$queryRaw<{ n: bigint }[]>`
        SELECT count(DISTINCT a.question_id) AS n
        FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
        WHERE e.user_id = ${userId}::uuid AND q.part::text = ANY(${parts}::text[])
          AND (a.selected IS NOT NULL OR a.text_answer IS NOT NULL OR a.audio_url IS NOT NULL)
          AND a.answered_at > ${since}`;
      const need = cfg.questions ?? 15;
      return { done: Math.min(need, Number(n)), need, unit: 'câu' };
    }
    case 'VOCAB': {
      if (!it.refId) return null;
      const topic = await prisma.vocabTopic.findUnique({ where: { id: it.refId }, select: { wordsCount: true } });
      const [{ n }] = await prisma.$queryRaw<{ n: bigint }[]>`
        SELECT count(DISTINCT c.id) AS n
        FROM srs_review_logs l JOIN srs_cards c ON c.id = l.card_id JOIN words w ON w.id = c.word_id
        WHERE l.user_id = ${userId}::uuid AND l.created_at >= ${pathStart} AND w.topic_id = ${it.refId}::uuid`;
      const need = vocabNeed(topic?.wordsCount);
      return { done: Math.min(need, Number(n)), need, unit: 'thẻ' };
    }
    case 'REVIEW': {
      const need = it.phase >= 3 ? 10 : 5;
      const [logs, resolved] = await Promise.all([
        prisma.srsReviewLog.count({ where: { userId, createdAt: { gt: since }, card: { mistakeId: { not: null } } } }),
        prisma.mistakeEntry.count({ where: { userId, isResolved: true, resolvedAt: { gt: since }, OR: [{ resolvedBy: null }, { resolvedBy: { not: 'USER' } }] } }),
      ]);
      return { done: Math.min(need, logs + resolved), need, unit: 'lượt ôn lỗi sai' };
    }
    case 'GRAMMAR': {
      if (!cfg.tagId) return null;
      const ab = await prisma.userAbility.findUnique({ where: { userId_tagId: { userId, tagId: cfg.tagId } }, select: { totalCount: true } });
      const need = cfg.questions ?? 10;
      return { done: Math.max(0, Math.min(need, (ab?.totalCount ?? 0) - (cfg.baseTotal ?? 0))), need, unit: 'câu' };
    }
    default:
      return null;
  }
}

// ---------------- Điều chỉnh lộ trình hằng tuần theo mức thành thạo ----------------
export const REPLAN_EVERY_MS = 7 * 24 * 3600_000;
const MASTERED_PCT = 85;
const MASTERED_MIN_N = 20;
const WEAK_PCT = 60;
const WEAK_MIN_N = 10;

/** Tỉ lệ đúng theo phần (mã frontend) 14 ngày gần nhất — câu trắc nghiệm có trả lời */
async function partMastery(userId: string, since: Date) {
  const rows = await prisma.$queryRaw<{ part: string; n: number; c: number }[]>`
    SELECT q.part::text AS part, count(*)::int AS n, count(*) FILTER (WHERE a.is_correct)::int AS c
    FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
    WHERE e.user_id = ${userId}::uuid AND a.is_correct IS NOT NULL AND a.selected IS NOT NULL AND a.answered_at >= ${since}
    GROUP BY q.part`;
  const m = new Map<string, { n: number; c: number }>();
  for (const r of rows) {
    const fe = r.part.startsWith('VSTEP_L') ? 'VSTEP_LISTENING' : r.part.startsWith('VSTEP_R') ? 'VSTEP_READING' : r.part.replace('TOEIC_P', 'PART_');
    const e = m.get(fe) ?? { n: 0, c: 0 };
    e.n += r.n;
    e.c += r.c;
    m.set(fe, e);
  }
  return new Map([...m].map(([k, v]) => [k, { n: v.n, pct: Math.round((v.c / v.n) * 100) }]));
}

/**
 * Mỗi 7 ngày (tính lúc đọc lộ trình): theo tỉ lệ đúng 14 ngày qua của từng phần
 *  - mục luyện phần ĐÃ THÀNH THẠO (≥ 85%, ≥ 20 câu) chưa làm → đánh dấu xong (bỏ qua, ghi lý do)
 *  - mục luyện chưa làm trong mỗi chặng → sắp phần yếu lên trước
 *  - phần YẾU (< 60%, ≥ 10 câu) không còn mục luyện nào đang chờ → thêm mục "Củng cố" vào chặng hiện tại
 * Ghi learning_paths.replanned_at + replan_notes (hiện ở trang lộ trình). Idempotent trong tuần.
 */
export async function replanPath(userId: string, now = new Date()) {
  const path = await prisma.learningPath.findFirst({
    where: { userId, isActive: true },
    include: { learningPathItemPaths: { orderBy: [{ phase: 'asc' }, { orderIndex: 'asc' }] } },
  });
  if (!path) return null;
  if (now.getTime() - (path.replannedAt ?? path.createdAt).getTime() < REPLAN_EVERY_MS) return null;
  // chỉ các phần thuộc kỳ thi của lộ trình (bài VSTEP ở lớp không được chen vào lộ trình TOEIC và ngược lại)
  const family = path.examType === 'VSTEP' ? 'VSTEP_' : 'PART_';
  const mastery = new Map([...(await partMastery(userId, new Date(now.getTime() - 14 * 24 * 3600_000)))].filter(([p]) => p.startsWith(family)));
  const partOf = (it: LearningPathItem) => ((it.refConfig ?? {}) as { parts?: string[] }).parts?.[0];
  const pctOf = (it: LearningPathItem) => mastery.get(partOf(it) ?? '')?.pct ?? WEAK_PCT;
  const notes: string[] = [];
  const items = path.learningPathItemPaths;
  const open = items.filter((i) => i.status !== 'COMPLETED');
  const label = (p: string) => p.replace('PART_', 'Part ').replace('VSTEP_LISTENING', 'Listening').replace('VSTEP_READING', 'Reading');

  let claimed = false;
  await prisma.$transaction(async (tx) => {
    // nhận lượt điều chỉnh nguyên tử: /path và /today gọi song song → chỉ 1 yêu cầu được điều chỉnh
    claimed = (await tx.$executeRaw`UPDATE learning_paths SET replanned_at = ${now} WHERE id = ${path.id}::uuid AND COALESCE(replanned_at, created_at) < ${new Date(now.getTime() - REPLAN_EVERY_MS)}`) > 0;
    if (!claimed) return;
    // 1) bỏ qua mục luyện phần đã thành thạo
    const mastered = open.filter((i) => {
      const m = mastery.get(partOf(i) ?? '');
      return i.itemType === 'PRACTICE' && !!m && m.n >= MASTERED_MIN_N && m.pct >= MASTERED_PCT;
    });
    for (const i of mastered) {
      await tx.learningPathItem.update({ where: { id: i.id }, data: { status: 'COMPLETED', completedAt: now, refConfig: { ...((i.refConfig ?? {}) as object), skippedReason: 'MASTERED' } } });
      notes.push(`Bỏ qua "${i.title}" — ${label(partOf(i)!)} đã đúng ${mastery.get(partOf(i)!)!.pct}% (14 ngày)`);
    }
    const skipped = new Set(mastered.map((i) => i.id));
    // 2) sắp lại mục luyện chưa làm trong từng chặng: phần yếu trước (giữ nguyên vị trí các mục khác loại)
    for (const phase of [1, 2, 3]) {
      const inPhase = items.filter((i) => i.phase === phase);
      const slots = inPhase.filter((i) => i.itemType === 'PRACTICE' && i.status !== 'COMPLETED' && !skipped.has(i.id));
      if (slots.length < 2) continue;
      const sorted = [...slots].sort((a, b) => pctOf(a) - pctOf(b));
      if (sorted.every((s, k) => s.id === slots[k].id)) continue;
      const idx = slots.map((s) => s.orderIndex);
      // đổi chỗ qua chỉ số tạm (unique path_id, phase, order_index)
      for (const [k, s] of sorted.entries()) await tx.learningPathItem.update({ where: { id: s.id }, data: { orderIndex: 1000 + k } });
      for (const [k, s] of sorted.entries()) await tx.learningPathItem.update({ where: { id: s.id }, data: { orderIndex: idx[k] } });
      notes.push(`Chặng ${phase}: ưu tiên ${label(partOf(sorted[0])!)} (đúng ${pctOf(sorted[0])}%) lên trước`);
    }
    // 3) phần yếu không còn mục luyện đang chờ → thêm mục củng cố vào chặng hiện tại
    const current = open.find((i) => !skipped.has(i.id))?.phase ?? 3;
    const pending = new Set(open.filter((i) => i.itemType === 'PRACTICE' && !skipped.has(i.id)).map(partOf));
    const weak = [...mastery].filter(([p, m]) => m.n >= WEAK_MIN_N && m.pct < WEAK_PCT && !pending.has(p)).sort((a, b) => a[1].pct - b[1].pct)[0];
    // 4) chủ điểm ngữ pháp yếu (≥ 8 câu, < 70%) chưa có mục ôn đang chờ → thêm mục "Ôn ngữ pháp" vào chặng hiện tại
    const pendingTags = open.filter((i) => i.itemType === 'GRAMMAR').map((i) => ((i.refConfig ?? {}) as { tagId?: string }).tagId).filter((x): x is string => !!x);
    const g = pendingTags.length ? null : await weakestGrammar(userId);
    if (g) {
      const max = Math.max(0, ...items.filter((i) => i.phase === current).map((i) => i.orderIndex));
      await tx.learningPathItem.create({ data: { pathId: path.id, phase: current, orderIndex: max + (weak ? 2 : 1), ...grammarItem(g, 'WEAK_GRAMMAR'), status: 'LOCKED' } });
      notes.push(`Thêm "Ôn ngữ pháp: ${g.title}" — đúng ${g.c}/${g.t} câu (< 70%)`);
    }
    if (weak) {
      const [part, m] = weak;
      const max = Math.max(0, ...items.filter((i) => i.phase === current).map((i) => i.orderIndex));
      await tx.learningPathItem.create({
        data: { pathId: path.id, phase: current, orderIndex: max + 1, title: `Củng cố ${label(part)} — 15 câu`, itemType: 'PRACTICE', refConfig: { parts: [part], questions: 15, reason: 'WEAK' }, skill: /PART_[1-4]|LISTENING/.test(part) ? 'LISTENING' : 'READING', durationMin: 15, status: 'LOCKED' },
      });
      notes.push(`Thêm "Củng cố ${label(part)}" — tuần qua đúng ${m.pct}% (< ${WEAK_PCT}%)`);
    }
    await tx.learningPath.update({ where: { id: path.id }, data: { replannedAt: now, replanNotes: notes } });
    await refreshPathMeta(tx, path.id);
  });
  return claimed ? notes : null;
}

// ---------------- Thời lượng chặng theo mục tiêu ----------------
/** Tổng số tuần → số tuần của 3 chặng (≈ 35% / 40% / 25%), mỗi chặng ≥ 1 tuần */
export function splitWeeks(total: number): [number, number, number] {
  const t = Math.max(3, Math.round(total));
  const a = Math.max(1, Math.round(t * 0.35));
  const c = Math.max(1, Math.round(t * 0.25));
  return [a, Math.max(1, t - a - c), c];
}

// ---------------- Điểm ngữ pháp yếu ----------------
const GRAMMAR_WEAK = 0.7;
const GRAMMAR_MIN_N = 8;
/** Chủ điểm ngữ pháp yếu nhất (user_abilities, ≥ 8 câu, < 70% đúng) — null nếu chưa có */
export async function weakestGrammar(userId: string, exclude: string[] = []) {
  const [g] = await prisma.$queryRaw<{ slug: string; title: string; tag: string; c: number; t: number }[]>`
    SELECT g.slug, g.title, a.tag_id::text AS tag, a.correct_count AS c, a.total_count AS t
    FROM user_abilities a JOIN grammar_topics g ON g.tag_id = a.tag_id AND g.status = 'PUBLISHED' AND g.deleted_at IS NULL
    WHERE a.user_id = ${userId}::uuid AND a.total_count >= ${GRAMMAR_MIN_N} AND NOT (a.tag_id::text = ANY(${exclude}::text[]))
    ORDER BY (a.correct_count + 1)::float / (a.total_count + 2) ASC, a.total_count DESC LIMIT 1`;
  return g && g.c / g.t < GRAMMAR_WEAK ? g : null;
}
/** Mục ôn ngữ pháp: xong khi làm thêm ≥ 10 câu của chủ điểm (mốc = tổng số câu lúc tạo mục) */
export const grammarItem = (g: { slug: string; title: string; tag: string; c: number; t: number }, reason: string) => ({
  title: `Ôn ngữ pháp: ${g.title}`.slice(0, 160),
  itemType: 'GRAMMAR' as const,
  refConfig: { slug: g.slug, tagId: g.tag, baseTotal: g.t, questions: 10, reason, pct: Math.round((g.c / g.t) * 100) },
  skill: 'GRAMMAR' as const,
  durationMin: 15,
});

// ---------------- Vòng luyện tiếp theo ----------------
/**
 * Lộ trình đã xong hết → thêm "vòng tiếp theo" vào chặng 3 (không để học viên hết việc):
 * 2 phần yếu nhất 30 ngày qua (20 câu) · chủ điểm ngữ pháp yếu nhất · 1 đề thi thử chưa làm · ôn lỗi sai.
 * Khoá advisory theo lộ trình → /path và /today gọi song song chỉ thêm 1 vòng.
 */
export async function extendPath(userId: string) {
  const path = await prisma.learningPath.findFirst({ where: { userId, isActive: true }, select: { id: true, examType: true } });
  if (!path) return null;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${path.id}))`;
    const items = await tx.learningPathItem.findMany({ where: { pathId: path.id }, select: { status: true, phase: true, orderIndex: true, refConfig: true } });
    if (!items.length || items.some((i) => i.status !== 'COMPLETED')) return null;
    const round = 1 + Math.max(0, ...items.map((i) => Number((i.refConfig as { round?: number } | null)?.round ?? 0)));
    const toeic = path.examType === 'TOEIC';
    const family = toeic ? 'PART_' : 'VSTEP_';
    // thứ tự mặc định khi chưa có dữ liệu: phần nhiều câu / nặng điểm trước (sort ổn định giữ thứ tự này)
    const all = toeic ? ['PART_5', 'PART_7', 'PART_3', 'PART_4', 'PART_6', 'PART_2', 'PART_1'] : ['VSTEP_READING', 'VSTEP_LISTENING'];
    const m = await partMastery(userId, new Date(Date.now() - 30 * 24 * 3600_000));
    const parts = all.sort((a, b) => (m.get(a)?.pct ?? 101) - (m.get(b)?.pct ?? 101)).slice(0, toeic ? 2 : 2);
    const label = (p: string) => p.replace('PART_', 'Part ').replace('VSTEP_LISTENING', 'Listening').replace('VSTEP_READING', 'Reading');
    const tag = { round, reason: 'NEXT_ROUND' };
    const seeds: { title: string; itemType: 'PRACTICE' | 'GRAMMAR' | 'MOCK_TEST' | 'REVIEW'; refId?: string; refConfig: object; skill?: 'LISTENING' | 'READING' | 'GRAMMAR'; durationMin: number }[] = parts
      .filter((p) => p.startsWith(family))
      .map((p) => ({ title: `Vòng ${round + 1}: Luyện ${label(p)} — 20 câu`, itemType: 'PRACTICE', refConfig: { parts: [p], questions: 20, ...tag, ...(m.get(p) ? { pct: m.get(p)!.pct } : {}) }, skill: /PART_[1-4]|LISTENING/.test(p) ? 'LISTENING' : 'READING', durationMin: 20 }));
    const g = await weakestGrammar(userId);
    if (g) {
      const gi = grammarItem(g, 'NEXT_ROUND');
      seeds.push({ ...gi, title: `Vòng ${round + 1}: ${gi.title}`.slice(0, 160), refConfig: { ...gi.refConfig, round } });
    }
    const test = await tx.mockTest.findFirst({
      where: { examType: path.examType, status: 'PUBLISHED', deletedAt: null, kind: { in: ['FULL', 'MINI'] }, examAttemptTests: { none: { userId } } },
      orderBy: [{ isFree: 'desc' }, { createdAt: 'asc' }],
    });
    if (test) seeds.push({ title: `Vòng ${round + 1}: ${test.title}${test.kind === 'FULL' ? ' (Full)' : ''}`.slice(0, 160), itemType: 'MOCK_TEST', refId: test.id, refConfig: { slug: test.slug, ...tag }, durationMin: test.durationMin });
    seeds.push({ title: `Vòng ${round + 1}: Ôn lỗi sai & thẻ đến hạn`, itemType: 'REVIEW', refConfig: { ...tag }, durationMin: 15 });
    const max = Math.max(0, ...items.filter((i) => i.phase === 3).map((i) => i.orderIndex));
    await tx.learningPathItem.createMany({
      data: seeds.map((s, k) => ({ pathId: path.id, phase: 3, orderIndex: max + 1 + k, title: s.title, itemType: s.itemType, refId: s.refId, refConfig: s.refConfig as never, skill: s.skill, durationMin: s.durationMin, status: k === 0 ? 'AVAILABLE' : 'LOCKED' })),
    });
    await refreshPathMeta(tx, path.id);
    return seeds.length;
  });
}
