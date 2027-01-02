/**
 * Phần dùng chung của module learner: mapper câu hỏi/đề theo hợp đồng frontend (IQuestion, IMockTest),
 * quy đổi điểm, SM-2, ngày giờ VN, cộng XP/streak, cập nhật daily_activities.
 */
import type { ExamPart, ExamType, Passage, Prisma, PrismaClient, Question, SkillType } from '@prisma/client';
import { fromSm2, fsrsReview, gradeFromQuality, type FsrsCard } from '@toeic-vstep/shared';
import { prisma } from '../../lib/prisma';
import { badRequest, notFound } from '../../core/http';
import { realTranscript, scriptOf } from './listening-script';
import { findEvidence } from '../catalog/evidence';
import { VI_ONLY_PREFIX } from './reading-types';
import { nextStreak } from './motivation';
import { difficultyFromB } from '../admin/question-difficulty';

export type Tx = Prisma.TransactionClient | PrismaClient;

// ---------------- Phiên bản câu hỏi ----------------
/**
 * Hiệu đính đáp án: lỗi sai mà đáp án học viên đã chọn nay CHÍNH LÀ đáp án đúng → gỡ khỏi sổ lỗi sai (không bắt ôn câu mình làm đúng).
 * Gọi trong transaction sửa câu khi correctAnswer đổi.
 */
export async function resolveMistakesForNewKey(tx: Pick<Tx, 'mistakeEntry' | 'srsCard'>, questionId: string, oldKey: string, newKey: string | null | undefined) {
  if (!newKey || newKey.toUpperCase() === oldKey.toUpperCase()) return 0;
  // chấm so không phân biệt hoa thường → khớp cả hai dạng đã lưu
  const variants = [...new Set([newKey, newKey.toUpperCase(), newKey.toLowerCase()])];
  const hit = await tx.mistakeEntry.findMany({ where: { questionId, isResolved: false, OR: variants.map((k) => ({ lastWrongAnswer: { path: ['keys'], array_contains: [k] } })) }, select: { id: true } });
  if (!hit.length) return 0;
  const ids = hit.map((h) => h.id);
  await tx.mistakeEntry.updateMany({ where: { id: { in: ids } }, data: { isResolved: true, resolvedAt: new Date(), resolvedBy: 'KEY_FIX' } });
  // thẻ ôn của lỗi đã gỡ không còn đến hạn (khớp luồng gỡ tay)
  await tx.srsCard.updateMany({ where: { mistakeId: { in: ids } }, data: { status: 'MASTERED' } });
  return hit.length;
}
// ---------------- Thẻ ôn đến hạn ----------------
/** Điều kiện "thẻ đến hạn" DUY NHẤT (Ôn tập, Tổng quan, Tiến độ, Kế hoạch hôm nay, giáo viên): bỏ thẻ tạm dừng + thẻ của lỗi sai đã gỡ */
/** Học trước tối đa 20 phút (như Anki): thẻ vừa bấm Quên (hẹn 10 phút) tính là đến hạn luôn — khớp cửa sổ 20 phút của POST /review */
export const SRS_LEARN_AHEAD_MS = 20 * 60_000;
export const srsDueWhere = (userId: string, now = new Date()) =>
  ({ userId, status: { not: 'SUSPENDED' }, nextReviewAt: { lte: new Date(now.getTime() + SRS_LEARN_AHEAD_MS) }, OR: [{ mistakeId: null }, { mistake: { isResolved: false } }] }) satisfies Prisma.SrsCardWhereInput;

// ---------------- Sổ lỗi sai ----------------
/** Làm lại đúng cách nhau ≥ 20 giờ mới tính lần mới (đúng 2 lần liền trong 1 phiên chưa chứng tỏ đã nhớ) */
export const MISTAKE_RETRY_GAP_MS = 20 * 3600_000;
/** Số lần làm lại đúng (cách ngày) để tự gỡ khỏi sổ */
export const MISTAKE_RETRY_TO_RESOLVE = 2;

/**
 * Kết quả một lượt nộp lên sổ lỗi sai — gộp thành vài câu SQL (trước: 2 truy vấn / câu sai):
 *  - câu sai: thêm / cập nhật lỗi (reset chuỗi làm lại đúng), thẻ ôn về đầu
 *  - câu đúng của lỗi đang mở: +1 lần làm lại đúng (cách ≥ 20 giờ); đủ 2 → tự gỡ (RETRY), thẻ ôn MASTERED
 */
export async function applyMistakeOutcomes(
  tx: Tx,
  userId: string,
  attemptId: string,
  source: string,
  wrong: { questionId: string; selected: string; cause: string; tagId: string | null }[],
  correctIds: string[],
  now: Date
) {
  if (wrong.length) {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO mistake_entries (user_id, question_id, last_wrong_answer, source, last_attempt_id, cause, tag_id, first_wrong_at, last_wrong_at, updated_at)
      -- tag_id có thể toàn NULL (đề import chưa gắn tag) → Prisma suy ra int[]; đi qua text[] rồi ép uuid
      SELECT ${userId}::uuid, v.qid, jsonb_build_object('keys', jsonb_build_array(v.sel)), ${source}, ${attemptId}::uuid, v.cause::mistake_cause, v.tag::uuid, ${now}, ${now}, now()
      FROM unnest(${wrong.map((w) => w.questionId)}::uuid[], ${wrong.map((w) => w.selected)}::text[], ${wrong.map((w) => w.cause)}::text[], ${wrong.map((w) => w.tagId)}::text[]) AS v(qid, sel, cause, tag)
      ON CONFLICT (user_id, question_id) DO UPDATE SET
        last_wrong_answer = EXCLUDED.last_wrong_answer, wrong_count = LEAST(mistake_entries.wrong_count + 1, 32000),
        last_attempt_id = EXCLUDED.last_attempt_id, last_wrong_at = EXCLUDED.last_wrong_at,
        is_resolved = false, resolved_at = NULL, resolved_by = NULL, correct_streak = 0, last_correct_at = NULL, updated_at = now()
      RETURNING id::text AS id`;
    await tx.$executeRaw`
      INSERT INTO srs_cards (user_id, mistake_id, status, next_review_at, updated_at)
      SELECT ${userId}::uuid, m, 'NEW'::srs_status, ${now}, now() FROM unnest(${rows.map((r) => r.id)}::uuid[]) AS m
      ON CONFLICT (user_id, mistake_id) DO UPDATE SET status = 'LEARNING'::srs_status, repetitions = 0, interval_days = 0, next_review_at = EXCLUDED.next_review_at, updated_at = now()`;
  }
  if (!correctIds.length) return 0;
  const ids = await tx.mistakeEntry.findMany({ where: { userId, isResolved: false, questionId: { in: correctIds } }, select: { id: true } });
  return recordMistakeRetry(tx, userId, ids.map((m) => m.id), true, now);
}

/**
 * Một lần làm lại câu trong sổ lỗi sai (lượt nộp bài / phiên ôn / luyện lỗi sai):
 *  đúng → +1 (chỉ khi cách lần đúng trước ≥ 20 giờ), đủ 2 → tự gỡ (RETRY) + thẻ ôn MASTERED; sai → về 0.
 * Trả số lỗi vừa được gỡ.
 */
export async function recordMistakeRetry(tx: Tx, userId: string, mistakeIds: string[], ok: boolean, now = new Date()) {
  if (!mistakeIds.length) return 0;
  if (!ok) {
    await tx.mistakeEntry.updateMany({ where: { id: { in: mistakeIds }, userId, isResolved: false }, data: { correctStreak: 0, lastCorrectAt: null } });
    return 0;
  }
  const gapFrom = new Date(now.getTime() - MISTAKE_RETRY_GAP_MS);
  const done = await tx.$queryRaw<{ id: string; is_resolved: boolean }[]>`
    UPDATE mistake_entries SET
      correct_streak = correct_streak + 1, last_correct_at = ${now}, updated_at = now(),
      is_resolved = (correct_streak + 1 >= ${MISTAKE_RETRY_TO_RESOLVE}),
      resolved_at = CASE WHEN correct_streak + 1 >= ${MISTAKE_RETRY_TO_RESOLVE} THEN ${now}::timestamptz ELSE NULL END,
      resolved_by = CASE WHEN correct_streak + 1 >= ${MISTAKE_RETRY_TO_RESOLVE} THEN 'RETRY' ELSE NULL END
    WHERE user_id = ${userId}::uuid AND is_resolved = false AND id = ANY(${mistakeIds}::uuid[])
      AND (last_correct_at IS NULL OR last_correct_at < ${gapFrom})
    RETURNING id::text AS id, is_resolved`;
  const resolved = done.filter((d) => d.is_resolved).map((d) => d.id);
  if (resolved.length) await tx.srsCard.updateMany({ where: { mistakeId: { in: resolved } }, data: { status: 'MASTERED' } });
  return resolved.length;
}

type QSnap = { stem?: string; options?: Prisma.JsonValue; correctAnswer?: Prisma.JsonValue; explanationMd?: string | null };
/**
 * Nội dung câu theo phiên bản lượt làm đã chốt (question_order[].version). Câu đã sửa sau đó (version tăng)
 * → lấy snapshot question_versions của đúng phiên bản đó (đề, đáp án, giải thích lúc học viên làm).
 */
export async function asOfVersions<Q extends Question>(order: { questionId: string; version: number }[], qs: Q[], db: Pick<Tx, 'questionVersion'> = prisma): Promise<Q[]> {
  const cur = new Map(qs.map((q) => [q.id, q.version]));
  const stale = order.filter((o) => cur.has(o.questionId) && cur.get(o.questionId) !== o.version);
  if (!stale.length) return qs;
  const snaps = await db.questionVersion.findMany({ where: { OR: stale.map((o) => ({ questionId: o.questionId, version: o.version })) } });
  const sm = new Map(snaps.map((s) => [s.questionId, s.snapshot as QSnap]));
  return qs.map((q) => {
    const s = sm.get(q.id);
    if (!s) return q;
    return {
      ...q,
      stem: s.stem ?? q.stem,
      options: 'options' in s ? (s.options as Q['options']) : q.options,
      correctAnswer: 'correctAnswer' in s ? (s.correctAnswer as Q['correctAnswer']) : q.correctAnswer,
      explanationMd: 'explanationMd' in s ? (s.explanationMd ?? null) : q.explanationMd,
    };
  });
}

// ---------------- Part: DB enum ↔ id frontend ----------------
/** TOEIC_P5 → PART_5 · VSTEP_L1..3 → VSTEP_LISTENING · VSTEP_R* → VSTEP_READING · VSTEP_W* → VSTEP_WRITING · VSTEP_S* → VSTEP_SPEAKING */
export function partToFe(p: ExamPart): string {
  if (p.startsWith('TOEIC_P')) return `PART_${p.slice(7)}`;
  if (p.startsWith('VSTEP_L')) return 'VSTEP_LISTENING';
  if (p.startsWith('VSTEP_R')) return 'VSTEP_READING';
  if (p.startsWith('VSTEP_W')) return 'VSTEP_WRITING';
  return 'VSTEP_SPEAKING';
}

/** Id phần của frontend → danh sách ExamPart trong DB */
export function feToParts(id: string): ExamPart[] {
  const m = id.match(/^PART_([1-7])$/);
  if (m) return [`TOEIC_P${m[1]}` as ExamPart];
  if (/^TOEIC_P[1-7]$/.test(id) || /^VSTEP_[LRWS]\d$/.test(id)) return [id as ExamPart];
  const map: Record<string, ExamPart[]> = {
    VSTEP_LISTENING: ['VSTEP_L1', 'VSTEP_L2', 'VSTEP_L3'],
    VSTEP_READING: ['VSTEP_R1', 'VSTEP_R2', 'VSTEP_R3', 'VSTEP_R4'],
    VSTEP_WRITING: ['VSTEP_W1', 'VSTEP_W2'],
    VSTEP_SPEAKING: ['VSTEP_S1', 'VSTEP_S2', 'VSTEP_S3'],
  };
  if (map[id]) return map[id];
  throw badRequest(`Phần thi không hợp lệ: ${id}`);
}

export const PART_NAME: Record<string, string> = {
  PART_1: 'Part 1 · Mô tả tranh',
  PART_2: 'Part 2 · Hỏi – Đáp',
  PART_3: 'Part 3 · Hội thoại ngắn',
  PART_4: 'Part 4 · Bài nói ngắn',
  PART_5: 'Part 5 · Hoàn thành câu',
  PART_6: 'Part 6 · Hoàn thành đoạn văn',
  PART_7: 'Part 7 · Đọc hiểu',
  VSTEP_LISTENING: 'Listening',
  VSTEP_READING: 'Reading',
  VSTEP_WRITING: 'Writing',
  VSTEP_SPEAKING: 'Speaking',
};

export const isListeningPart = (p: ExamPart) => /^TOEIC_P[1-4]$/.test(p) || p.startsWith('VSTEP_L');
export const isObjective = (q: Pick<Question, 'type'>) => q.type !== 'ESSAY' && q.type !== 'SPEAKING_RESPONSE';

// ---------------- Mapper IQuestion ----------------
type QWithPassage = Question & { passage?: Passage | null };

/** Đáp án đúng trong DB: {keys:["B"]} | {text:[...]} | "B" → key/chuỗi */
export function correctKeyOf(q: Pick<Question, 'correctAnswer'>): string {
  const c = q.correctAnswer as unknown;
  if (!c) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return String(c[0] ?? '');
  const o = c as { keys?: string[]; key?: string; text?: string[] | string };
  if (o.keys?.length) return o.keys.join(',');
  if (o.key) return o.key;
  if (Array.isArray(o.text)) return o.text.join(' | ');
  return o.text ?? '';
}

export function selectedKeyOf(sel: unknown): string | undefined {
  if (!sel) return undefined;
  if (typeof sel === 'string') return sel;
  const o = sel as { keys?: string[]; key?: string; text?: string };
  if (o.keys?.length) return o.keys.join(',');
  return o.key ?? o.text ?? undefined;
}

/** Độ khó 1–5 suy từ tham số IRT b (−4…4) */
const difficultyOf = (b: Prisma.Decimal | number) => difficultyFromB(b);

/**
 * Câu chưa có lời giải (TOEIC P7 / VSTEP Reading, Listening …): câu then chốt trong bài đọc / transcript (catalog/evidence.ts).
 * Không áp dụng đoạn chỉ có bản dịch tiếng Việt và câu không phải trắc nghiệm 1 đáp án.
 */
function evidenceOf(q: QWithPassage) {
  if (q.explanationMd && q.explanationMd.trim().length >= 20) return null;
  if (q.type !== 'SINGLE_CHOICE' && q.type !== 'TRUE_FALSE_NOT_GIVEN') return null;
  const p = q.passage;
  const listening = isListeningPart(q.part);
  const text = listening ? realTranscript((q as { transcript?: string | null }).transcript ?? p?.transcript) : p?.contentMd && !p.contentMd.startsWith(VI_ONLY_PREFIX) ? p.contentMd : null;
  const key = correctKeyOf(q);
  if (!text || typeof key !== 'string') return null;
  const options = ((q.options as { key: string; text: string }[] | null) ?? []).map((o) => ({ key: o.key, text: o.text ?? '' }));
  try {
    return findEvidence({ text, stem: q.stem, options, correctKey: key });
  } catch {
    return null;
  }
}

/**
 * IQuestion (packages/shared). `withKey=false` khi đang làm bài: ẩn đáp án, giải thích, bản dịch.
 */
export function toIQuestion(q: QWithPassage, withKey: boolean) {
  const p = q.passage;
  return {
    id: q.id,
    examType: q.examType,
    type: q.type,
    skillType: q.skill,
    partOrSkill: partToFe(q.part),
    level: q.level ?? '',
    stem: q.stem,
    options: ((q.options as { key: string; text: string }[] | null) ?? []).map((o) => ({ key: o.key, text: o.text })),
    correctAnswer: withKey ? (q.type === 'SINGLE_CHOICE' || q.type === 'TRUE_FALSE_NOT_GIVEN' ? { key: correctKeyOf(q) } : correctKeyOf(q)) : '',
    explanation: withKey ? q.explanationMd : null,
    evidence: withKey ? evidenceOf(q) : undefined,
    translationVi: withKey ? q.translationVi : undefined,
    // Script nghe theo từng câu trong audio — chỉ khi đã có đáp án (xem lại bài / phản hồi luyện tập)
    script: withKey && isListeningPart(q.part) ? scriptOf(q) : undefined,
    difficulty: difficultyOf(q.irtB),
    tags: q.tagIds,
    audioUrl: q.audioUrl ?? undefined,
    imageUrl: q.imageUrl ?? undefined,
    taskConfig: q.taskConfig ?? undefined,
    passageId: q.passageId,
    orderInPassage: q.orderInPassage ?? undefined,
    passage: p
      ? {
          id: p.id,
          examType: p.examType ?? q.examType,
          partOrSkill: p.part ? partToFe(p.part) : partToFe(q.part),
          title: p.title,
          content: p.contentMd ?? '',
          transcript: withKey ? (realTranscript(p.transcript) ?? undefined) : undefined,
          // P1/P2 không có passage nên media nằm trên câu hỏi; P3/P4 media nằm ở passage
          audioUrl: p.audioUrl ?? q.audioUrl ?? null,
          imageUrl: p.imageUrl ?? q.imageUrl ?? null,
        }
      : q.audioUrl || q.imageUrl
        ? { id: `q-${q.id}`, examType: q.examType, partOrSkill: partToFe(q.part), title: null, content: '', audioUrl: q.audioUrl, imageUrl: q.imageUrl }
        : null,
  };
}

/** IMockTest: chia section theo Part, giữ thứ tự `ids`. */
export function toIMockTest(
  meta: { id: string; slug: string; title: string; examType: ExamType; durationMinutes: number; targetLevel?: string | null },
  ids: string[],
  questions: QWithPassage[],
  withKey: boolean,
  sectionMinutes?: Record<string, number>
) {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const sections: { id: string; name: string; skillType: SkillType; durationMins?: number | null; orderIndex: number; questions: ReturnType<typeof toIQuestion>[] }[] = [];
  for (const id of ids) {
    const q = byId.get(id);
    if (!q) continue;
    const part = partToFe(q.part);
    let sec = sections.find((s) => s.id.endsWith(`-${part}`));
    if (!sec) {
      sec = { id: `${meta.id}-${part}`, name: PART_NAME[part] ?? part, skillType: q.skill, durationMins: sectionMinutes?.[part] ?? null, orderIndex: sections.length + 1, questions: [] };
      sections.push(sec);
    }
    sec.questions.push(toIQuestion(q, withKey));
  }
  return { ...meta, totalQuestions: sections.reduce((a, s) => a + s.questions.length, 0), sections };
}

// ---------------- Tra đề theo id hoặc slug ----------------
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID_RE.test(s);

export async function findTest(idOrSlug: string) {
  const t = await prisma.mockTest.findFirst({ where: { deletedAt: null, ...(isUuid(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug }) } });
  if (!t) throw notFound('Đề thi');
  return t;
}

// ---------------- Quy đổi điểm ----------------
type ConvTable = { LISTENING?: Record<string, number>; READING?: Record<string, number> };
let convCache: { at: number; toeic: ConvTable | null } | null = null;

async function toeicTable(): Promise<ConvTable | null> {
  if (convCache && Date.now() - convCache.at < 60_000) return convCache.toeic;
  const row = await prisma.systemSetting.findUnique({ where: { key: 'score.conversion.TOEIC' } });
  convCache = { at: Date.now(), toeic: (row?.value as ConvTable) ?? null };
  return convCache.toeic;
}

/** Số câu đúng (trên `total` câu của phần) → điểm TOEIC 5–495, dùng bảng quy đổi 100 câu trong system_settings. */
export async function toeicScaled(skill: 'LISTENING' | 'READING', correct: number, total: number): Promise<number> {
  if (total <= 0) return 5;
  const idx = Math.round((correct / total) * 100);
  const table = (await toeicTable())?.[skill];
  if (table) {
    const v = table[String(idx)];
    if (typeof v === 'number') return v;
    // bảng có thể chỉ có một số mốc → nội suy tuyến tính giữa 2 mốc gần nhất
    const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
    const lo = [...keys].reverse().find((k) => k <= idx) ?? keys[0];
    const hi = keys.find((k) => k >= idx) ?? keys[keys.length - 1];
    if (lo !== undefined && hi !== undefined) {
      const a = table[String(lo)], b = table[String(hi)];
      return hi === lo ? a : Math.round((a + ((b - a) * (idx - lo)) / (hi - lo)) / 5) * 5;
    }
  }
  // Không có bảng: xấp xỉ tuyến tính, làm tròn bội 5
  return Math.max(5, Math.min(495, Math.round((5 + idx * 4.9) / 5) * 5));
}

/** VSTEP: thang 10, làm tròn 0,5 */
export const vstepScaled = (correct: number, total: number) => (total > 0 ? Math.round((correct / total) * 20) / 2 : 0);

export const vstepCefr = (score: number) => (score >= 8.5 ? 'C1' : score >= 6 ? 'B2' : score >= 4 ? 'B1' : null);

// ---------------- SM-2 ----------------
export interface Sm2State {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
}

/** Thuật toán SuperMemo SM-2 (mục 3.2 kế hoạch). quality 0–5. */
export function sm2(s: Sm2State, quality: number) {
  let { easeFactor: ef, intervalDays: interval, repetitions: reps, lapses } = s;
  if (quality < 3) {
    if (reps > 0) lapses += 1;
    reps = 0;
    interval = 1;
  } else {
    interval = reps === 0 ? 1 : reps === 1 ? 6 : Math.round(interval * ef);
    reps += 1;
  }
  ef = Math.max(1.3, Math.round((ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))) * 100) / 100);
  const status = interval >= 21 ? 'MASTERED' : reps >= 1 ? 'REVIEWING' : 'LEARNING';
  return { easeFactor: ef, intervalDays: interval, repetitions: reps, lapses, status: status as 'MASTERED' | 'REVIEWING' | 'LEARNING', nextReviewAt: new Date(Date.now() + interval * 86400_000) };
}

/**
 * Lịch ôn FSRS-5 (thay SM-2) cho mọi thẻ ôn: sổ từ, câu sai, flashcard khoá học.
 * Nhận trạng thái hiện có (FSRS nếu đã có, không thì chuyển từ SM-2), chất lượng 0–5 của giao diện → trạng thái mới.
 * Vẫn trả các trường SM-2 cũ (ease, repetitions…) để giao diện / thống kê cũ không đổi:
 *   repetitions = số lần nhớ liên tiếp (quên → 0) · ease suy từ độ khó (D 5 ≈ 2.5, D 9 ≈ 1.3).
 */
export function fsrsSchedule(
  s: { stability?: number | null; difficulty?: number | null; state?: number | null; easeFactor: number; intervalDays: number; repetitions: number; lapses: number; lastReviewAt?: Date | null },
  quality: number,
  now = new Date()
) {
  const base: FsrsCard =
    s.stability && s.stability > 0 && s.difficulty
      ? { stability: s.stability, difficulty: s.difficulty, state: (s.state ?? 2) as FsrsCard['state'], reps: s.repetitions, lapses: s.lapses, lastReviewAt: s.lastReviewAt ?? null }
      : fromSm2({ intervalDays: s.intervalDays, easeFactor: s.easeFactor, repetitions: s.repetitions, lapses: s.lapses, lastReviewAt: s.lastReviewAt ?? null });
  const r = fsrsReview(base, gradeFromQuality(quality), now);
  return {
    stability: r.stability,
    difficulty: r.difficulty,
    state: r.state,
    intervalDays: r.intervalDays,
    nextReviewAt: r.due,
    lapses: r.lapses,
    repetitions: quality >= 3 ? s.repetitions + 1 : 0,
    easeFactor: Math.round(Math.min(3, Math.max(1.3, 2.5 + (5 - r.difficulty) * 0.3)) * 100) / 100,
    status: r.status,
    retrievability: r.retrievability,
  };
}

/** NEW/LEARNING → LEARNING (ReviewStatus của frontend chỉ có 3 giá trị) */
export const reviewStatusOf = (s?: string | null): 'LEARNING' | 'REVIEWING' | 'MASTERED' => (s === 'MASTERED' ? 'MASTERED' : s === 'REVIEWING' ? 'REVIEWING' : 'LEARNING');

// ---------------- Ngày theo giờ Việt Nam ----------------
export const VN_OFFSET = 7 * 3600_000;
/** 'YYYY-MM-DD' theo giờ VN */
export const vnDateStr = (d = new Date()) => new Date(d.getTime() + VN_OFFSET).toISOString().slice(0, 10);
/** Date (UTC 00:00) đại diện cho ngày VN — dùng cho cột DATE */
export const vnDate = (d = new Date()) => new Date(`${vnDateStr(d)}T00:00:00.000Z`);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400_000);
/** Thứ Hai đầu tuần (giờ VN) */
export function vnWeekStart(d = new Date()) {
  const day = vnDate(d);
  const dow = (day.getUTCDay() + 6) % 7; // 0 = T2
  return addDays(day, -dow);
}

// ---------------- Mục tiêu phút / ngày ----------------
export const goalFromSettings = (s: unknown) => {
  const n = Number((s as { dailyGoalMinutes?: number } | null)?.dailyGoalMinutes);
  return Number.isFinite(n) && n > 0 ? n : 20;
};
/** Nguồn DUY NHẤT cho mục tiêu phút/ngày: mục tiêu học đang bật → cài đặt → 20 (Tổng quan, Kế hoạch hôm nay, cờ đạt mục tiêu, gợi ý tuần dùng chung) */
export async function resolveDailyGoal(db: Pick<Tx, 'learningGoal'>, userId: string, settings?: unknown) {
  const g = await db.learningGoal.findFirst({ where: { userId, isActive: true }, select: { minutesPerDay: true } });
  return g?.minutesPerDay || goalFromSettings(settings);
}

// ---------------- XP, streak, daily_activities ----------------
/**
 * Trần XP mỗi nguồn / ngày (giờ VN): vượt trần vẫn ghi phút / câu / bài nhưng không cộng XP → chống "cày" XP bằng
 * một hoạt động lặp lại (vd. lật thẻ dễ hàng trăm lần, làm đi làm lại cùng phiên luyện). Ghi theo daily_activities.xp_sources.
 */
export const XP_DAILY_CAP = { EXAM: 600, PRACTICE: 300, LESSON: 200, CARDS: 150, DICTATION: 150, TRANSLATION: 100, PLACEMENT: 100, OTHER: 200 } as const;
export type XpSource = keyof typeof XP_DAILY_CAP;

/**
 * `studiedAt`: lúc học thật (mặc định bây giờ). Khác ngày hôm nay (vd. phiên luyện bỏ dở được tự chốt sau nửa đêm)
 * → phút / câu / XP ghi vào ĐÚNG ngày đã học; chuỗi ngày học không đổi (chỉ hoạt động hôm nay mới nối chuỗi).
 */
export async function recordActivity(
  tx: Tx,
  userId: string,
  delta: { minutes?: number; questions?: number; lessons?: number; cards?: number; xp?: number; source?: XpSource },
  studiedAt?: Date
): Promise<{ xpGranted: number }> {
  const today = vnDate(studiedAt);
  const pastDay = !!studiedAt && vnDateStr(studiedAt) !== vnDateStr();
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { lastStudyDate: true, streakCurrent: true, streakLongest: true, settings: true } });
  const goalMin = await resolveDailyGoal(tx, userId, user.settings);
  const act = await tx.dailyActivity.upsert({
    where: { userId_activityDate: { userId, activityDate: today } },
    create: {
      userId,
      activityDate: today,
      minutes: delta.minutes ?? 0,
      questionsAnswered: delta.questions ?? 0,
      lessonsCompleted: delta.lessons ?? 0,
      cardsReviewed: delta.cards ?? 0,
    },
    update: {
      minutes: { increment: delta.minutes ?? 0 },
      questionsAnswered: { increment: delta.questions ?? 0 },
      lessonsCompleted: { increment: delta.lessons ?? 0 },
      cardsReviewed: { increment: delta.cards ?? 0 },
    },
  });
  // XP trong trần của nguồn: một câu UPDATE (khoá dòng) → 2 yêu cầu song song không cùng vượt trần
  let xpGranted = 0;
  const want = Math.max(0, Math.round(delta.xp ?? 0));
  if (want) {
    const src = delta.source ?? 'OTHER';
    const [g] = await tx.$queryRaw<{ granted: number }[]>`
      WITH cur AS (
        SELECT COALESCE((xp_sources->>${src})::int, 0) AS used FROM daily_activities
        WHERE user_id = ${userId}::uuid AND activity_date = ${today}::date FOR UPDATE),
      g AS (SELECT used, LEAST(${want}::int, GREATEST(0, ${XP_DAILY_CAP[src]}::int - used)) AS granted FROM cur)
      UPDATE daily_activities d SET xp = d.xp + g.granted, xp_sources = jsonb_set(d.xp_sources, ARRAY[${src}]::text[], to_jsonb(g.used + g.granted))
      FROM g WHERE d.user_id = ${userId}::uuid AND d.activity_date = ${today}::date
      RETURNING g.granted::int AS granted`;
    xpGranted = g?.granted ?? 0;
  }
  // Giây học theo nguồn (phút hiệu quả của kế hoạch về đích): có phút thì dùng phút; thẻ ôn ~15 giây/thẻ, câu quiz không tính giờ ~30 giây/câu
  const sec = delta.minutes ? delta.minutes * 60 : (delta.cards ?? 0) * 15 + (delta.questions ?? 0) * 30;
  if (sec > 0) {
    const src = delta.source ?? 'OTHER';
    await tx.$executeRaw`UPDATE daily_activities SET study_seconds = jsonb_set(study_seconds, ARRAY[${src}]::text[], to_jsonb(COALESCE((study_seconds->>${src})::int, 0) + ${sec}::int))
                         WHERE user_id = ${userId}::uuid AND activity_date = ${today}::date`;
  }
  if (!act.goalMet && act.minutes >= goalMin) await tx.dailyActivity.update({ where: { userId_activityDate: { userId, activityDate: today } }, data: { goalMet: true } });
  // Streak: học hôm qua → +1, hôm nay đã tính → giữ, lỡ đúng 1 ngày + còn lượt bảo vệ → +1 (motivation.nextStreak), gián đoạn → 1
  const last = user.lastStudyDate ? vnDateStr(user.lastStudyDate) : null;
  const day = vnDateStr(studiedAt);
  // Ghi lùi ngày (phiên bỏ dở được tự chốt sau nửa đêm): ngày đó đã/không thể tính chuỗi → chỉ cộng XP;
  // ngày đó MỚI hơn lần học cuối (vd học 23:30, máy chủ chốt 00:25) → vẫn tính chuỗi cho chính ngày đã học
  if (pastDay && last !== null && last >= day) {
    if (xpGranted) await tx.user.update({ where: { id: userId }, data: { xpTotal: { increment: xpGranted } } });
    return { xpGranted };
  }
  const settings = (user.settings ?? {}) as { streakFreezes?: number; frozenDays?: string[] } & Record<string, unknown>;
  const ns = nextStreak({ last, today: day, streak: user.streakCurrent, freezes: Number(settings.streakFreezes ?? 0) });
  const streak = ns.streak;
  const settingsChanged = ns.freezes !== Number(settings.streakFreezes ?? 0) || !!ns.frozeDay;
  await tx.user.update({
    where: { id: userId },
    data: {
      ...(settingsChanged
        ? { settings: { ...settings, streakFreezes: ns.freezes, frozenDays: [...(settings.frozenDays ?? []), ...(ns.frozeDay ? [ns.frozeDay] : [])].slice(-10) } as Prisma.InputJsonObject }
        : {}),
      xpTotal: { increment: xpGranted },
      streakCurrent: streak,
      streakLongest: Math.max(user.streakLongest, streak),
      lastStudyDate: today,
      ...(pastDay ? {} : { lastActiveAt: new Date() }),
    },
  });
  return { xpGranted };
}

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

/** Đọc tham số đường dẫn (types Express 5 khai báo string | string[]) */
export const pid = (req: { params: Record<string, string | string[] | undefined> }, name = 'id'): string => {
  const v = req.params[name];
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
};
