/**
 * Độ khó (IRT b) ban đầu cho câu hỏi do giáo viên soạn / import — trước đây mặc định 0 nên mọi câu mới đều "Vừa",
 * ma trận đề chọn "Dễ"/"Khó" gần như ngẫu nhiên. Đủ lượt làm thì job hiệu chỉnh (question-calibration) thay bằng số liệu thật.
 * Thang khớp dữ liệu seed: b = (độ khó 1–5 − 3) × 0,8.
 */
const CEFR_B: Record<string, number> = { A1: -2, A2: -1.2, B1: -0.4, B2: 0.4, C1: 1.2, C2: 2 };
const PART_B: Record<string, number> = {
  TOEIC_P1: -1.2, TOEIC_P2: -0.6, TOEIC_P3: 0, TOEIC_P4: 0.2, TOEIC_P5: -0.3, TOEIC_P6: 0.2, TOEIC_P7: 0.5,
  VSTEP_L1: -0.8, VSTEP_L2: 0, VSTEP_L3: 0.8, VSTEP_R1: -0.8, VSTEP_R2: -0.2, VSTEP_R3: 0.4, VSTEP_R4: 1,
};
export const bFromDifficulty = (d: number) => (Math.min(5, Math.max(1, d)) - 3) * 0.8;
/** Độ khó hiển thị 1–5 từ b (nghịch đảo bFromDifficulty) */
export const difficultyFromB = (b: unknown) => Math.min(5, Math.max(1, Math.round(Number(b) / 0.8 + 3)));

/** Ưu tiên: người soạn tự ước lượng 1–5 → trình độ CEFR → Part; luôn trong CHECK q_irt_b_ck (−4…4) */
export function priorIrtB(o: { part?: string | null; level?: string | null; difficulty?: number | null }): number {
  if (o.difficulty) return bFromDifficulty(o.difficulty);
  if (o.level && CEFR_B[o.level] !== undefined) return CEFR_B[o.level];
  return (o.part && PART_B[o.part]) || 0;
}
