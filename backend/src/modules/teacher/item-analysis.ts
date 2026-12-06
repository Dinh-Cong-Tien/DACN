/**
 * Phân tích câu hỏi (item analysis) cho một bài giao trắc nghiệm của lớp:
 *  - p (tỉ lệ đúng), D = độ phân biệt point-biserial với điểm PHẦN CÒN LẠI (rest score, bỏ chính câu đó)
 *  - phân bố phương án: tỉ lệ chọn của nhóm cao (27% trên) / nhóm thấp (27% dưới) → phương án nhiễu hút nhóm giỏi là dấu hiệu đáp án/đề có vấn đề
 * Hàm thuần (không đụng DB) để test được; route gom dữ liệu ở teacher.routes.ts.
 */
export type ItemResponse = { attemptId: string; questionId: string; key: string | null; correct: boolean };
export type ItemMeta = { questionId: string; no: number; stem: string; part: string; correctKey: string; options: string[]; bankRate?: number | null; bankDisc?: number | null };
export type ItemFlag = 'TOO_HARD' | 'TOO_EASY' | 'LOW_DISC' | 'NEG_DISC' | 'DISTRACTOR_TOP' | 'DEAD_DISTRACTOR';
export type ItemStat = ItemMeta & {
  n: number;
  correctRate: number | null;
  discrimination: number | null;
  options: string[];
  distribution: { key: string; count: number; pct: number; top: number; bottom: number; isKey: boolean }[];
  blank: number;
  flags: ItemFlag[];
};

/** Hệ số tương quan Pearson (x nhị phân → point-biserial); null khi một biến hằng hoặc < 2 điểm */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (!sxx || !syy) return null;
  return sxy / Math.sqrt(sxx * syy);
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;
/** Số lượt tối thiểu để kết luận độ phân biệt / gắn cờ */
export const ITEM_MIN_N = 5;

export function analyzeItems(items: ItemMeta[], responses: ItemResponse[]): { attempts: number; items: ItemStat[] } {
  const byAttempt = new Map<string, Map<string, ItemResponse>>();
  for (const r of responses) {
    let m = byAttempt.get(r.attemptId);
    if (!m) byAttempt.set(r.attemptId, (m = new Map()));
    m.set(r.questionId, r);
  }
  const ids = new Set(items.map((i) => i.questionId));
  const total = new Map<string, number>();
  for (const [a, m] of byAttempt) total.set(a, [...m.values()].filter((r) => ids.has(r.questionId) && r.correct).length);
  // nhóm cao / thấp theo tổng điểm (27% — quy ước Kelley)
  const ranked = [...total.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  const g = Math.max(1, Math.round(ranked.length * 0.27));
  const top = new Set(ranked.slice(0, g));
  const bottom = new Set(ranked.slice(-g));
  const attempts = [...byAttempt.keys()];

  const stats = items.map((it): ItemStat => {
    const xs: number[] = [];
    const ys: number[] = [];
    const count = new Map<string, { c: number; t: number; b: number }>();
    let blank = 0;
    let nTop = 0;
    let nBottom = 0;
    for (const a of attempts) {
      const r = byAttempt.get(a)!.get(it.questionId);
      const ok = r?.correct ? 1 : 0;
      // câu không có dòng trả lời trong lượt đã nộp = bỏ trống (tính sai)
      xs.push(ok);
      ys.push((total.get(a) ?? 0) - ok);
      if (top.has(a)) nTop++;
      if (bottom.has(a)) nBottom++;
      if (!r?.key) {
        blank++;
        continue;
      }
      for (const k of r.key.split(',')) {
        const e = count.get(k) ?? { c: 0, t: 0, b: 0 };
        e.c++;
        if (top.has(a)) e.t++;
        if (bottom.has(a)) e.b++;
        count.set(k, e);
      }
    }
    const n = attempts.length;
    const correct = xs.reduce((s, x) => s + x, 0);
    const disc = n >= ITEM_MIN_N ? pearson(xs, ys) : null;
    const keys = [...new Set([...it.options, ...count.keys()])];
    const distribution = keys.map((k) => {
      const e = count.get(k) ?? { c: 0, t: 0, b: 0 };
      return { key: k, count: e.c, pct: n ? r3(e.c / n) : 0, top: nTop ? r3(e.t / nTop) : 0, bottom: nBottom ? r3(e.b / nBottom) : 0, isKey: it.correctKey.split(',').includes(k) };
    });
    const rate = n ? r3(correct / n) : null;
    const flags: ItemFlag[] = [];
    if (n >= ITEM_MIN_N && rate !== null) {
      if (rate < 0.3) flags.push('TOO_HARD');
      if (rate > 0.9) flags.push('TOO_EASY');
      if (disc !== null && disc < 0) flags.push('NEG_DISC');
      else if (disc !== null && disc < 0.2) flags.push('LOW_DISC');
      const keyTop = distribution.filter((d) => d.isKey).reduce((s, d) => s + d.top, 0);
      if (distribution.some((d) => !d.isKey && d.top > keyTop)) flags.push('DISTRACTOR_TOP');
      if (it.options.length > 2 && distribution.some((d) => !d.isKey && it.options.includes(d.key) && d.count === 0)) flags.push('DEAD_DISTRACTOR');
    }
    return { ...it, n, correctRate: rate, discrimination: disc === null ? null : r3(disc), distribution, blank, flags };
  });
  return { attempts: attempts.length, items: stats };
}
