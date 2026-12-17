/**
 * Tìm kiếm gần đúng dùng chung frontend + backend:
 * - bỏ dấu tiếng Việt, không phân biệt hoa thường: "nguyen" khớp "Nguyễn";
 * - chịu lỗi gõ: thiếu / thừa / sai / đảo chỗ 1 ký tự (từ 4–7 chữ) hoặc 2 ký tự (từ ≥ 8 chữ): "recieve" ≈ "receive", "toiec" ≈ "TOEIC";
 * - đang gõ dở vẫn khớp đầu từ dài: "acommodat" ≈ "accommodation" (từ khoá ≥ 8 chữ, lệch tối đa 1 ký tự).
 * Từ ≤ 3 chữ phải khớp đúng (tránh ra kết quả rác).
 *
 * Quy ước dùng: có kết quả khớp đúng → chỉ hiện kết quả đó; không có → hiện kết quả gần giống (giống nhất trước).
 */

/** Chữ thường, bỏ dấu (đ → d), gộp khoảng trắng */
export function foldText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Khoảng cách sửa chữ (Damerau – Levenshtein, đảo 2 ký tự liền nhau = 1 lỗi). Vượt `max` → trả max + 1 (dừng sớm). */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const m = b.length;
  let prev2 = new Array<number>(m + 1).fill(0);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  let cur = new Array<number>(m + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[m];
}

/** Số lỗi gõ chấp nhận theo độ dài từ khoá */
export const typoBudget = (len: number) => (len <= 3 ? 0 : len <= 7 ? 1 : 2);

const WORD = /[a-z0-9]+/g;

function tokenScore(t: string, words: string[], text: string): number {
  if (text.includes(t)) return 1;
  const k = typoBudget(t.length);
  if (!k) return 0;
  let best = 0;
  for (const w of words) {
    if (w.length < 3) continue;
    // trọn từ
    const d = editDistance(t, w, k);
    if (d <= k) best = Math.max(best, 1 - d / Math.max(t.length, w.length));
    // đang gõ dở: so với phần đầu của từ dài hơn — chặt hơn khớp trọn từ (k − 1 lỗi) để "recieve" không khớp "relieved"
    const kp = k - 1;
    if (kp > 0 && w.length > t.length) {
      for (let len = t.length - kp; len <= t.length + kp; len++) {
        if (len >= w.length) continue;
        const dp = editDistance(t, w.slice(0, len), kp);
        if (dp <= kp) best = Math.max(best, 0.9 * (1 - dp / t.length));
      }
    }
    if (best >= 0.95) break;
  }
  return best;
}

/**
 * Mức khớp của từ khoá trong văn bản: 1 = chứa nguyên cụm (sau khi bỏ dấu) hoặc mọi từ khoá đều có mặt;
 * 0 < điểm < 1 = gần đúng (có lỗi gõ); 0 = không khớp. Mọi từ trong từ khoá đều phải khớp.
 */
export function fuzzyScore(query: string, text: string): number {
  const q = foldText(query);
  if (!q) return 1;
  const t = foldText(text);
  if (t.includes(q)) return 1;
  const tokens = q.match(WORD) ?? [];
  if (!tokens.length) return 0;
  const words = [...new Set(t.match(WORD) ?? [])];
  let sum = 0;
  let all = true;
  for (const tok of tokens) {
    const s = tokenScore(tok, words, t);
    if (!s) return 0;
    if (s < 1) all = false;
    sum += s;
  }
  return all ? 1 : (0.9 * sum) / tokens.length;
}

export const fuzzyMatch = (query: string, text: string) => fuzzyScore(query, text) > 0;

/**
 * Lọc danh sách theo từ khoá: có mục khớp đúng → giữ nguyên thứ tự gốc của các mục đó;
 * không có → các mục gần giống, giống nhất trước (`fuzzy = true` để giao diện báo "kết quả gần đúng").
 */
export function fuzzySearch<T>(items: readonly T[], query: string, textOf: (item: T) => string): { items: T[]; fuzzy: boolean } {
  if (!foldText(query)) return { items: [...items], fuzzy: false };
  const exact: T[] = [];
  const near: { item: T; s: number }[] = [];
  for (const item of items) {
    const s = fuzzyScore(query, textOf(item));
    if (s >= 1) exact.push(item);
    else if (s > 0) near.push({ item, s });
  }
  if (exact.length || !near.length) return { items: exact, fuzzy: false };
  return { items: near.sort((a, b) => b.s - a.s).map((x) => x.item), fuzzy: true };
}

/** fuzzySearch chỉ lấy danh sách */
export const fuzzyFilter = <T>(items: readonly T[], query: string, textOf: (item: T) => string): T[] => fuzzySearch(items, query, textOf).items;

/** "Có phải bạn muốn tìm …": các chuỗi gần giống nhất trong danh sách (bỏ qua chuỗi trùng hẳn từ khoá) */
export function suggestSimilar(query: string, candidates: readonly string[], limit = 3): string[] {
  const q = foldText(query);
  if (!q) return [];
  const seen = new Set<string>();
  return candidates
    .map((c) => ({ c, f: foldText(c), s: fuzzyScore(q, c) }))
    .filter((x) => x.s > 0 && x.s < 1 && x.f !== q && !seen.has(x.f) && seen.add(x.f))
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.c);
}
