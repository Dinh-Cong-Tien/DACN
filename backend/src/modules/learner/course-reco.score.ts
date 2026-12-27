/**
 * Gợi ý khoá học — phần tính điểm thuần (không đụng DB, test bằng vitest).
 * Content-based (đặc trưng khoá: kỳ thi, mục, nhóm, loại, trình độ CEFR, từ khoá tên) + co-enrollment
 * ("học viên học khoá X cũng học Y") + độ phổ biến nhẹ. Mỗi điểm cộng sinh kèm lý do tiếng Việt.
 */
import type { CourseSignal } from '@toeic-vstep/shared';

export interface CourseFeat {
  id: string;
  title: string;
  examType: string | null;
  track: string | null;
  trackGroup: string | null;
  category: string;
  level: string | null;
  /** Số học viên ghi danh (đếm thật) */
  students: number;
  rating: number;
  isFree: boolean;
}

/** Một tín hiệu thô của học viên với một khoá */
export interface RawSignal {
  courseId: string;
  kind: CourseSignal;
  at: Date;
  /** VIEWED: số lần xem; STUDYING: số phút học */
  count?: number;
  /** STUDYING: số bài đã hoàn thành */
  done?: number;
  /** ENROLLED: đã học xong khoá */
  completed?: boolean;
}

/** Khoá làm căn cứ: tổng trọng số các tín hiệu + tín hiệu mạnh nhất (để viết lý do) */
export interface Seed {
  courseId: string;
  weight: number;
  kind: CourseSignal;
  completed: boolean;
  followed: boolean;
  views: number;
}

export const TRACK_NAME: Record<string, string> = { TOEIC: 'TOEIC', VSTEP: 'VSTEP', THPT: 'Tiếng Anh THPT' };
const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const HALF_LIFE_DAYS = 30;
const DAY = 86_400_000;

/** Giảm một nửa mỗi 30 ngày */
export const decay = (at: Date, now: Date) => 0.5 ** (Math.max(0, now.getTime() - at.getTime()) / DAY / HALF_LIFE_DAYS);

/** Trọng số một tín hiệu: ghi danh / đang học / lớp 3, theo dõi 2, xem 1 (log số lần xem); giảm dần theo thời gian */
export function signalWeight(s: RawSignal, now: Date): number {
  const d = decay(s.at, now);
  switch (s.kind) {
    case 'ENROLLED':
      return 3 * Math.max(d, 0.25);
    case 'STUDYING': {
      const effort = Math.min(1, (s.count ?? 0) / 180 + (s.done ?? 0) / 20);
      return 3 * (0.6 + 0.4 * effort) * Math.max(d, 0.25);
    }
    case 'CLASS':
      // đang là thành viên lớp → vẫn là khoá hiện tại, không giảm
      return 3;
    case 'FOLLOWED':
      return 2 * Math.max(d, 0.3);
    case 'VIEWED':
      return Math.log2(1 + Math.max(1, s.count ?? 1)) * d;
  }
}

/** Gom tín hiệu theo khoá */
export function buildSeeds(signals: RawSignal[], now: Date): Seed[] {
  const map = new Map<string, Seed & { best: number }>();
  for (const s of signals) {
    const w = signalWeight(s, now);
    const cur = map.get(s.courseId) ?? { courseId: s.courseId, weight: 0, kind: s.kind, completed: false, followed: false, views: 0, best: -1 };
    cur.weight += w;
    if (w > cur.best) {
      cur.best = w;
      cur.kind = s.kind;
    }
    if (s.kind === 'ENROLLED' && s.completed) cur.completed = true;
    if (s.kind === 'VIEWED') cur.views = s.count ?? 1;
    if (s.kind === 'FOLLOWED') cur.followed = true;
    map.set(s.courseId, cur);
  }
  return [...map.values()].map(({ best: _b, ...s }) => s).sort((a, b) => b.weight - a.weight);
}

const STOP = new Set(['khoa', 'hoc', 'luyen', 'thi', 'tieng', 'anh', 'va', 'cho', 'cua', 'mon', 'the', 'and', 'of', 'chuyen', 'sau', 'toan', 'dien']);
/** Từ khoá tên khoá: bỏ dấu, chữ thường, bỏ từ chung chung */
export function tokens(title: string): Set<string> {
  const plain = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  return new Set(plain.split(/[^a-z0-9+]+/).map((t) => t.replace(/\+$/, '')).filter((t) => t.length >= 2 && !STOP.has(t)));
}
const jaccard = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return 0;
  let n = 0;
  a.forEach((t) => b.has(t) && n++);
  return n / (a.size + b.size - n);
};

const trackOf = (c: CourseFeat) => c.track ?? c.examType;
const levelIdx = (l: string | null) => (l ? CEFR.indexOf(l) : -1);

/** Độ giống 2 khoá (≈ 0…1) + lý do; `from` là khoá căn cứ, `to` là khoá được gợi ý (chiều trình độ có ý nghĩa) */
export function similarity(from: CourseFeat, to: CourseFeat): { sim: number; why: string[] } {
  let sim = 0;
  const why: string[] = [];
  const sameTrack = !!trackOf(from) && trackOf(from) === trackOf(to);
  if (sameTrack) sim += 0.35;
  if (from.examType && from.examType === to.examType) sim += 0.15;
  if (sameTrack && from.trackGroup && from.trackGroup === to.trackGroup) sim += 0.2;
  if (from.category === to.category) sim += 0.1;
  sim += 0.2 * jaccard(tokens(from.title), tokens(to.title));
  const a = levelIdx(from.level);
  const b = levelIdx(to.level);
  if (sameTrack && b >= 0) {
    if (a >= 0 && b === a + 1) {
      sim += 0.15;
      why.push(`Trình độ tiếp theo sau ${from.level}`);
    } else if (a >= 0 && b === a) sim += 0.08;
    else if (a >= 0 && b < a) sim -= 0.12 * (a - b);
  }
  if (sameTrack) why.push(`Cùng lộ trình ${TRACK_NAME[trackOf(to)!] ?? trackOf(to)}${to.level ? ` ${to.level}` : ''}`);
  return { sim: Math.max(0, sim), why };
}

/** Co-enrollment: cosine giữa tập học viên 2 khoá → 0…1 */
export const coScore = (common: number, nA: number, nB: number) => (common > 0 && nA > 0 && nB > 0 ? common / Math.sqrt(nA * nB) : 0);

export interface RankCtx {
  now?: Date;
  /** Kỳ thi trong mục tiêu đang bật của học viên */
  goalExam?: string | null;
  /** co.get(seedId)?.get(candidateId) = số học viên học cả 2 khoá */
  co: Map<string, Map<string, number>>;
  /** Khoá không gợi ý (đã học xong / đang học / lớp đang học) */
  exclude: Set<string>;
}

export interface Ranked {
  courseId: string;
  score: number;
  reasons: string[];
}

const popularity = (c: CourseFeat, maxStudents: number) => (maxStudents > 0 ? 0.1 * (Math.log1p(c.students) / Math.log1p(maxStudents)) : 0) + 0.02 * Math.min(5, c.rating);
const goalMatch = (c: CourseFeat, goal?: string | null) => !!goal && (c.track === goal || c.examType === goal);
const quote = (t: string) => `«${t}»`;
/** Lý do dự phòng: khoá có học viên → "Phổ biến…", chưa có → mô tả khoá (mục + trình độ) */
const fallbackReason = (c: CourseFeat) => {
  const name = TRACK_NAME[trackOf(c) ?? ''] ?? trackOf(c) ?? 'OrbiLingo';
  return c.students > 0 ? `Phổ biến với học viên ${name}` : `Khoá ${name}${c.level ? ` trình độ ${c.level}` : ''}`;
};

/** Lý do chính theo tín hiệu của khoá căn cứ */
function becauseOf(seed: Seed, title: string): string {
  if (seed.completed) return `Vì bạn đã học xong ${quote(title)}`;
  switch (seed.kind) {
    case 'FOLLOWED':
      return `Vì bạn đang theo dõi ${quote(title)}`;
    case 'VIEWED':
      return `Vì bạn đã xem ${quote(title)}`;
    default:
      return `Vì bạn đang học ${quote(title)}`;
  }
}

/** Xếp hạng khoá cho học viên. Chưa có tín hiệu → theo mục tiêu + độ phổ biến (cold start). */
export function rankForUser(courses: CourseFeat[], seeds: Seed[], ctx: RankCtx): Ranked[] {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const maxStudents = Math.max(0, ...courses.map((c) => c.students));
  const known = seeds.filter((s) => byId.has(s.courseId));
  const out: Ranked[] = [];

  for (const c of courses) {
    if (ctx.exclude.has(c.id)) continue;
    const self = known.find((s) => s.courseId === c.id);
    const reasons: { r: string; w: number }[] = [];
    let score = popularity(c, maxStudents);

    if (!known.length) {
      // cold start
      score += goalMatch(c, ctx.goalExam) ? 0.5 : 0;
      score += c.isFree ? 0.03 : 0;
      reasons.push({ r: fallbackReason(c), w: c.students > 0 ? 2 : 1 });
      if (goalMatch(c, ctx.goalExam)) reasons.push({ r: `Đúng mục tiêu ${ctx.goalExam} của bạn`, w: 1.5 });
      if (c.isFree) reasons.push({ r: 'Miễn phí', w: 0.1 });
    } else {
      // content-based: trung bình có trọng số độ giống với các khoá căn cứ (trừ chính nó)
      const others = known.filter((s) => s.courseId !== c.id);
      const ow = others.reduce((a, s) => a + s.weight, 0) || 1;
      let best: { seed: Seed; part: number; sim: number; why: string[] } | null = null;
      let content = 0;
      let co = 0;
      let bestCo: { seed: Seed; v: number } | null = null;
      for (const s of others) {
        const { sim, why } = similarity(byId.get(s.courseId)!, c);
        const part = (s.weight / ow) * sim;
        content += part;
        if (!best || part > best.part) best = { seed: s, part, sim, why };
        const common = ctx.co.get(s.courseId)?.get(c.id) ?? 0;
        const v = coScore(common, byId.get(s.courseId)!.students, c.students) * (s.weight / ow);
        co += v;
        if (v > 0 && (!bestCo || v > bestCo.v)) bestCo = { seed: s, v };
      }
      score += content + 0.5 * co;
      // chỉ nêu "Vì bạn …" khi khoá căn cứ thật sự gần (cùng lộ trình / nhiều điểm chung)
      if (best && best.sim >= 0.3) {
        reasons.push({ r: becauseOf(best.seed, byId.get(best.seed.courseId)!.title), w: best.part + 0.2 });
        best.why.forEach((r, i) => reasons.push({ r, w: best!.part - 0.01 * (i + 1) }));
      }
      if (bestCo) reasons.push({ r: `Học viên học ${quote(byId.get(bestCo.seed.courseId)!.title)} cũng học khoá này`, w: 0.5 * bestCo.v + 0.15 });
      if (goalMatch(c, ctx.goalExam)) {
        score += 0.15;
        reasons.push({ r: `Đúng mục tiêu ${ctx.goalExam} của bạn`, w: 0.1 });
      }
      // tín hiệu với chính khoá này
      if (self?.followed) {
        score += 0.1;
        reasons.push({ r: 'Bạn đang theo dõi khoá này', w: 1 });
      } else if (self && self.views > 0) {
        // đã xem nhưng chưa học → vẫn gợi ý, xếp sau khoá mới một chút
        score -= 0.05;
        reasons.push({ r: self.views > 1 ? `Bạn đã xem khoá này ${self.views} lần` : 'Bạn đã xem khoá này', w: 0.6 });
      }
      if (!reasons.length) reasons.push({ r: fallbackReason(c), w: 0 });
    }
    const uniq = [...new Map(reasons.sort((a, b) => b.w - a.w).map((x) => [x.r, x])).values()].map((x) => x.r);
    out.push({ courseId: c.id, score: Math.round(score * 1000) / 1000, reasons: uniq.slice(0, 3) });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Khoá liên quan tới một khoá (trang chi tiết): độ giống + co-enrollment + phổ biến, không cần tín hiệu người dùng */
export function rankRelated(base: CourseFeat, courses: CourseFeat[], co: Map<string, number>): Ranked[] {
  const maxStudents = Math.max(0, ...courses.map((c) => c.students));
  return courses
    .filter((c) => c.id !== base.id)
    .map((c) => {
      const { sim, why } = similarity(base, c);
      const v = coScore(co.get(c.id) ?? 0, base.students, c.students);
      const reasons = [...why];
      if (v > 0) reasons.unshift(`Học viên học ${quote(base.title)} cũng học khoá này`);
      if (!reasons.length) reasons.push(fallbackReason(c));
      return { courseId: c.id, score: Math.round((sim + 0.5 * v + popularity(c, maxStudents)) * 1000) / 1000, reasons: reasons.slice(0, 3) };
    })
    .sort((a, b) => b.score - a.score);
}
