/**
 * Lộ trình tự tiến: mục lộ trình tự hoàn thành theo dữ liệu học THẬT (không cần học viên bấm "xong").
 * Tính lại khi đọc lộ trình / kế hoạch hôm nay (idempotent — gọi nhiều lần cho cùng kết quả, dữ liệu cũ tự đúng ở lần đọc đầu).
 *   LESSON / GRAMMAR: bài học đã hoàn thành
 *   PRACTICE:         số câu ĐÃ TRẢ LỜI (khác nhau) của các Part trong mục, sau mốc mục trước ≥ số câu yêu cầu
 *   VOCAB:            số thẻ khác nhau của bộ từ đã ôn kể từ khi tạo lộ trình ≥ min(10, số từ của bộ)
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
  const done: { id: string; at: Date }[] = [];
  for (const it of path.learningPathItemPaths) {
    if (it.status === 'COMPLETED') {
      if (it.completedAt && it.completedAt > since) since = it.completedAt;
      continue;
    }
    if (it.itemType === 'MOCK_TEST') break;
    const at = await doneAt(userId, it, since, path.createdAt);
    if (!at) break;
    done.push({ id: it.id, at });
    if (at > since) since = at;
  }
  if (!done.length) return;
  await prisma.$transaction(async (tx) => {
    for (const d of done) await tx.learningPathItem.updateMany({ where: { id: d.id, status: { not: 'COMPLETED' } }, data: { status: 'COMPLETED', completedAt: d.at } });
    await refreshPathMeta(tx, path.id);
  });
}

/** Mốc hoàn thành của mục (null = chưa xong) */
async function doneAt(userId: string, it: LearningPathItem, since: Date, pathStart: Date): Promise<Date | null> {
  const cfg = (it.refConfig ?? {}) as { parts?: string[]; questions?: number };
  switch (it.itemType) {
    case 'LESSON':
    case 'GRAMMAR': {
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
      return nth(rows.map((r) => r.t), Math.max(1, Math.min(10, topic?.wordsCount || 10)));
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
      return Number(n) >= 30 ? new Date() : null;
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
