/**
 * Ước lượng năng lực theo mô hình Rasch (1PL) — cùng thang logit với questions.irt_b
 * (irt_b = ln((sai + 0,5) / (đúng + 0,5)) do job hiệu chỉnh ghi; θ = 0 ≈ học viên trung bình của ngân hàng).
 * EAP với prior N(0, 1) trên lưới cầu phương −4…4: ổn định cả khi đúng hết / sai hết (MLE không hội tụ).
 * Hàm thuần — test được, dùng cho bài kiểm tra đầu vào thích ứng.
 */
export type IrtResponse = { b: number; correct: boolean };

const GRID = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1);
const logistic = (x: number) => 1 / (1 + Math.exp(-x));

export function eap(responses: IrtResponse[], prior = { mean: 0, sd: 1 }): { theta: number; se: number } {
  // log-likelihood để tránh tràn số khi nhiều câu
  const logPost = GRID.map((t) => {
    let l = -((t - prior.mean) ** 2) / (2 * prior.sd ** 2);
    for (const r of responses) {
      const p = logistic(t - r.b);
      l += Math.log(r.correct ? p : 1 - p);
    }
    return l;
  });
  const max = Math.max(...logPost);
  const w = logPost.map((l) => Math.exp(l - max));
  const sum = w.reduce((a, b) => a + b, 0);
  const theta = GRID.reduce((a, t, i) => a + t * w[i], 0) / sum;
  const v = GRID.reduce((a, t, i) => a + (t - theta) ** 2 * w[i], 0) / sum;
  return { theta: round3(theta), se: round3(Math.sqrt(v)) };
}

/**
 * Tỉ lệ đúng kỳ vọng trên một đề "điển hình" (độ khó câu ~ N(0, 1)) của người có năng lực θ —
 * xấp xỉ logistic-normal: E[σ(θ − b)] ≈ σ(θ / √(1 + π²σ²/8·… )) với σ = 1 → hệ số 1,18.
 * Dùng để quy θ về bảng quy đổi điểm (theo % đúng) sẵn có.
 */
export const expectedPct = (theta: number) => logistic(theta / 1.18);

/** Độ khó mục tiêu cho chặng kế: câu có b gần θ cho nhiều thông tin nhất (Rasch: I(θ) cực đại khi b = θ) */
export function pickNearest<T extends { b: number }>(pool: T[], target: number, n: number, rand = Math.random): T[] {
  // ưu tiên gần θ nhưng chọn ngẫu nhiên trong nhóm gần nhất (gấp 3 số cần) để tránh lộ đề (exposure control)
  const near = [...pool].sort((x, y) => Math.abs(x.b - target) - Math.abs(y.b - target)).slice(0, Math.max(n * 3, n));
  for (let i = near.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [near[i], near[j]] = [near[j], near[i]];
  }
  return near.slice(0, n);
}

function round3(x: number) {
  return Math.round(x * 1000) / 1000;
}
