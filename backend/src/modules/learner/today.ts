/**
 * Kế hoạch học hôm nay + tiến độ tới mục tiêu.
 *   GET /learner/today → { date, restDay, minutesGoal, minutesDone, tasks[], pace }
 *
 * Nhiệm vụ sinh tự động theo thứ tự ưu tiên rồi cắt theo ngân sách phút/ngày của mục tiêu (fitBudget):
 *   1. REVIEW   — thẻ đến hạn (sổ từ, câu sai, flashcard khoá học) — ôn đúng hạn rẻ nhất, làm trước
 *   2. SESSION  — buổi học hôm nay của khoá đang học (hoặc học bù buổi đã lỡ)
 *   3. WEAK     — luyện 15 câu phần yếu nhất 30 ngày (đúng kỳ thi mục tiêu)
 *   4. MISTAKES — làm lại câu sai khi tồn ≥ 5
 *   5. PATH     — các bước kế tiếp của lộ trình ĐÚNG THỨ TỰ (tới khi đủ ngân sách, tối đa 6) — xếp ngay sau ôn thẻ / buổi học,
 *                 trước các nhiệm vụ bổ trợ (3, 4); bước ôn lỗi sai / thi thử của lộ trình thay cho 4 / 6
 *   6. TEST     — đề full khi ≥ 14 ngày chưa làm (tuỳ chọn, không tính vào ngân sách)
 * Ngân sách phút hôm nay tự cân đối (pace.ts → adaptiveBudget): 7 ngày qua học thiếu thì bù dần, học dư thì giảm.
 * Ngày nghỉ (không thuộc studyDays): chỉ giữ ôn thẻ đến hạn.
 * "Đã xong" tính từ dữ liệu thật trong ngày (giờ VN): câu trả lời theo Part, thẻ đã ôn, câu sai đã giải, bài học hoàn thành, đề full nộp.
 */
import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { handler, me } from '../../core/http';
import { addDays, goalFromSettings, partToFe, vnDate, vnDateStr, vnWeekStart } from './learner.shared';
import { liveStreak } from './motivation';
import { buildPlan } from './study-plan';
import { dueCourseCards } from './course-cards';
import { buildInsights } from './insights';
import { adaptiveBudget, computePace, fitBudget, trendPerWeek, VSTEP_MIN, type AdaptiveBudget, type BudgetDay, type Pace } from './pace';
import { extendPath, replanPath, syncPathProgress } from './path-sync';
import { checkpointMode, CHECKPOINT_FLEX_DAYS, effectiveMinutes, goalPlan, planPace, goalPlanReason, learningEfficiency, levelToScore, nextCheckpoint, rawMinutes, splitSkills, trajectory, type Checkpoint, type Efficiency, type GoalPlan, type SkillKey, type SkillShare, type TrajectoryPoint } from './goal-plan';
import { srsDueWhere } from './learner.shared';

export type TodayTaskKind = 'REVIEW' | 'SESSION' | 'WEAK' | 'MISTAKES' | 'PATH' | 'TEST' | 'SKILL';
export interface TodayTask {
  id: string;
  kind: TodayTaskKind;
  title: string;
  detail: string;
  /** vì sao hệ thống chọn nhiệm vụ này */
  reason: string;
  minutes: number;
  to: string;
  done: boolean;
  optional?: boolean;
  /** bước lộ trình chưa mở (phải xong bước trước) — hiện để biết trước, không bấm vào làm được */
  locked?: boolean;
  /** kỹ năng nhiệm vụ đóng góp (chia phút theo kỹ năng) */
  skill?: SkillKey;
}

const PART_NAME: Record<string, string> = { PART_1: 'Part 1 · Mô tả tranh', PART_2: 'Part 2 · Hỏi đáp', PART_3: 'Part 3 · Hội thoại', PART_4: 'Part 4 · Bài nói', PART_5: 'Part 5 · Câu chưa hoàn chỉnh', PART_6: 'Part 6 · Hoàn thành đoạn', PART_7: 'Part 7 · Đọc hiểu', VSTEP_LISTENING: 'VSTEP Nghe', VSTEP_READING: 'VSTEP Đọc' };
const practiceUrl = (fe: string) => (fe.startsWith('PART_') ? `/app/practice/session/${fe}` : '/app/practice?exam=VSTEP');
const DAY = 86400_000;
/** Part → kỹ năng (chia phút theo kỹ năng) */
const partSkill = (fe: string): SkillKey => (/PART_[1-4]$|VSTEP_LISTENING/.test(fe) ? 'LISTENING' : fe === 'VSTEP_WRITING' ? 'WRITING' : fe === 'VSTEP_SPEAKING' ? 'SPEAKING' : 'READING');
/** giây trung bình / câu đã làm (gồm đọc lời giải) — ước phút đã học theo kỹ năng trong ngày */
const SEC_PER_Q: Record<string, number> = { PART_1: 30, PART_2: 30, PART_3: 40, PART_4: 40, PART_5: 25, PART_6: 35, PART_7: 70, VSTEP_LISTENING: 45, VSTEP_READING: 75, VSTEP_WRITING: 900, VSTEP_SPEAKING: 240 };
const PATH_SKILL: Record<string, SkillKey> = { LISTENING: 'LISTENING', READING: 'READING', GRAMMAR: 'READING', VOCABULARY: 'VOCAB', WRITING: 'WRITING', SPEAKING: 'SPEAKING' };
/** 00:00 hôm nay giờ VN (UTC+7) */
const vnMidnight = () => new Date(vnDate().getTime() - 7 * 3600_000);

export async function buildToday(userId: string) {
  const today = vnDateStr();
  const start = vnMidnight();
  const since30 = new Date(Date.now() - 30 * DAY);
  await syncPathProgress(userId).catch(() => undefined);
  await replanPath(userId).catch(() => undefined);
  await extendPath(userId).catch(() => undefined);
  const [goal, user, act, acts, srsDue, courseDue, mistakesOpen, resolvedToday, partRows, todayRows, fulls, enrolls, path] = await Promise.all([
    prisma.learningGoal.findFirst({ where: { userId, isActive: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { settings: true, streakCurrent: true, lastStudyDate: true } }),
    prisma.dailyActivity.findUnique({ where: { userId_activityDate: { userId, activityDate: vnDate() } } }),
    // 1 năm hoạt động (trước hôm nay): cân đối 7 ngày, phút hiệu quả từ ngày đặt mục tiêu, tốc độ học cá nhân, biểu đồ, báo cáo tuần
    prisma.dailyActivity.findMany({ where: { userId, activityDate: { gte: addDays(vnDate(), -366), lt: vnDate() } }, select: { activityDate: true, minutes: true, studySeconds: true, planMinutes: true }, orderBy: { activityDate: 'asc' } }),
    prisma.srsCard.count({ where: srsDueWhere(userId) }),
    dueCourseCards(userId),
    prisma.mistakeEntry.count({ where: { userId, isResolved: false } }),
    // câu sai làm lại ĐÚNG hôm nay (lượt làm / ôn thẻ thuộc) — bấm "Đã hiểu" không tính
    prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM (
        SELECT m.id FROM mistake_entries m
        WHERE m.user_id = ${userId}::uuid AND (m.last_correct_at >= ${start} OR (m.resolved_at >= ${start} AND m.resolved_by IN ('RETRY', 'REVIEW', 'KEY_FIX')))
        UNION
        SELECT c.mistake_id FROM srs_review_logs l JOIN srs_cards c ON c.id = l.card_id
        WHERE l.user_id = ${userId}::uuid AND l.created_at >= ${start} AND c.mistake_id IS NOT NULL AND l.quality >= 3) x`.then((r) => Number(r[0]?.n ?? 0)),
    prisma.$queryRaw<{ part: string; correct: bigint; total: bigint }[]>`
      SELECT q.part::text AS part, count(*) FILTER (WHERE a.is_correct) AS correct, count(*) AS total
      FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
      WHERE e.user_id = ${userId}::uuid AND a.is_correct IS NOT NULL AND a.selected IS NOT NULL AND e.started_at >= ${since30} GROUP BY q.part`,
    prisma.$queryRaw<{ part: string; total: bigint }[]>`
      SELECT q.part::text AS part, count(DISTINCT a.question_id) AS total
      FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
      WHERE e.user_id = ${userId}::uuid
        -- chỉ câu CÓ trả lời (nộp bài tạo dòng rỗng cho câu bỏ trống; xoá lựa chọn thì selected về NULL)
        AND (a.selected IS NOT NULL OR a.text_answer IS NOT NULL OR a.audio_url IS NOT NULL)
        AND a.answered_at >= ${start}
      GROUP BY q.part`,
    prisma.examAttempt.findMany({
      where: { userId, mode: 'FULL', status: 'COMPLETED', scoreTotal: { not: null } },
      select: { submittedAt: true, scoreTotal: true, correctCount: true, totalCount: true, test: { select: { examType: true } } },
      // 30 đề MỚI NHẤT (desc + take) rồi đảo lại tăng dần — asc + take lấy nhầm 30 đề cũ nhất khi học viên làm > 30 đề
      orderBy: { submittedAt: 'desc' },
      take: 30,
    }).then((r) => r.reverse()),
    prisma.courseEnrollment.findMany({ where: { userId, completedAt: null, course: { deletedAt: null } }, select: { courseId: true }, orderBy: { updatedAt: 'desc' }, take: 2 }),
    // mục chưa xong + mục xong HÔM NAY (hiện "đã xong" trong kế hoạch hôm nay)
    prisma.learningPath.findFirst({ where: { userId, isActive: true }, include: { learningPathItemPaths: { where: { OR: [{ status: { not: 'COMPLETED' } }, { completedAt: { gte: start } }] }, orderBy: [{ phase: 'asc' }, { orderIndex: 'asc' }] } } }),
  ]);

  const exam: 'TOEIC' | 'VSTEP' = goal?.examType === 'VSTEP' ? 'VSTEP' : 'TOEIC';
  // cùng nguồn với resolveDailyGoal (mục tiêu học → cài đặt → 20)
  const baseMinutes = goal?.minutesPerDay || goalFromSettings(user.settings);
  const dowOf = (ymd: string) => ((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const isStudyDay = (ymd: string) => !goal?.studyDays?.length || goal.studyDays.includes(dowOf(ymd));
  const restDay = !isStudyDay(today);
  const insights = await buildInsights(userId, { cardsDue: 0, mistakesOpen: 0, weekMinutes: 0, dailyGoal: 0, target: null });
  const ymdOf = (d: Date) => d.toISOString().slice(0, 10);
  const effByDate = new Map(acts.map((a) => [ymdOf(a.activityDate), effectiveMinutes(a)]));
  // đề full hợp lệ của kỳ thi mục tiêu (bỏ bài nộp gần như trắng — < 10% câu đúng, dưới mức đoán bừa)
  const examFulls = fulls.filter((f) => f.test?.examType === exam && f.submittedAt && (f.correctCount ?? 0) >= f.totalCount * 0.1);
  // ---- Tốc độ học cá nhân: điểm đề full theo giờ học hiệu quả tích luỹ (goal-plan.ts → learningEfficiency)
  const cumAt = (ymd: string) => acts.reduce((a, r) => (ymdOf(r.activityDate) <= ymd ? a + (effByDate.get(ymdOf(r.activityDate)) ?? 0) : a), 0) / 60;
  const efficiency: Efficiency = learningEfficiency(
    exam,
    examFulls.filter((f) => Date.now() - f.submittedAt!.getTime() <= 365 * DAY).map((f) => ({ date: vnDateStr(f.submittedAt!), score: Number(f.scoreTotal), cumHours: cumAt(vnDateStr(f.submittedAt!)) }))
  );
  // ---- Ngân sách phút hôm nay
  //  GOAL    (có điểm mục tiêu + ngày thi + trình độ xuất phát): bù / giảm để về đích đúng ngày thi (goal-plan.ts)
  //  BALANCE (thiếu một trong ba): cân đối theo 7 ngày qua quanh mục tiêu phút/ngày (pace.ts → adaptiveBudget)
  type Budget = {
    mode: 'GOAL' | 'BALANCE';
    base: number;
    minutes: number;
    delta: number;
    reason: string | null;
    balance?: number;
    plan?: GoalPlan & {
      exam: 'TOEIC' | 'VSTEP';
      target: number;
      targetLabel: string;
      targetDate: string;
      startScore: number;
      startSource: 'GOAL' | 'FULL' | 'PREDICTED' | 'DEFAULT';
      efficiency: Efficiency;
      checkpoint: Checkpoint;
      trajectory: TrajectoryPoint[];
      scores: { date: string; score: number }[];
      /** phút hiệu quả hôm nay đã học (cùng thước đo với kế hoạch) */
      todayEffective: number;
    };
    /** thiếu gì để lập kế hoạch về đích (BALANCE): ngày thi / điểm mục tiêu */
    missing?: ('TARGET_DATE' | 'TARGET')[];
  };
  let budget: Budget | null = null;
  if (goal) {
    const exam0: 'TOEIC' | 'VSTEP' = goal.examType === 'VSTEP' ? 'VSTEP' : 'TOEIC';
    const tgt = exam0 === 'TOEIC' ? goal.targetScore ?? null : goal.targetLevel ? VSTEP_MIN[goal.targetLevel] ?? null : null;
    // trình độ xuất phát: lưu ở mục tiêu → đề full gần nhất TRƯỚC ngày đặt mục tiêu → điểm dự đoán → mức nền (TOEIC 300 / VSTEP A2)
    const fullBefore = fulls.filter((f) => f.test?.examType === exam0 && f.submittedAt && f.submittedAt < goal.createdAt && (f.correctCount ?? 0) >= f.totalCount * 0.1).at(-1);
    const predicted0 = exam0 === 'TOEIC' ? insights.toeic?.total ?? null : insights.vstep?.total ?? null;
    const fromGoal = levelToScore(exam0, goal.currentLevel);
    const [startScore, startSource]: [number, 'GOAL' | 'FULL' | 'PREDICTED' | 'DEFAULT'] =
      fromGoal !== null ? [fromGoal, 'GOAL'] : fullBefore ? [Number(fullBefore.scoreTotal), 'FULL'] : predicted0 !== null ? [predicted0, 'PREDICTED'] : [exam0 === 'TOEIC' ? 300 : 3, 'DEFAULT'];
    const targetDate = goal.targetDate ? goal.targetDate.toISOString().slice(0, 10) : null;
    if (tgt !== null && targetDate) {
      // điểm thật = đề full cùng kỳ thi nộp SAU ngày đặt mục tiêu (bỏ bài nộp gần như trắng)
      const measuredRow = fulls.filter((f) => f.test?.examType === exam0 && f.submittedAt && f.submittedAt >= goal.createdAt && (f.correctCount ?? 0) >= f.totalCount * 0.1).at(-1);
      const startDate = vnDateStr(goal.createdAt);
      // phút HIỆU QUẢ (có trọng số chất lượng) từ ngày đặt mục tiêu tới hết hôm qua
      const doneEff = acts.reduce((a, r) => (ymdOf(r.activityDate) >= startDate ? a + (effByDate.get(ymdOf(r.activityDate)) ?? 0) : a), 0);
      const input = { exam: exam0, base: baseMinutes, start: startScore, measured: measuredRow ? Number(measuredRow.scoreTotal) : null, target: tgt, studyDays: goal.studyDays ?? [], startDate, today, targetDate, doneMinutes: doneEff, efficiency: efficiency.factor };
      const plan = goalPlan(input);
      const fullsSince = examFulls.filter((f) => vnDateStr(f.submittedAt!) >= startDate);
      const checkpoint = nextCheckpoint({ startDate, targetDate, today, lastFull: fullsSince.length ? vnDateStr(fullsSince.at(-1)!.submittedAt!) : null, fullsSinceStart: fullsSince.length });
      const traj = trajectory({ startDate, targetDate, today, studyDays: goal.studyDays ?? [], requiredMinutes: plan.requiredMinutes, daily: [...effByDate].filter(([d]) => d >= startDate).map(([date, eff]) => ({ date, eff })) });
      const minutes = restDay ? baseMinutes : plan.minutes;
      budget = {
        mode: 'GOAL',
        base: baseMinutes,
        minutes,
        delta: minutes - baseMinutes,
        reason:
          goalPlanReason(plan, input, restDay) +
          (startSource === 'GOAL' || plan.source === 'SCORE'
            ? ''
            : ` Trình độ xuất phát tạm tính ${startScore} (${startSource === 'FULL' ? 'đề full gần nhất' : startSource === 'PREDICTED' ? 'điểm dự đoán từ bài luyện' : 'mức nền — làm 1 đề full để kế hoạch chính xác hơn'}).`),
        plan: {
          ...plan,
          exam: exam0,
          target: tgt,
          targetLabel: exam0 === 'TOEIC' ? `TOEIC ${tgt}` : `VSTEP ${goal.targetLevel}`,
          targetDate,
          startScore,
          startSource,
          efficiency,
          checkpoint,
          trajectory: traj,
          scores: [{ date: startDate, score: startScore }, ...fullsSince.map((f) => ({ date: vnDateStr(f.submittedAt!), score: Number(f.scoreTotal) }))],
          todayEffective: act ? effectiveMinutes(act) : 0,
        },
      };
    } else {
      const from = vnDateStr(goal.createdAt);
      const byDate = new Map(acts.map((a) => [ymdOf(a.activityDate), rawMinutes(a)]));
      const past: BudgetDay[] = [];
      for (let k = 7; k >= 1; k--) {
        const d = addDays(vnDate(), -k).toISOString().slice(0, 10);
        if (d < from) continue;
        past.push({ date: d, planned: isStudyDay(d), minutes: byDate.get(d) ?? 0 });
      }
      const b: AdaptiveBudget = adaptiveBudget(baseMinutes, past, !restDay);
      const missing: ('TARGET_DATE' | 'TARGET')[] = [...(targetDate ? [] : ['TARGET_DATE' as const]), ...(tgt === null ? ['TARGET' as const] : [])];
      budget = { mode: 'BALANCE', base: b.base, minutes: b.minutes, delta: b.delta, reason: b.reason, balance: b.balance, missing };
    }
  }
  const minutesGoal = budget?.minutes ?? baseMinutes;
  const answeredToday = new Map<string, number>();
  for (const r of todayRows) answeredToday.set(partToFe(r.part as never), (answeredToday.get(partToFe(r.part as never)) ?? 0) + Number(r.total));

  const tasks: TodayTask[] = [];

  // 1. Ôn thẻ đến hạn
  const courseDueN = courseDue.reduce((a, c) => a + c.due, 0);
  const due = srsDue + courseDueN;
  const reviewed = act?.cardsReviewed ?? 0;
  if (due > 0 || reviewed > 0)
    tasks.push({
      id: 'review',
      kind: 'REVIEW',
      title: due ? `Ôn ${due} thẻ đến hạn` : 'Ôn thẻ đến hạn',
      detail: due ? [srsDue && `${srsDue} từ / câu sai`, courseDueN && `${courseDueN} flashcard khoá học`].filter(Boolean).join(' · ') : `Đã ôn ${reviewed} thẻ hôm nay`,
      reason: 'Ôn đúng hạn giữ trí nhớ với ít thời gian nhất — để quá hạn sẽ phải học lại từ đầu.',
      minutes: Math.min(20, Math.max(5, Math.ceil(due * 0.3))),
      to: srsDue || !courseDue[0] ? '/app/review' : `/app/courses/${courseDue[0].courseId}/buoi/${courseDue[0].sessions[0]?.no ?? 1}/flashcard`,
      done: due === 0,
      skill: 'VOCAB',
    });

  // 2. Buổi học khoá
  for (const { courseId } of enrolls) {
    const plan = await buildPlan(userId, courseId).catch(() => null);
    if (!plan?.enrolled) continue;
    const s = plan.sessions.find((x) => x.date === today) ?? plan.sessions.find((x) => x.state === 'missed');
    if (!s) continue;
    const doneToday = s.state === 'done' && !!s.completedAt && Date.parse(s.completedAt) >= start.getTime();
    if (s.state === 'done' && !doneToday) continue;
    const left = s.lessons.filter((l) => !l.completed);
    tasks.push({
      id: `session-${courseId}-${s.no}`,
      kind: 'SESSION',
      title: `${s.state === 'missed' ? 'Học bù' : 'Học'} buổi ${s.no} · ${plan.course.title}`,
      detail: doneToday ? `Đã hoàn thành ${s.total} bài` : `${s.sectionTitle} — còn ${left.length}/${s.total} bài`,
      reason: s.state === 'missed' ? `Buổi này theo lịch là ngày ${s.date.slice(8, 10)}/${s.date.slice(5, 7)} — học bù để không dồn bài.` : 'Buổi học theo lịch của khoá bạn đang học.',
      minutes: doneToday ? s.durationMin : left.reduce((a, l) => a + (l.durationMin || 10), 0),
      to: left[0] ? `/app/courses/${plan.course.slug}/lessons/${left[0].id}` : `/app/courses/${plan.course.slug}`,
      done: doneToday,
    });
  }

  // 3. Phần yếu nhất (đúng kỳ thi mục tiêu)
  const parts = new Map<string, { c: number; t: number }>();
  for (const r of partRows) {
    const fe = partToFe(r.part as never);
    if (exam === 'TOEIC' ? !fe.startsWith('PART_') : !fe.startsWith('VSTEP_')) continue;
    const p = parts.get(fe) ?? { c: 0, t: 0 };
    parts.set(fe, { c: p.c + Number(r.correct), t: p.t + Number(r.total) });
  }
  const weak = [...parts.entries()].filter(([fe, v]) => v.t >= 8 && PART_NAME[fe]).sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t)[0];
  if (weak && weak[1].c / weak[1].t < 0.85) {
    const doneN = answeredToday.get(weak[0]) ?? 0;
    tasks.push({
      id: `weak-${weak[0]}`,
      kind: 'WEAK',
      title: `Luyện 15 câu ${PART_NAME[weak[0]]}`,
      detail: doneN ? `Đã làm ${Math.min(doneN, 15)}/15 câu hôm nay` : `Tỉ lệ đúng 30 ngày: ${Math.round((weak[1].c / weak[1].t) * 100)}%`,
      reason: `Phần có tỉ lệ đúng thấp nhất (${weak[1].c}/${weak[1].t} câu) — mỗi điểm % tăng ở đây kéo điểm tổng lên nhiều nhất.`,
      minutes: 15,
      to: practiceUrl(weak[0]),
      done: doneN >= 15,
      skill: partSkill(weak[0]),
    });
  } else if (!parts.size) {
    const fe = exam === 'TOEIC' ? 'PART_5' : 'VSTEP_READING';
    tasks.push({ id: 'start', kind: 'WEAK', title: `Làm 10 câu ${PART_NAME[fe]} để hệ thống đánh giá`, detail: 'Chưa có dữ liệu luyện 30 ngày gần đây', reason: 'Cần vài lượt làm bài để biết phần nào bạn yếu và dự đoán điểm.', minutes: 10, to: practiceUrl(fe), done: (answeredToday.get(fe) ?? 0) >= 10, skill: partSkill(fe) });
  }

  // 4. Câu sai tồn
  if (mistakesOpen >= 5 || resolvedToday > 0)
    tasks.push({
      id: 'mistakes',
      kind: 'MISTAKES',
      title: 'Làm lại 5 câu sai',
      detail: resolvedToday ? `Đã làm lại đúng ${resolvedToday} câu hôm nay · còn ${mistakesOpen}` : `${mistakesOpen} câu sai chưa làm lại`,
      reason: 'Câu đã sai một lần dễ sai lại trong đề thật — làm lại đúng 2 lần ở 2 ngày khác nhau thì tự gỡ khỏi sổ.',
      minutes: 10,
      to: '/app/mistakes',
      done: resolvedToday >= 5 || mistakesOpen === 0,
      skill: 'VOCAB',
    });

  // 5. Nhiệm vụ lộ trình — ĐÚNG THỨ TỰ lộ trình: mục đã xong hôm nay + các mục kế tiếp tới khi đủ ngân sách phút (tối đa 6 mục mới).
  // Lộ trình chỉ tiến tuần tự (mục sau tính từ mốc xong của mục trước) nên không bỏ qua loại mục nào: ôn lỗi sai / đề thi của lộ trình
  // thay cho nhiệm vụ "Làm lại câu sai" / "Đề full" chung.
  const pItems = path?.learningPathItemPaths ?? [];
  const pathTasks: TodayTask[] = [];
  const linkOf = (it: (typeof pItems)[number]) => {
    const cfg = (it.refConfig ?? {}) as { courseSlug?: string; parts?: string[]; slug?: string; link?: string };
    if (it.itemType === 'LESSON') return cfg.link ?? `/app/courses/${cfg.courseSlug ?? ''}/lessons/${it.refId}`;
    if (it.itemType === 'PRACTICE') return practiceUrl(cfg.parts?.[0] ?? 'PART_5');
    if (it.itemType === 'VOCAB') return it.refId ? `/app/vocabulary/flashcards/${it.refId}` : '/app/vocabulary';
    if (it.itemType === 'MOCK_TEST') return `/app/mock-tests/${cfg.slug ?? it.refId}`;
    if (it.itemType === 'GRAMMAR') return `/app/grammar/${cfg.slug ?? ''}`;
    return cfg.link ?? '/app/mistakes';
  };
  let pathMin = tasks.filter((t) => !t.done && !t.optional).reduce((a, t) => a + t.minutes, 0);
  let step = 0;
  // chỉ hiện các bước của CHẶNG ĐANG HỌC (giống trang lộ trình: xong chặng 1 mới mở chặng 2)
  const curPhase = pItems.find((i) => i.status !== 'COMPLETED')?.phase;
  for (const it of pItems) {
    const done = it.status === 'COMPLETED';
    if (!done) {
      if (it.phase !== curPhase) break;
      // lấp đủ phút hôm nay (đã bù/giảm theo kế hoạch về đích) — tối đa 6 bước để danh sách gọn
      if (step >= 6 || (step > 0 && pathMin + it.durationMin > minutesGoal * 1.2)) break;
      step++;
      pathMin += it.durationMin;
    }
    const cfg = (it.refConfig ?? {}) as { reason?: string };
    const why = cfg.reason && cfg.reason !== 'WEAK' ? ` (${cfg.reason})` : cfg.reason === 'WEAK' ? ' — thêm vì tuần qua phần này còn yếu' : '';
    // bài học lộ trình trùng buổi học khoá đang hiện → không lặp
    if (tasks.some((t) => t.kind === 'SESSION' && t.to === linkOf(it))) continue;
    pathTasks.push({
      id: `path-${it.id}`,
      kind: 'PATH',
      title: it.title,
      detail: done ? `Đã xong hôm nay · lộ trình chặng ${it.phase}` : `Lộ trình · chặng ${it.phase} · ${step === 1 ? 'bước tiếp theo' : 'mở khi xong bước trên'}`,
      reason: step <= 1 ? `Bước kế tiếp trong lộ trình của bạn${why}. Lộ trình mở khoá tuần tự — xong bước này mới tính bước sau.` : `Bước này đang khoá: lộ trình chỉ tính bước sau khi bạn xong bước trước${why}.`,
      locked: !done && step > 1,
      minutes: it.durationMin,
      to: linkOf(it),
      done,
      skill: it.itemType === 'REVIEW' || it.itemType === 'VOCAB' ? 'VOCAB' : it.itemType === 'MOCK_TEST' ? undefined : it.skill ? PATH_SKILL[it.skill] : it.itemType === 'PRACTICE' ? partSkill(((it.refConfig ?? {}) as { parts?: string[] }).parts?.[0] ?? 'PART_5') : undefined,
    });
  }
  // lộ trình đang ở bước ôn lỗi sai / thi thử → bỏ nhiệm vụ chung trùng ý nghĩa
  const pathHas = (t: string) => pItems.some((i) => i.status !== 'COMPLETED' && pathTasks.some((p) => p.id === `path-${i.id}`) && i.itemType === t);
  // phần yếu trùng Part với bước lộ trình đang hiện → chỉ giữ bước lộ trình
  const pathParts = new Set(pItems.filter((i) => pathTasks.some((p) => p.id === `path-${i.id}`)).map((i) => ((i.refConfig ?? {}) as { parts?: string[] }).parts?.[0]).filter(Boolean));
  const extraTasks = tasks.filter((t) => !(t.kind === 'WEAK' && pathParts.has(t.id.replace(/^weak-/, ''))) && !(t.kind === 'MISTAKES' && pathHas('REVIEW')) && !(t.kind === 'TEST' && pathHas('MOCK_TEST')));
  // thứ tự: ôn thẻ đến hạn (ngắn, làm trước) → buổi học khoá → lộ trình theo thứ tự → bổ trợ (phần yếu, câu sai)
  const ordered = [...extraTasks.filter((t) => t.kind === 'REVIEW' || t.kind === 'SESSION'), ...pathTasks, ...extraTasks.filter((t) => t.kind === 'WEAK' || t.kind === 'MISTAKES')];
  tasks.length = 0;
  tasks.push(...ordered);

  // ---- (2) Chia phút hôm nay theo kỹ năng + bổ sung nhiệm vụ cho kỹ năng còn thiếu phút
  const skillData: Partial<Record<SkillKey, number>> = {};
  for (const sk of ['LISTENING', 'READING'] as SkillKey[]) {
    const rs = [...parts.entries()].filter(([fe]) => partSkill(fe) === sk);
    const t = rs.reduce((a, [, v]) => a + v.t, 0);
    if (t >= 10) skillData[sk] = (rs.reduce((a, [, v]) => a + v.c, 0) / t) * 100;
  }
  const selfRaw = ((user.settings ?? {}) as { selfAssessment?: Record<string, number> }).selfAssessment ?? {};
  const selfPct: Partial<Record<SkillKey, number>> = {};
  for (const [k, sk] of [['Listening', 'LISTENING'], ['Reading', 'READING'], ['Writing', 'WRITING'], ['Speaking', 'SPEAKING']] as const) if (typeof selfRaw[k] === 'number') selfPct[sk] = selfRaw[k] * 20 - 10;
  const reviewTask = tasks.find((t) => t.kind === 'REVIEW' && !t.done);
  const targetNum = !goal ? null : exam === 'TOEIC' ? goal.targetScore ?? null : goal.targetLevel ? VSTEP_MIN[goal.targetLevel] ?? null : null;
  const shares: SkillShare[] = splitSkills({ exam, minutes: minutesGoal, target: targetNum, data: skillData, self: selfPct, reviewDueMinutes: reviewTask?.minutes ?? 0 });
  // phút ĐÃ học hôm nay theo kỹ năng (ước theo số câu đã làm × thời gian trung bình / câu; thẻ ôn ~15 giây)
  const doneBySkill: Record<SkillKey, number> = { LISTENING: 0, READING: 0, WRITING: 0, SPEAKING: 0, VOCAB: Math.round(((act?.cardsReviewed ?? 0) * 15) / 60) };
  for (const [fe, n] of answeredToday) doneBySkill[partSkill(fe)] += Math.round((n * (SEC_PER_Q[fe] ?? 45)) / 60);
  // Phút đã học hôm nay: "đã học X phút" ở đầu thẻ phải khớp tổng các thanh kỹ năng. Phút thật (daily_activity) chỉ ghi khi phiên
  // được chốt; phiên đang làm dở chỉ có số câu → lấy số lớn hơn, và chia phút thật theo tỉ lệ ước lượng của từng kỹ năng.
  const estSum = Object.values(doneBySkill).reduce((a, b) => a + b, 0);
  const realMin = act?.minutes ?? 0;
  if (realMin > estSum && estSum > 0) for (const k of Object.keys(doneBySkill) as SkillKey[]) doneBySkill[k] = Math.round((doneBySkill[k] / estSum) * realMin);
  const minutesDoneToday = Math.max(realMin, Object.values(doneBySkill).reduce((a, b) => a + b, 0));
  // kỹ năng còn thiếu ≥ 10 phút so với phần được chia (sau khi trừ nhiệm vụ đã có) → thêm nhiệm vụ luyện phần yếu nhất của kỹ năng đó
  const topUps: TodayTask[] = [];
  if (!restDay)
    for (const sh of shares) {
      if (sh.skill === 'VOCAB') continue;
      const covered = tasks.filter((t) => t.skill === sh.skill && !t.optional).reduce((a, t) => a + t.minutes, 0);
      const gap = sh.minutes - covered;
      if (gap < 10) continue;
      const mins = Math.min(40, Math.round(gap / 5) * 5);
      if (sh.skill === 'WRITING' || sh.skill === 'SPEAKING') {
        topUps.push({ id: `skill-${sh.skill}`, kind: 'SKILL', title: `Luyện ${sh.label} VSTEP · ${mins} phút`, detail: `Phần ${sh.label} hôm nay: ${sh.minutes} phút`, reason: sh.reason, minutes: mins, to: sh.skill === 'WRITING' ? '/app/writing' : '/app/speaking', done: doneBySkill[sh.skill] >= sh.minutes, skill: sh.skill });
        continue;
      }
      const cand = [...parts.entries()].filter(([fe, v]) => partSkill(fe) === sh.skill && v.t >= 8 && PART_NAME[fe]).sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t)[0]?.[0];
      const fe = cand ?? (exam === 'TOEIC' ? (sh.skill === 'LISTENING' ? 'PART_3' : 'PART_7') : sh.skill === 'LISTENING' ? 'VSTEP_LISTENING' : 'VSTEP_READING');
      const n = Math.max(5, Math.round((mins * 60) / (SEC_PER_Q[fe] ?? 45) / 5) * 5);
      topUps.push({
        id: `skill-${sh.skill}`,
        kind: 'SKILL',
        title: `Luyện thêm ${n} câu ${PART_NAME[fe] ?? fe}`,
        detail: (answeredToday.get(fe) ?? 0) ? `Đã làm ${Math.min(answeredToday.get(fe) ?? 0, n)}/${n} câu hôm nay` : `Phần ${sh.label} hôm nay: ${sh.minutes} phút`,
        reason: `${sh.reason} Bổ sung để đủ ${sh.minutes} phút ${sh.label.toLowerCase()} trong kế hoạch hôm nay.`,
        minutes: mins,
        to: practiceUrl(fe),
        done: (answeredToday.get(fe) ?? 0) >= n,
        skill: sh.skill,
      });
    }
  // đặt sau các bước lộ trình, trước nhiệm vụ bổ trợ (phần yếu / câu sai)
  const firstExtra = tasks.findIndex((t) => t.kind === 'WEAK' || t.kind === 'MISTAKES');
  tasks.splice(firstExtra < 0 ? tasks.length : firstExtra, 0, ...topUps);

  // 6. Đề full định kỳ
  const lastFull = examFulls.at(-1)?.submittedAt ?? null;
  const daysSinceFull = lastFull ? Math.floor((Date.now() - lastFull.getTime()) / DAY) : null;
  const cp = budget?.plan?.checkpoint;
  const fullToday = !!lastFull && lastFull >= start;
  if (cp && !pathHas('MOCK_TEST')) {
    // (4) Mốc kiểm tra theo kế hoạch về đích, xếp ngay sau ôn thẻ (thay buổi luyện của hôm nay).
    // (8) Đề full cần ~120–160 phút liền: ngày ít phút → cho chọn ngày rảnh trong 3 ngày; ngày nghỉ → mời làm (goal-plan.checkpointMode)
    const testMin = exam === 'TOEIC' ? 120 : 160;
    const mode = fullToday ? 'REQUIRED' : checkpointMode({ cp, restDay, minutesGoal, testMinutes: testMin });
    if (mode) {
      const left = CHECKPOINT_FLEX_DAYS - cp.overdueDays;
      const dl = cp.next ? new Date(Date.parse(`${cp.next}T00:00:00Z`) + CHECKPOINT_FLEX_DAYS * DAY).toISOString().slice(0, 10) : null;
      const dm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
      const t: TodayTask = {
        id: 'checkpoint',
        kind: 'TEST',
        title: cp.final ? `Tổng duyệt trước ngày thi: 1 đề ${exam} full` : `Mốc kiểm tra ${cp.index}/${cp.total}: 1 đề ${exam} full`,
        detail: fullToday
          ? 'Đã nộp đề hôm nay — kế hoạch đã cập nhật theo điểm mới'
          : mode === 'REST_INVITE'
            ? 'Hôm nay nghỉ — nếu rảnh, đây là lúc hợp để làm đề'
            : mode === 'FLEX'
              ? `Cần ~${testMin} phút liền — chọn 1 ngày rảnh${dl ? ` trước ${dm(dl)}` : ''} (còn ${left} ngày)`
              : cp.overdueDays
                ? `Quá hạn ${cp.overdueDays} ngày`
                : 'Đến hạn hôm nay',
        reason:
          (cp.final
            ? 'Một tuần trước ngày thi: làm đề trong điều kiện thật để quen áp lực thời gian và chốt chiến thuật.'
            : `Cứ ${cp.intervalDays} ngày đo 1 lần bằng đề full: kế hoạch tính lại khối lượng còn lại theo điểm thật và cập nhật tốc độ học riêng của bạn.`) +
          (mode === 'FLEX' ? ` Hôm nay kế hoạch chỉ ${minutesGoal} phút nên chưa bắt buộc; sau ${CHECKPOINT_FLEX_DAYS} ngày đề sẽ thành nhiệm vụ chính.` : '') +
          (mode === 'REST_INVITE' || mode === 'FLEX' ? ' Thời gian làm đề được tính vào kế hoạch — các buổi sau tự giảm tương ứng.' : ''),
        minutes: testMin,
        to: `/app/mock-tests?exam=${exam}`,
        done: fullToday,
        ...(mode !== 'REQUIRED' ? { optional: true } : {}),
      };
      const after = tasks.findIndex((x) => x.kind !== 'REVIEW');
      tasks.splice(after < 0 ? tasks.length : after, 0, t);
    }
  } else if ((daysSinceFull === null || daysSinceFull >= 14 || lastFull! >= start) && !pathHas('MOCK_TEST'))
    tasks.push({
      id: 'test',
      kind: 'TEST',
      title: `Làm 1 đề ${exam} full`,
      detail: lastFull && lastFull >= start ? 'Đã nộp đề hôm nay' : daysSinceFull === null ? 'Bạn chưa làm đề full nào' : `${daysSinceFull} ngày từ đề gần nhất`,
      reason: 'Đề full 1–2 tuần/lần đo tiến bộ thật và làm điểm dự đoán chính xác hơn. Hợp với ngày rảnh.',
      minutes: exam === 'TOEIC' ? 120 : 160,
      to: `/app/mock-tests?exam=${exam}`,
      done: !!lastFull && lastFull >= start,
      optional: true,
    });

  const picked = fitBudget(restDay ? tasks.filter((t) => t.kind === 'REVIEW' || t.done || t.optional) : tasks, minutesGoal);
  // không vừa ngân sách phút hôm nay → "nếu còn thời gian"
  const extra = tasks.filter((t) => !picked.includes(t) && !t.done);

  // ---- Ảnh chụp phút kế hoạch của ngày (đối chiếu kế hoạch / thực tế, báo cáo tuần) — không chặn phản hồi
  if (budget && !restDay)
    void prisma.dailyActivity
      .upsert({ where: { userId_activityDate: { userId, activityDate: vnDate() } }, create: { userId, activityDate: vnDate(), planMinutes: minutesGoal }, update: { planMinutes: minutesGoal } })
      .catch(() => undefined);
  // ---- Tuần trước: kế hoạch / thực tế (ngày học thiếu ảnh chụp → phút/ngày ban đầu)
  let lastWeek: { from: string; to: string; planned: number; actual: number; effective: number; studyDays: number; activeDays: number; pct: number } | null = null;
  if (goal) {
    const ws = vnWeekStart();
    const from = ymdOf(addDays(ws, -7)), to = ymdOf(addDays(ws, -1)), gStart = vnDateStr(goal.createdAt);
    let planned = 0, actual = 0, effective = 0, studyDaysW = 0, activeDays = 0;
    for (let k = 0; k < 7; k++) {
      const d = ymdOf(addDays(ws, k - 7));
      if (d < gStart) continue;
      const row = acts.find((r) => ymdOf(r.activityDate) === d);
      if (isStudyDay(d)) { studyDaysW++; planned += row?.planMinutes ?? baseMinutes; }
      const m = row ? rawMinutes(row) : 0;
      actual += m;
      effective += row ? effectiveMinutes(row) : 0;
      if (m > 0) activeDays++;
    }
    if (studyDaysW) lastWeek = { from, to, planned, actual, effective: Math.round(effective), studyDays: studyDaysW, activeDays, pct: planned ? Math.round((effective / planned) * 100) : 0 };
  }

  // ---- Tiến độ tới mục tiêu
  const target = !goal ? null : exam === 'TOEIC' ? goal.targetScore ?? null : goal.targetLevel ? VSTEP_MIN[goal.targetLevel] ?? null : null;
  const recent = examFulls.at(-1);
  const recentOk = recent?.submittedAt && Date.now() - recent.submittedAt.getTime() <= 30 * DAY;
  const predicted = exam === 'TOEIC' ? insights.toeic?.total ?? null : insights.vstep?.total ?? null;
  const current = recentOk ? Number(recent!.scoreTotal) : predicted;
  const daysLeft = goal?.targetDate ? Math.round((goal.targetDate.getTime() - Date.parse(`${today}T00:00:00Z`)) / DAY) : null;
  const studyDaysN = goal?.studyDays?.length ?? 7;
  const history = examFulls.slice(-8).map((f) => ({ date: f.submittedAt!.toISOString().slice(0, 10), score: Number(f.scoreTotal) }));
  const daysLeftOk = daysLeft !== null && daysLeft >= 0 ? daysLeft : null;
  // Có kế hoạch về đích → thẻ Tiến độ dùng CÙNG mô hình (goal-plan.planPace): cùng điểm hiện tại, cùng trạng thái, cùng phút/buổi
  const gp = budget?.mode === 'GOAL' && budget.plan && daysLeftOk !== null
    ? planPace({ exam, plan: budget.plan, start: budget.plan.startScore, target: budget.plan.target, efficiency: budget.plan.efficiency.factor, base: baseMinutes, studyDaysPerWeek: studyDaysN, daysLeft: daysLeftOk, historyTrend: trendPerWeek(history) })
    : null;
  const pace: Pace & {
    exam: string;
    target: number | null;
    targetLabel: string | null;
    current: number | null;
    currentSource: 'FULL' | 'PREDICTED' | 'ESTIMATED' | null;
    /** PLAN: số liệu từ kế hoạch về đích (phút/BUỔI) · LEGACY: ước 1 điểm/giờ (phút/ngày) */
    basis: 'PLAN' | 'LEGACY';
    /** điểm dự đoán từ các bài luyện (tham khảo khi thẻ dùng số liệu kế hoạch) */
    predicted: number | null;
    daysLeft: number | null;
    targetDate: string | null;
    history: { date: string; score: number }[];
  } = {
    exam,
    target,
    targetLabel: !goal ? null : exam === 'TOEIC' ? (goal.targetScore ? String(goal.targetScore) : null) : goal.targetLevel ? `${goal.targetLevel} (≥ ${target})` : null,
    current,
    currentSource: current === null ? null : recentOk ? 'FULL' : 'PREDICTED',
    basis: gp ? 'PLAN' : 'LEGACY',
    predicted: predicted === null ? null : Number(predicted),
    daysLeft: daysLeftOk,
    targetDate: goal?.targetDate ? goal.targetDate.toISOString().slice(0, 10) : null,
    history,
    ...computePace({ exam, target, current, history, daysLeft: daysLeftOk, weeklyMinutes: baseMinutes * studyDaysN }),
    ...(gp ?? {}),
  };

  // ---- Mục tiêu tuần (T2 → CN): phút học + số ngày học so với lịch trong mục tiêu
  const weekActs = await prisma.dailyActivity.findMany({ where: { userId, activityDate: { gte: vnWeekStart() } }, select: { activityDate: true, minutes: true, goalMet: true, planMinutes: true } });
  // Mục tiêu tuần = tổng phút KẾ HOẠCH của các buổi học trong tuần (không phải phút/ngày ban đầu × số buổi):
  // ngày đã qua = ảnh chụp kế hoạch hôm đó · hôm nay = phút hôm nay · ngày tới = phút/buổi hiện tại của kế hoạch về đích
  const ws0 = vnWeekStart();
  let weekGoal = 0;
  for (let k = 0; k < 7; k++) {
    const d = ymdOf(addDays(ws0, k));
    if (!isStudyDay(d)) continue;
    if (d < today) weekGoal += weekActs.find((r) => ymdOf(r.activityDate) === d)?.planMinutes ?? baseMinutes;
    else if (d === today) weekGoal += minutesGoal;
    else weekGoal += budget?.mode === 'GOAL' && budget.plan ? budget.plan.minutes : baseMinutes;
  }
  const settings = (user.settings ?? {}) as { streakFreezes?: number; frozenDays?: string[] };
  const freezes = Number(settings.streakFreezes ?? 0);
  const streakNow = liveStreak({ last: user.lastStudyDate ? vnDateStr(user.lastStudyDate) : null, today, streak: user.streakCurrent, freezes });

  return {
    date: today,
    restDay,
    week: {
      minutes: weekActs.reduce((a, d) => a + d.minutes, 0),
      goalMinutes: weekGoal || baseMinutes * studyDaysN,
      activeDays: weekActs.filter((d) => d.minutes > 0).length,
      goalDays: studyDaysN,
    },
    streak: {
      current: streakNow,
      freezes,
      /** chuỗi đang được giữ nhờ lượt bảo vệ (lỡ hôm qua) — học hôm nay để không mất */
      atRisk: streakNow > 0 && !!user.lastStudyDate && vnDateStr(user.lastStudyDate) < today && (act?.minutes ?? 0) === 0,
      lastFrozen: settings.frozenDays?.at(-1) ?? null,
    },
    minutesGoal,
    /** mục tiêu ban đầu + phần bù/giảm hôm nay (null = chưa đặt mục tiêu) */
    budget,
    minutesDone: minutesDoneToday,
    /** phút hôm nay chia theo kỹ năng (đã học / được chia) */
    skills: shares.map((s) => ({ ...s, doneMinutes: doneBySkill[s.skill] })),
    lastWeek,
    tasks: picked,
    extra,
    doneCount: picked.filter((t) => t.done && !t.optional).length,
    totalCount: picked.filter((t) => !t.optional).length,
    pace,
  };
}

export const todayRouter = Router();
todayRouter.get(
  '/today',
  handler(async (req) => buildToday(me(req).id))
);
