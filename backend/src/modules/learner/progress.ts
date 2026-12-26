/** Tiến độ, hoạt động hằng ngày, thành tích, bảng xếp hạng — tính hoàn toàn từ dữ liệu thật. */
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { handler, me, parse } from '../../core/http';
import { addDays, initials, resolveDailyGoal, isListeningPart, partToFe, vnDate, vnWeekStart } from './learner.shared';
import { buildInsights } from './insights';
import { streakOf } from './motivation';
import { srsDueWhere } from './learner.shared';
import { vnYmd } from '../../core/dto';

export const progressRouter = Router();

// ---------------- Thành tích (danh mục hằng số, tiến độ tính từ DB) ----------------
type Rarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
interface AchievementDef {
  code: string;
  title: string;
  description: string;
  icon: string;
  total: number;
  rarity: Rarity;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { code: 'FIRST_TEST', title: 'Bước chân đầu tiên', description: 'Hoàn thành bài làm đầu tiên', icon: 'Rocket', total: 1, rarity: 'COMMON' },
  { code: 'STREAK_7', title: 'Chuỗi 7 ngày', description: 'Học liên tục 7 ngày', icon: 'Flame', total: 7, rarity: 'COMMON' },
  { code: 'STREAK_30', title: 'Chiến binh 30 ngày', description: 'Học liên tục 30 ngày', icon: 'Zap', total: 30, rarity: 'RARE' },
  { code: 'MISTAKE_HUNTER_50', title: 'Thợ săn lỗi', description: 'Giải quyết 50 câu trong Sổ tay lỗi sai', icon: 'Target', total: 50, rarity: 'RARE' },
  { code: 'VOCAB_500', title: 'Bậc thầy từ vựng', description: 'Thuộc 500 từ vựng', icon: 'Library', total: 500, rarity: 'EPIC' },
  { code: 'SCORE_700', title: 'Vượt mốc 700', description: 'Đạt 700+ trong bài thi thử TOEIC', icon: 'Trophy', total: 1, rarity: 'EPIC' },
  { code: 'NIGHT_OWL_5', title: 'Cú đêm chăm chỉ', description: 'Học sau 22h trong 5 ngày', icon: 'Moon', total: 5, rarity: 'COMMON' },
  { code: 'PERFECT_20', title: 'Hoàn hảo', description: 'Đạt 100% một bài luyện tập 20+ câu', icon: 'Gem', total: 1, rarity: 'LEGENDARY' },
  { code: 'TOP10_WEEK', title: 'Top 10 tuần', description: 'Vào top 10 bảng xếp hạng tuần', icon: 'Medal', total: 1, rarity: 'EPIC' },
  { code: 'CONTRIBUTOR_5', title: 'Người đóng góp', description: 'Báo cáo 5 câu hỏi có vấn đề được duyệt', icon: 'Wrench', total: 5, rarity: 'RARE' },
  // Theo kỹ năng
  { code: 'LISTEN_300', title: 'Đôi tai vàng', description: 'Trả lời đúng 300 câu Nghe', icon: 'Headphones', total: 300, rarity: 'RARE' },
  { code: 'READ_300', title: 'Mọt sách', description: 'Trả lời đúng 300 câu Đọc', icon: 'BookOpen', total: 300, rarity: 'RARE' },
  { code: 'WRITE_10', title: 'Ngòi bút chăm chỉ', description: 'Nộp 10 bài Viết', icon: 'PenTool', total: 10, rarity: 'COMMON' },
  { code: 'SPEAK_10', title: 'Tự tin cất lời', description: 'Nộp 10 bài Nói', icon: 'Mic', total: 10, rarity: 'COMMON' },
  { code: 'REVIEW_1000', title: 'Bền bỉ ôn tập', description: 'Ôn 1.000 thẻ đúng lịch', icon: 'Brain', total: 1000, rarity: 'EPIC' },
  { code: 'WEEK_GOAL_4', title: 'Đều như vắt chanh', description: 'Đạt mục tiêu ngày ít nhất 5 ngày/tuần trong 4 tuần', icon: 'CalendarClock', total: 4, rarity: 'RARE' },
];

/**
 * Tiến độ các huy hiệu CHƯA đạt (huy hiệu đã đạt không cần đếm lại). Mỗi truy vấn đếm dừng ở ngưỡng của huy hiệu (LIMIT total)
 * → chi phí giới hạn, không quét toàn bộ lịch sử làm bài sau mỗi lần nộp.
 */
async function achievementProgress(userId: string, need: Set<string>): Promise<Record<string, number>> {
  const total = (code: string) => ACHIEVEMENTS.find((a) => a.code === code)!.total;
  const want = (...codes: string[]) => codes.some((c) => need.has(c));
  const n = (r: { n: bigint }[]) => Number(r[0]?.n ?? 0);
  const skip = Promise.resolve(0);
  const [user, completed, resolved, mastered, best, night, perfect, contributed, weekRank, listen, read, write, speak, cards, weeks] = await Promise.all([
    want('STREAK_7', 'STREAK_30') ? prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { streakLongest: true } }) : Promise.resolve({ streakLongest: 0 }),
    want('FIRST_TEST') ? prisma.examAttempt.count({ where: { userId, status: { in: ['COMPLETED', 'GRADING'] } }, take: 1 }) : skip,
    // gỡ bằng tay ("Đã hiểu") không tính — huy hiệu dành cho câu sai được làm lại đúng / ôn thuộc
    want('MISTAKE_HUNTER_50') ? prisma.mistakeEntry.count({ where: { userId, isResolved: true, OR: [{ resolvedBy: null }, { resolvedBy: { not: 'USER' } }] }, take: total('MISTAKE_HUNTER_50') }) : skip,
    want('VOCAB_500') ? prisma.srsCard.count({ where: { userId, wordId: { not: null }, status: 'MASTERED' }, take: total('VOCAB_500') }) : skip,
    want('SCORE_700')
      ? prisma.examAttempt.count({ where: { userId, mode: 'FULL', status: 'COMPLETED', test: { examType: 'TOEIC' }, scoreTotal: { gte: 700 } }, take: 1 })
      : skip,
    want('NIGHT_OWL_5')
      ? prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT DISTINCT (submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM exam_attempts
           WHERE user_id = ${userId}::uuid AND submitted_at IS NOT NULL AND extract(hour FROM submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh') >= 22 LIMIT ${total('NIGHT_OWL_5')}) t`.then(n)
      : skip,
    want('PERFECT_20')
      ? prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT 1 FROM exam_attempts WHERE user_id = ${userId}::uuid AND status = 'COMPLETED' AND total_count >= 20 AND correct_count = total_count LIMIT 1) t`.then(n)
      : skip,
    want('CONTRIBUTOR_5') ? prisma.ticket.count({ where: { userId, category: 'ACADEMIC', status: 'RESOLVED' }, take: total('CONTRIBUTOR_5') }) : skip,
    want('TOP10_WEEK') ? weeklyRankOf(userId) : Promise.resolve(null),
    want('LISTEN_300')
      ? prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT 1 FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
          WHERE e.user_id = ${userId}::uuid AND a.is_correct AND (q.part::text ~ '^TOEIC_P[1-4]$' OR q.part::text LIKE 'VSTEP_L%') LIMIT ${total('LISTEN_300')}) t`.then(n)
      : skip,
    want('READ_300')
      ? prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT 1 FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
          WHERE e.user_id = ${userId}::uuid AND a.is_correct AND (q.part::text ~ '^TOEIC_P[5-7]$' OR q.part::text LIKE 'VSTEP_R%') LIMIT ${total('READ_300')}) t`.then(n)
      : skip,
    want('WRITE_10')
      ? prisma.$queryRaw<{ n: bigint }[]>`SELECT
          (SELECT count(*) FROM (SELECT 1 FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
            WHERE e.user_id = ${userId}::uuid AND q.type = 'ESSAY' AND coalesce(a.text_answer, '') <> '' AND e.status <> 'IN_PROGRESS' LIMIT ${total('WRITE_10')}) t)
          + (SELECT count(*) FROM assignment_submissions s JOIN assignments g ON g.id = s.assignment_id
            WHERE s.student_id = ${userId}::uuid AND g.type = 'ESSAY' AND s.status IN ('SUBMITTED', 'LATE', 'GRADED')) AS n`.then(n)
      : skip,
    want('SPEAK_10')
      ? prisma.$queryRaw<{ n: bigint }[]>`SELECT
          (SELECT count(*) FROM (SELECT 1 FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id
            WHERE e.user_id = ${userId}::uuid AND a.audio_url IS NOT NULL AND e.status <> 'IN_PROGRESS' LIMIT ${total('SPEAK_10')}) t)
          + (SELECT count(*) FROM assignment_submissions s JOIN assignments g ON g.id = s.assignment_id
            WHERE s.student_id = ${userId}::uuid AND g.type = 'SPEAKING' AND s.status IN ('SUBMITTED', 'LATE', 'GRADED')) AS n`.then(n)
      : skip,
    want('REVIEW_1000') ? prisma.dailyActivity.aggregate({ where: { userId }, _sum: { cardsReviewed: true } }).then((r) => r._sum.cardsReviewed ?? 0) : skip,
    want('WEEK_GOAL_4')
      ? prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM (SELECT date_trunc('week', activity_date) w FROM daily_activities
          WHERE user_id = ${userId}::uuid AND goal_met GROUP BY 1 HAVING count(*) >= 5) t`.then(n)
      : skip,
  ]);
  return {
    FIRST_TEST: completed,
    STREAK_7: user.streakLongest,
    STREAK_30: user.streakLongest,
    MISTAKE_HUNTER_50: resolved,
    VOCAB_500: mastered,
    SCORE_700: best,
    NIGHT_OWL_5: night,
    PERFECT_20: perfect,
    TOP10_WEEK: weekRank !== null && weekRank <= 10 ? 1 : 0,
    CONTRIBUTOR_5: contributed,
    LISTEN_300: listen,
    READ_300: read,
    WRITE_10: write,
    SPEAK_10: speak,
    REVIEW_1000: cards,
    WEEK_GOAL_4: weeks,
  };
}

/** Tính lại tiến độ huy hiệu chưa đạt, lưu user_achievements; tạo thông báo khi đạt huy hiệu mới. */
export async function evaluateAchievements(userId: string) {
  const current = await prisma.userAchievement.findMany({ where: { userId } });
  const cur = new Map(current.map((c) => [c.achievementCode, c]));
  const need = new Set(ACHIEVEMENTS.filter((d) => !cur.get(d.code)?.earnedAt).map((d) => d.code));
  if (!need.size) return;
  const prog = await achievementProgress(userId, need);
  for (const def of ACHIEVEMENTS) {
    if (!need.has(def.code)) continue;
    const p = Math.min(def.total, prog[def.code] ?? 0);
    const prev = cur.get(def.code);
    const earned = p >= def.total;
    if (prev && prev.progress === p && !earned) continue;
    await prisma.userAchievement
      .upsert({ where: { userId_achievementCode: { userId, achievementCode: def.code } }, create: { userId, achievementCode: def.code, progress: p }, update: { progress: p } })
      .catch(() => prisma.userAchievement.updateMany({ where: { userId, achievementCode: def.code }, data: { progress: p } })); // 2 lần tính song song tạo trùng
    if (!earned) continue;
    // claim nguyên tử: chỉ một lần tính ghi mốc đạt + gửi thông báo (nộp bài và mở trang huy hiệu cùng lúc)
    const claim = await prisma.userAchievement.updateMany({ where: { userId, achievementCode: def.code, earnedAt: null }, data: { earnedAt: new Date() } });
    if (claim.count)
      await prisma.notification.create({
        data: { userId, type: 'ACHIEVEMENT', title: `Huy hiệu mới: ${def.title}`, message: def.description, link: '/app/achievements' },
      });
  }
}

progressRouter.get(
  '/achievements',
  handler(async (req) => {
    const userId = me(req).id;
    await evaluateAchievements(userId);
    const rows = await prisma.userAchievement.findMany({ where: { userId } });
    const map = new Map(rows.map((r) => [r.achievementCode, r]));
    return ACHIEVEMENTS.map((d) => {
      const r = map.get(d.code);
      return {
        id: d.code,
        title: d.title,
        description: d.description,
        icon: d.icon,
        earned: !!r?.earnedAt,
        earnedAt: vnYmd(r?.earnedAt),
        progress: r?.progress ?? 0,
        total: d.total,
        rarity: d.rarity,
      };
    });
  })
);

// ---------------- Bảng xếp hạng ----------------
type Period = 'week' | 'month' | 'all';
function periodRange(p: Period, back = 0): { from: Date; to: Date } | null {
  if (p === 'all') return null;
  if (p === 'week') {
    const from = addDays(vnWeekStart(), -7 * back);
    return { from, to: addDays(from, 7) };
  }
  const d = vnDate();
  const from = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1));
  return { from, to: new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1)) };
}

/** Danh sách (userId, điểm) đã sắp xếp; chỉ học viên cho phép hiện trên BXH */
async function ranking(p: Period, back = 0) {
  const r = periodRange(p, back);
  if (!r) {
    // NOT + JSON path của Prisma loại cả user CHƯA có cài đặt (path NULL) → lọc bằng SQL như kỳ tuần/tháng: thiếu cài đặt = hiện
    const users = await prisma.$queryRaw<{ id: string; xp: number }[]>`
      SELECT u.id::text AS id, u.xp_total AS xp FROM users u
      WHERE u.role = 'STUDENT' AND u.deleted_at IS NULL AND u.status = 'ACTIVE' AND u.xp_total > 0
        AND coalesce((u.settings->>'showOnLeaderboard')::boolean, true)
      ORDER BY u.xp_total DESC, u.id LIMIT 200`;
    return users.map((u) => ({ userId: u.id, points: Number(u.xp) }));
  }
  const rows = await prisma.$queryRaw<{ user_id: string; points: bigint }[]>`
    SELECT d.user_id, SUM(d.xp) AS points FROM daily_activities d JOIN users u ON u.id = d.user_id
    WHERE d.activity_date >= ${r.from.toISOString().slice(0, 10)}::date AND d.activity_date < ${r.to.toISOString().slice(0, 10)}::date AND u.role = 'STUDENT' AND u.deleted_at IS NULL AND u.status = 'ACTIVE'
      AND coalesce((u.settings->>'showOnLeaderboard')::boolean, true)
    GROUP BY d.user_id HAVING SUM(d.xp) > 0 ORDER BY points DESC LIMIT 200`;
  return rows.map((x) => ({ userId: x.user_id, points: Number(x.points) }));
}

/**
 * Giải đấu tuần: hạng giải = XP TUẦN TRƯỚC (XP đã qua trần mỗi nguồn / ngày); trong tuần chỉ so với người cùng giải.
 * XP tuần này quyết định giải tuần sau (tự lên / xuống giải, không cần lưu trạng thái).
 */
export const LEAGUES = [
  { key: 'BRONZE', label: 'Đồng', min: 0 },
  { key: 'SILVER', label: 'Bạc', min: 150 },
  { key: 'GOLD', label: 'Vàng', min: 400 },
  { key: 'PLATINUM', label: 'Bạch kim', min: 800 },
  { key: 'DIAMOND', label: 'Kim cương', min: 1500 },
] as const;
export const leagueOf = (weekXp: number) => [...LEAGUES].reverse().find((l) => weekXp >= l.min)!;

async function prevWeekXp(userIds: string[]) {
  const r = periodRange('week', 1)!;
  if (!userIds.length) return new Map<string, number>();
  const rows = await prisma.$queryRaw<{ user_id: string; points: bigint }[]>`
    SELECT user_id::text, SUM(xp) AS points FROM daily_activities
    WHERE user_id = ANY(${userIds}::uuid[]) AND activity_date >= ${r.from.toISOString().slice(0, 10)}::date AND activity_date < ${r.to.toISOString().slice(0, 10)}::date
    GROUP BY user_id`;
  return new Map(rows.map((x) => [x.user_id, Number(x.points)]));
}

async function weeklyRankOf(userId: string) {
  const list = await ranking('week');
  const i = list.findIndex((x) => x.userId === userId);
  return i < 0 ? null : i + 1;
}

progressRouter.get(
  '/leaderboard',
  handler(async (req) => {
    const userId = me(req).id;
    const { period, limit, scope } = parse(
      z.object({ period: z.enum(['week', 'month', 'all']).default('week'), limit: z.coerce.number().int().min(3).max(100).default(20), scope: z.enum(['all', 'league']).default('all') }),
      req.query
    );
    const [full, prev] = await Promise.all([ranking(period), period === 'all' ? Promise.resolve([]) : ranking(period, 1)]);
    // giải đấu (chỉ kỳ tuần): giải của từng người theo XP tuần trước
    const prevXp = period === 'week' ? await prevWeekXp([...new Set([...full.map((x) => x.userId), userId])]) : new Map<string, number>();
    const myLeague = period === 'week' ? leagueOf(prevXp.get(userId) ?? 0) : null;
    const list = myLeague && scope === 'league' ? full.filter((x) => leagueOf(prevXp.get(x.userId) ?? 0).key === myLeague.key) : full;
    const prevRank = new Map(prev.map((x, i) => [x.userId, i + 1]));
    const ids = list.slice(0, limit).map((x) => x.userId);
    const myIdx = list.findIndex((x) => x.userId === userId);
    if (myIdx >= limit) ids.push(userId);
    const [users, goals] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true, avatarUrl: true, streakCurrent: true, lastStudyDate: true, settings: true } }),
      prisma.learningGoal.findMany({ where: { userId: { in: ids }, isActive: true } }),
    ]);
    const umap = new Map(users.map((u) => [u.id, u]));
    const gmap = new Map(goals.map((g) => [g.userId, g]));
    const entries = ids.map((id) => {
      const idx = list.findIndex((x) => x.userId === id);
      const u = umap.get(id)!;
      const g = gmap.get(id);
      const pr = prevRank.get(id);
      return {
        rank: idx + 1,
        name: u.fullName,
        initials: initials(u.fullName),
        avatarUrl: u.avatarUrl ?? undefined,
        points: list[idx].points,
        streak: streakOf(u),
        delta: pr ? pr - (idx + 1) : 0,
        target: g ? `${g.examType} ${g.targetScore ?? g.targetLevel ?? ''}`.trim() : '',
        league: period === 'week' ? leagueOf(prevXp.get(id) ?? 0).key : undefined,
        isMe: id === userId,
      };
    });
    const myPoints = full.find((x) => x.userId === userId)?.points ?? 0;
    const next = myLeague ? LEAGUES.find((l) => l.min > myLeague.min) : undefined;
    return {
      period,
      scope,
      entries,
      myRank: myIdx < 0 ? null : myIdx + 1,
      // giải hiện tại + XP tuần này cần để tuần sau lên giải kế (giữ giải: đạt mức tối thiểu của giải hiện tại)
      league: myLeague ? { key: myLeague.key, label: myLeague.label, weekPoints: myPoints, next: next ? { key: next.key, label: next.label, need: Math.max(0, next.min - myPoints) } : null, keepNeed: Math.max(0, myLeague.min - myPoints) } : null,
    };
  })
);

// ---------------- Tổng quan tiến độ ----------------
progressRouter.get(
  '/progress',
  handler(async (req) => {
    const userId = me(req).id;
    const today = vnDate();
    const from112 = addDays(today, -16 * 7 + 1);
    const [user, acts, fullAttempts, answerStats, cardsDue, mistakesOpen, attemptsCount, wordsMastered, speed] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      prisma.dailyActivity.findMany({ where: { userId, activityDate: { gte: from112 } }, orderBy: { activityDate: 'asc' } }),
      prisma.examAttempt.findMany({
        where: { userId, mode: 'FULL', status: 'COMPLETED' },
        include: { test: { select: { examType: true } } },
        orderBy: { submittedAt: 'asc' },
        take: 50,
      }),
      prisma.$queryRaw<{ part: string; skill: string; correct: bigint; total: bigint }[]>`
        SELECT q.part::text AS part, q.skill::text AS skill,
               count(*) FILTER (WHERE a.is_correct) AS correct, count(*) AS total
        FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
        WHERE e.user_id = ${userId}::uuid AND a.is_correct IS NOT NULL AND a.selected IS NOT NULL GROUP BY q.part, q.skill`,
      prisma.srsCard.count({ where: srsDueWhere(userId) }),
      prisma.mistakeEntry.count({ where: { userId, isResolved: false } }),
      prisma.examAttempt.count({ where: { userId, status: { in: ['COMPLETED', 'GRADING'] } } }),
      prisma.srsCard.count({ where: { userId, wordId: { not: null }, status: 'MASTERED' } }),
      prisma.$queryRaw<{ avg_ms: number | null }[]>`SELECT avg(a.time_spent_ms) AS avg_ms FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id
        WHERE e.user_id = ${userId}::uuid AND a.time_spent_ms > 0`,
    ]);

    const actMap = new Map(acts.map((a) => [a.activityDate.toISOString().slice(0, 10), a]));
    /** Phút học thật của ngày: phút làm bài chỉ tính câu hỏi / bài học — cộng cả giây ôn thẻ (study_seconds); có hoạt động thì ≥ 1 phút */
    const studyMinutes = (a?: (typeof acts)[number]) => {
      if (!a) return 0;
      const sec = Object.values((a.studySeconds ?? {}) as Record<string, number>).reduce((x, y) => x + (Number(y) || 0), 0);
      const m = Math.max(a.minutes, Math.round(sec / 60));
      return m || (a.cardsReviewed || a.questionsAnswered || a.lessonsCompleted ? 1 : 0);
    };
    const dailyActivity = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6).toISOString().slice(0, 10);
      const a = actMap.get(d);
      return { date: d, minutes: studyMinutes(a), questions: a?.questionsAnswered ?? 0 };
    });
    const heatmap: Record<string, number> = {};
    for (let i = 0; i < 16 * 7; i++) {
      const d = addDays(today, -i).toISOString().slice(0, 10);
      heatmap[d] = studyMinutes(actMap.get(d));
    }

    // Accuracy theo Part (SKILL_SCORES) và theo kỹ năng (RADAR)
    const byPart = new Map<string, { c: number; t: number }>();
    const bySkill = { Listening: { c: 0, t: 0 }, Reading: { c: 0, t: 0 }, Grammar: { c: 0, t: 0 }, Vocabulary: { c: 0, t: 0 } };
    for (const r of answerStats) {
      const fe = partToFe(r.part as never);
      const agg = byPart.get(fe) ?? { c: 0, t: 0 };
      agg.c += Number(r.correct);
      agg.t += Number(r.total);
      byPart.set(fe, agg);
      const key = r.skill === 'GRAMMAR' || r.part === 'TOEIC_P5' ? 'Grammar' : r.skill === 'VOCABULARY' ? 'Vocabulary' : isListeningPart(r.part as never) ? 'Listening' : 'Reading';
      bySkill[key].c += Number(r.correct);
      bySkill[key].t += Number(r.total);
    }
    const pct = (x: { c: number; t: number }) => (x.t ? Math.round((x.c / x.t) * 100) : 0);
    const partOrder = ['PART_1', 'PART_2', 'PART_3', 'PART_4', 'PART_5', 'PART_6', 'PART_7', 'VSTEP_LISTENING', 'VSTEP_READING'];
    const skillScores = partOrder.filter((p) => byPart.has(p)).map((p) => ({ skill: p.startsWith('PART_') ? `Part ${p.slice(5)}` : p.replace('VSTEP_', 'VSTEP ').toLowerCase().replace(/^vstep (\w)/, (_, c) => `VSTEP ${c.toUpperCase()}`), score: pct(byPart.get(p)!), max: 100 }));
    const avgSec = speed[0]?.avg_ms ? Number(speed[0].avg_ms) / 1000 : null;
    // hasData = false: kỹ năng chưa có câu nào → giá trị 0 chỉ để vẽ trục, giao diện ghi rõ "chưa có dữ liệu"
    const radar = [
      { label: 'Nghe', value: pct(bySkill.Listening), hasData: bySkill.Listening.t > 0 },
      { label: 'Đọc', value: pct(bySkill.Reading), hasData: bySkill.Reading.t > 0 },
      { label: 'Ngữ pháp', value: pct(bySkill.Grammar), hasData: bySkill.Grammar.t > 0 },
      { label: 'Từ vựng', value: pct(bySkill.Vocabulary), hasData: bySkill.Vocabulary.t > 0 },
      // Tốc độ: 30 giây/câu = 100, mỗi giây chậm hơn trừ 2 điểm
      { label: 'Tốc độ', value: avgSec === null ? 0 : Math.max(0, Math.min(100, Math.round(100 - (avgSec - 30) * 2))), hasData: avgSec !== null },
    ];

    const toeicHistory = fullAttempts.filter((a) => a.test?.examType === 'TOEIC').map((a) => Number(a.scoreTotal ?? 0));
    const vstepHistory = fullAttempts.filter((a) => a.test?.examType === 'VSTEP').map((a) => Number(a.scoreTotal ?? 0));
    const totalMinutes = await prisma.dailyActivity.aggregate({ where: { userId }, _sum: { minutes: true, questionsAnswered: true } });
    const dailyGoalMinutes = await resolveDailyGoal(prisma, userId, user.settings);
    const goal = await prisma.learningGoal.findFirst({ where: { userId, isActive: true }, select: { examType: true, targetScore: true, targetLevel: true, studyDays: true } });
    // Điểm dự đoán + gợi ý tuần này
    const insights = await buildInsights(userId, {
      cardsDue,
      mistakesOpen,
      weekMinutes: dailyActivity.reduce((a, d) => a + d.minutes, 0),
      dailyGoal: dailyGoalMinutes,
      studyDaysInWeek: goal?.studyDays?.length ? goal.studyDays.length : 7,
      target: goal ? { examType: goal.examType, score: String(goal.targetScore ?? goal.targetLevel ?? '') } : null,
    });
    return {
      insights,
      dailyActivity,
      heatmap,
      scoreHistory: toeicHistory.slice(-7),
      vstepScoreHistory: vstepHistory.slice(-7),
      skillScores,
      radar,
      totals: {
        minutes: totalMinutes._sum.minutes ?? 0,
        questions: totalMinutes._sum.questionsAnswered ?? 0,
        attempts: attemptsCount,
        streak: streakOf(user),
        longestStreak: user.streakLongest,
        xp: user.xpTotal,
        cardsDue,
        mistakesOpen,
        wordsMastered,
        bestToeic: toeicHistory.length ? Math.max(...toeicHistory) : null,
        latestToeic: toeicHistory.at(-1) ?? null,
        todayMinutes: actMap.get(today.toISOString().slice(0, 10))?.minutes ?? 0,
        dailyGoalMinutes,
      },
    };
  })
);

// (Đã bỏ POST /activity: nhận số phút tuỳ ý và cộng XP = số phút, không trang nào gọi → chỉ dùng được để cày XP bảng xếp hạng.
//  Thời gian học ghi ở chính các luồng học: nộp bài, ôn thẻ, học bài, chép chính tả, luyện dịch.)
