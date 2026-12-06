/**
 * Tính điểm thi theo đúng cách chấm của từng kỳ thi + tra trình độ tương đương (trang Quy đổi điểm).
 *   - TOEIC L&R: số câu đúng mỗi phần (0–100) → điểm phần (5–495) theo bảng quy đổi của hệ thống (score.conversion.TOEIC),
 *                tổng = Listening + Reading (10–990)
 *   - VSTEP:     trung bình 4 kỹ năng (0–10), làm tròn 0,5 → bậc theo mốc 4,0 / 6,0 / 8,5 (score.conversion.VSTEP)
 *   - IELTS:     band tổng = trung bình 4 kỹ năng làm tròn tới 0,5 gần nhất (.25 → lên .5, .75 → lên số nguyên kế tiếp)
 * Hàm thuần — không gọi API, dễ kiểm thử.
 */
import type { ScoreRow } from '@/shared/types';

export type ScoreExam = 'TOEIC' | 'VSTEP' | 'IELTS';
export type ToeicTable = Record<'LISTENING' | 'READING', Record<string, number>>;
export type VstepBands = { min: number; level: string | null }[];

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Số câu đúng → điểm một phần TOEIC; bảng thiếu mốc → nội suy giữa 2 mốc gần nhất, làm tròn bội 5 */
export function toeicPart(table: ToeicTable | null | undefined, part: 'LISTENING' | 'READING', correct: number): number {
  const n = clamp(Math.round(correct), 0, 100);
  const t = table?.[part];
  if (t) {
    if (typeof t[String(n)] === 'number') return t[String(n)];
    const keys = Object.keys(t).map(Number).sort((a, b) => a - b);
    const lo = [...keys].reverse().find((k) => k <= n);
    const hi = keys.find((k) => k >= n);
    if (lo !== undefined && hi !== undefined) return hi === lo ? t[String(lo)] : Math.round((t[String(lo)] + ((t[String(hi)] - t[String(lo)]) * (n - lo)) / (hi - lo)) / 5) * 5;
  }
  return clamp(Math.round((5 + n * 4.9) / 5) * 5, 5, 495);
}

/** Trung bình các kỹ năng làm tròn 0,5 — cách tính điểm tổng của cả VSTEP và IELTS */
export const overallHalf = (skills: number[]) => (skills.length ? Math.round((skills.reduce((a, b) => a + b, 0) / skills.length) * 2) / 2 : 0);

export const DEFAULT_VSTEP_BANDS: VstepBands = [
  { min: 8.5, level: 'C1' },
  { min: 6, level: 'B2' },
  { min: 4, level: 'B1' },
  { min: 0, level: null },
];
/** Điểm VSTEP → CEFR (null = dưới bậc 3, VSTEP 3–5 không cấp chứng chỉ) */
export const vstepLevel = (score: number, bands: VstepBands = DEFAULT_VSTEP_BANDS) => [...bands].sort((a, b) => b.min - a.min).find((b) => score >= b.min)?.level ?? null;
/** Mốc điểm VSTEP của bậc kế tiếp (null = đã ở bậc cao nhất) */
export const vstepNext = (score: number, bands: VstepBands = DEFAULT_VSTEP_BANDS) => [...bands].filter((b) => b.level && b.min > score).sort((a, b) => a.min - b.min)[0] ?? null;

/** "550 – 780", "< 30", "990", "Bậc 3 (4.0 – 5.5)" → [min, max] */
export function parseRange(s: string): [number, number] | null {
  const inner = s.includes('(') ? s.slice(s.indexOf('(') + 1, s.indexOf(')')) : s;
  const nums = inner.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  if (inner.trim().startsWith('<')) return [0, nums[0] - 0.01];
  if (nums.length === 1) return [nums[0], nums[0]];
  return [nums[0], nums[1]];
}

const COL: Record<ScoreExam, keyof ScoreRow> = { TOEIC: 'toeic', VSTEP: 'vstep', IELTS: 'ielts' };

/** Dòng trình độ chứa điểm; điểm rơi vào khe giữa 2 dòng → dòng thấp hơn (chưa đạt dòng trên) */
export function rowFor(table: ScoreRow[], exam: ScoreExam, value: number): ScoreRow | null {
  let best: ScoreRow | null = null;
  for (const r of table) {
    const range = parseRange(String(r[COL[exam]]));
    if (!range) continue;
    if (value >= range[0] && value <= range[1]) return r;
    if (value >= range[0]) best = r;
  }
  return best;
}

/** Điểm tối thiểu để đạt một dòng trình độ ở kỳ thi đã chọn (null = bảng không có mốc, vd VSTEP bậc 1–2) */
export function minFor(row: ScoreRow, exam: ScoreExam): number | null {
  const raw = String(row[COL[exam]]);
  if (raw.trim().startsWith('<') || /\(\s*</.test(raw)) return null;
  return parseRange(raw)?.[0] ?? null;
}

/** IELTS: 4 kỹ năng → band tổng theo quy tắc làm tròn của IELTS */
export const ieltsOverall = (skills: number[]) => overallHalf(skills.map((s) => clamp(s, 0, 9)));
