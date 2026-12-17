/**
 * Tìm kiếm gần đúng ở máy chủ (gõ sai 1–2 ký tự, thiếu dấu) — phương án dự phòng khi tìm "chứa" không ra kết quả.
 * pg_trgm + unaccent (đã cài trong DB) lọc thô theo word_similarity trên văn bản đã bỏ dấu,
 * rồi chấm lại bằng fuzzyScore (@toeic-vstep/shared — cùng quy tắc với ô lọc phía giao diện) để bỏ kết quả rác.
 *
 *   const s = await fuzzyWhere(q.q, USER_SRC, { OR: [...contains] }, (w) => prisma.user.count({ where: { ...base, ...w } }));
 *   const where = { ...base, ...s.where };   …   return { ...paged(byOrder(rows, s.order), total, q), fuzzy: s.fuzzy };
 */
import { fuzzyScore } from '@toeic-vstep/shared';
import { prisma } from './prisma';

export type FuzzySource = {
  /** Bảng / phép JOIN — hằng số trong code, KHÔNG ghép chuỗi từ người dùng */
  from: string;
  /** Biểu thức id của dòng kết quả */
  id: string;
  /** Các cột văn bản để so */
  cols: string[];
  /** Điều kiện SQL cố định (vd. deleted_at IS NULL) */
  where?: string;
};

const folded = (sql: string) => `unaccent(lower(coalesce((${sql})::text, '')))`;

/** id các dòng gần giống từ khoá, giống nhất trước. exact = mọi dòng đều khớp đúng sau khi bỏ dấu (không phải lỗi gõ). */
export async function fuzzyIds(src: FuzzySource, q: string, limit = 200): Promise<{ ids: string[]; exact: boolean }> {
  const term = q.trim().slice(0, 100);
  if (term.length < 2 || !src.cols.length) return { ids: [], exact: true };
  const sims = src.cols.map((c) => `word_similarity(unaccent(lower($1)), ${folded(c)})`);
  const rows = await prisma.$queryRawUnsafe<{ id: string; t: string }[]>(
    `SELECT id, t FROM (
       SELECT (${src.id})::text AS id, concat_ws(E'\\n', ${src.cols.map((c) => `(${c})::text`).join(', ')}) AS t,
              ${sims.length > 1 ? `GREATEST(${sims.join(', ')})` : sims[0]} AS s
         FROM ${src.from}
        WHERE ${src.where ?? 'TRUE'}
     ) x WHERE s >= 0.3 ORDER BY s DESC LIMIT 400`,
    term
  );
  const scored = rows
    .map((r) => ({ id: r.id, s: fuzzyScore(term, r.t ?? '') }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  const ids = [...new Set(scored.map((x) => x.id))].slice(0, limit);
  return { ids, exact: scored.every((x) => x.s >= 1) };
}

/**
 * Điều kiện tìm kiếm cho Prisma: có dòng khớp "chứa" → giữ `exact`; không có → { id IN các dòng gần giống }.
 * count(w): đếm số dòng khớp với điều kiện w (kèm các bộ lọc khác của route).
 * order: thứ tự giống nhất trước — dùng byOrder() xếp lại trang kết quả.
 * field: cột Prisma nhận danh sách id (mặc định 'id'; vd. 'userId' khi tìm bài làm theo tên học viên trong bảng users).
 */
export async function fuzzyWhere<W extends object>(
  q: string | undefined,
  src: FuzzySource,
  exact: W,
  count: (w: W) => Promise<number>,
  field = 'id'
): Promise<{ where: W | Record<string, never>; fuzzy: boolean; order?: string[] }> {
  if (!q?.trim()) return { where: {}, fuzzy: false };
  if ((await count(exact)) > 0) return { where: exact, fuzzy: false };
  const { ids, exact: accentOnly } = await fuzzyIds(src, q);
  if (!ids.length) return { where: exact, fuzzy: false };
  return { where: { [field]: { in: ids } } as unknown as W, fuzzy: !accentOnly, order: field === 'id' ? ids : undefined };
}

/** Xếp lại các dòng theo thứ tự id (giống nhất trước); không có order → giữ nguyên */
export function byOrder<T extends { id: string }>(rows: T[], order?: string[]): T[] {
  if (!order) return rows;
  const pos = new Map(order.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
}
