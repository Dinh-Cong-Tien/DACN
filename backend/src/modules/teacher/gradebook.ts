/**
 * Sổ điểm quá trình của lớp (cấu hình lưu ở classes.gradebook):
 *  - Điểm quá trình = (TB bài tập quy thang 10 × trọng số bài tập + chuyên cần/10 × trọng số chuyên cần) / tổng trọng số có dữ liệu
 *  - Trừ điểm nộp trễ: latePenaltyPct % mỗi ngày trễ (làm tròn lên), tối đa latePenaltyMaxPct % — tính theo HẠN HIỆU LỰC
 *    của từng học viên (gia hạn riêng extendedDueAt thay hạn chung)
 *  - Bài quá hạn hiệu lực chưa nộp = 0; bài chưa tới hạn chưa nộp = chưa tính
 *  - Khoá sổ: lưu ảnh chụp điểm quá trình lúc khoá; khi khoá GET trả ảnh chụp, chặn sửa cấu hình / gia hạn / chấm lại
 * Hàm thuần (test được); route ở teacher.routes.ts.
 */
export type GradebookConfig = {
  assignmentWeight: number;
  attendanceWeight: number;
  latePenaltyPct: number;
  latePenaltyMaxPct: number;
  lockedAt: string | null;
  lockedBy?: string | null;
  snapshot?: Record<string, ProcessScore> | null;
};
export const DEFAULT_GRADEBOOK: GradebookConfig = { assignmentWeight: 70, attendanceWeight: 30, latePenaltyPct: 0, latePenaltyMaxPct: 0, lockedAt: null };

export const configOf = (raw: unknown): GradebookConfig => ({ ...DEFAULT_GRADEBOOK, ...((raw ?? {}) as Partial<GradebookConfig>) });

export type GbAssignment = { id: string; maxScore: number; dueAt: Date | null };
export type GbSubmission = { assignmentId: string; studentId: string; status: string; score: number | null; submittedAt: Date | null; extendedDueAt: Date | null };
export type ProcessScore = {
  score: number | null;
  assignmentAvg: number | null;
  attendance: number | null;
  /** % bị trừ do trễ theo bài */
  penalties: Record<string, number>;
};

const DAY = 86_400_000;
const r1 = (x: number) => Math.round(x * 10) / 10;

export function latePenalty(cfg: Pick<GradebookConfig, 'latePenaltyPct' | 'latePenaltyMaxPct'>, due: Date | null, submittedAt: Date | null) {
  if (!due || !submittedAt || submittedAt <= due || cfg.latePenaltyPct <= 0) return 0;
  const days = Math.ceil((submittedAt.getTime() - due.getTime()) / DAY);
  return Math.min(cfg.latePenaltyMaxPct > 0 ? cfg.latePenaltyMaxPct : 100, days * cfg.latePenaltyPct);
}

export function processScores(cfg: GradebookConfig, assignments: GbAssignment[], studentIds: string[], subs: GbSubmission[], attendance: (id: string) => number | null, now = new Date()) {
  const key = (s: string, a: string) => `${s}:${a}`;
  const smap = new Map(subs.map((s) => [key(s.studentId, s.assignmentId), s]));
  const out: Record<string, ProcessScore> = {};
  for (const sid of studentIds) {
    const parts: number[] = [];
    const penalties: Record<string, number> = {};
    for (const a of assignments) {
      const s = smap.get(key(sid, a.id));
      const due = s?.extendedDueAt ?? a.dueAt;
      if (s?.status === 'GRADED' && s.score !== null) {
        const pen = latePenalty(cfg, due, s.submittedAt);
        if (pen) penalties[a.id] = pen;
        parts.push(((s.score / (a.maxScore || 10)) * 10 * (100 - pen)) / 100);
        continue;
      }
      const overdue = s?.status === 'MISSED' || ((!s || s.status === 'TODO') && !!due && due < now);
      if (overdue) parts.push(0);
    }
    const att = attendance(sid);
    const avg = parts.length ? parts.reduce((x, y) => x + y, 0) / parts.length : null;
    let score: number | null = null;
    if (avg !== null) {
      const wa = Math.max(0, cfg.assignmentWeight);
      const wt = att !== null ? Math.max(0, cfg.attendanceWeight) : 0;
      score = wa + wt > 0 ? r1((avg * wa + (wt ? (att! / 10) * wt : 0)) / (wa + wt)) : r1(avg);
    }
    out[sid] = { score, assignmentAvg: avg === null ? null : r1(avg), attendance: att, penalties };
  }
  return out;
}
