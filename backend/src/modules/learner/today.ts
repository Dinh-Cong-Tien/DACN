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
import { adaptiveBudget, computePace, fitBudget, VSTEP_MIN, type AdaptiveBudget, type BudgetDay, type Pace } from './pace';
import { replanPath, syncPathProgress } from './path-sync';
import { goalPlan, goalPlanReason, levelToScore, type GoalPlan } from './goal-plan';
import { srsDueWhere } from './learner.shared';

export type TodayTaskKind = 'REVIEW' | 'SESSION' | 'WEAK' | 'MISTAKES' | 'PATH' | 'TEST';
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
}

const PART_NAME: Record<string, string> = { PART_1: 'Part 1 · Mô tả tranh', PART_2: 'Part 2 · Hỏi đáp', PART_3: 'Part 3 · Hội thoại', PART_4: 'Part 4 · Bài nói', PART_5: 'Part 5 · Câu chưa hoàn chỉnh', PART_6: 'Part 6 · Hoàn thành đoạn', PART_7: 'Part 7 · Đọc hiểu', VSTEP_LISTENING: 'VSTEP Nghe', VSTEP_READING: 'VSTEP Đọc' };
const practiceUrl = (fe: string) => (fe.startsWith('PART_') ? `/app/practice/session/${fe}` : '/app/practice?exam=VSTEP');
const DAY = 86400_000;
/** 00:00 hôm nay giờ VN (UTC+7) */
const vnMidnight = () => new Date(vnDate().getTime() - 7 * 3600_000);

export async function buildToday(userId: string) {
  const today = vnDateStr();
  const start = vnMidnight();
  const since30 = new Date(Date.now() - 30 * DAY);
  await syncPathProgress(userId).catch(() => undefined);
  await replanPath(userId).catch(() => undefined);
  const [goal, user, act, pastActs, doneSinceGoal, srsDue, courseDue, mistakesOpen, resolvedToday, partRows, todayRows, fulls, enrolls, path] = await Promise.all([
    prisma.learningGoal.findFirst({ where: { userId, isActive: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { settings: true, streakCurrent: true, lastStudyDate: true } }),
    prisma.dailyActivity.findUnique({ where: { userId_activityDate: { userId, activityDate: vnDate() } } }),
    // 7 ngày trước hôm nay — cân đối phút học (học thiếu thì bù, học dư thì giảm)
    prisma.dailyActivity.findMany({ where: { userId, activityDate: { gte: addDays(vnDate(), -7), lt: vnDate() } }, select: { activityDate: true, minutes: true } }),
    // tổng phút học thật từ ngày đặt mục tiêu tới hết hôm qua (kế hoạch về đích)
    prisma.learningGoal
      .findFirst({ where: { userId, isActive: true }, select: { createdAt: true } })
      .then((g) => (g ? prisma.dailyActivity.aggregate({ where: { userId, activityDate: { gte: vnDate(g.createdAt), lt: vnDate() } }, _sum: { minutes: true } }).then((a) => a._sum.minutes ?? 0) : 0)),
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
    plan?: GoalPlan & { target: number; targetLabel: string; targetDate: string; startScore: number; startSource: 'GOAL' | 'FULL' | 'PREDICTED' | 'DEFAULT' };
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
      const input = { exam: exam0, base: baseMinutes, start: startScore, measured: measuredRow ? Number(measuredRow.scoreTotal) : null, target: tgt, studyDays: goal.studyDays ?? [], startDate: vnDateStr(goal.createdAt), today, targetDate, doneMinutes: doneSinceGoal };
      const plan = goalPlan(input);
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
        plan: { ...plan, target: tgt, targetLabel: exam0 === 'TOEIC' ? `TOEIC ${tgt}` : `VSTEP ${goal.targetLevel}`, targetDate, startScore, startSource },
      };
    } else {
      const from = vnDateStr(goal.createdAt);
      const byDate = new Map(pastActs.map((a) => [a.activityDate.toISOString().slice(0, 10), a.minutes]));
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
    });
  } else if (!parts.size) {
    const fe = exam === 'TOEIC' ? 'PART_5' : 'VSTEP_READING';
    tasks.push({ id: 'start', kind: 'WEAK', title: `Làm 10 câu ${PART_NAME[fe]} để hệ thống đánh giá`, detail: 'Chưa có dữ liệu luyện 30 ngày gần đây', reason: 'Cần vài lượt làm bài để biết phần nào bạn yếu và dự đoán điểm.', minutes: 10, to: practiceUrl(fe), done: (answeredToday.get(fe) ?? 0) >= 10 });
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
    });

  // 5. Nhiệm vụ lộ trình — ĐÚNG THỨ TỰ lộ trình: mục đã xong hôm nay + các mục kế tiếp tới khi đủ ngân sách phút (tối đa 6 mục mới).
  // Lộ trình chỉ tiến tuần tự (mục sau tính từ mốc xong của mục trước) nên không bỏ qua loại mục nào: ôn lỗi sai / đề thi của lộ trình
  // thay cho nhiệm vụ "Làm lại câu sai" / "Đề full" chung.
  const pItems = path?.learningPathItemPaths ?? [];
  const pathTasks: TodayTask[] = [];
  const linkOf = (it: (typeof pItems)[number]) => {
    const cfg = (it.refConfig ?? {}) as { courseSlug?: string; parts?: string[]; slug?: string; link?: string };
    if (it.itemType === 'LESSON') return `/app/courses/${cfg.courseSlug ?? ''}/lessons/${it.refId}`;
    if (it.itemType === 'PRACTICE') return practiceUrl(cfg.parts?.[0] ?? 'PART_5');
    if (it.itemType === 'VOCAB') return it.refId ? `/app/vocabulary/flashcards/${it.refId}` : '/app/vocabulary';
    if (it.itemType === 'MOCK_TEST') return `/app/mock-tests/${cfg.slug ?? it.refId}`;
    if (it.itemType === 'GRAMMAR') return `/app/grammar/${cfg.slug ?? ''}`;
    return cfg.link ?? '/app/mistakes';
  };
  let pathMin = tasks.filter((t) => !t.done && !t.optional).reduce((a, t) => a + t.minutes, 0);
  let step = 0;
  for (const it of pItems) {
    const done = it.status === 'COMPLETED';
    if (!done) {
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
      detail: done ? `Đã xong hôm nay · lộ trình chặng ${it.phase}` : `Lộ trình · chặng ${it.phase} · ${step === 1 ? 'bước tiếp theo' : 'làm sau bước trên'}`,
      reason: step <= 1 ? `Bước kế tiếp trong lộ trình của bạn${why}. Lộ trình mở khoá tuần tự — xong bước này mới tính bước sau.` : `Làm sau bước trước trong lộ trình${why}.`,
      minutes: it.durationMin,
      to: linkOf(it),
      done,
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

  // 6. Đề full định kỳ
  // bỏ bài nộp gần như trắng (< 10% câu đúng — dưới mức đoán bừa) để không làm lệch điểm hiện tại / xu hướng
  const examFulls = fulls.filter((f) => f.test?.examType === exam && f.submittedAt && (f.correctCount ?? 0) >= f.totalCount * 0.1);
  const lastFull = examFulls.at(-1)?.submittedAt ?? null;
  const daysSinceFull = lastFull ? Math.floor((Date.now() - lastFull.getTime()) / DAY) : null;
  if ((daysSinceFull === null || daysSinceFull >= 14 || lastFull! >= start) && !pathHas('MOCK_TEST'))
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

  // ---- Tiến độ tới mục tiêu
  const target = !goal ? null : exam === 'TOEIC' ? goal.targetScore ?? null : goal.targetLevel ? VSTEP_MIN[goal.targetLevel] ?? null : null;
  const recent = examFulls.at(-1);
  const recentOk = recent?.submittedAt && Date.now() - recent.submittedAt.getTime() <= 30 * DAY;
  const predicted = exam === 'TOEIC' ? insights.toeic?.total ?? null : insights.vstep?.total ?? null;
  const current = recentOk ? Number(recent!.scoreTotal) : predicted;
  const daysLeft = goal?.targetDate ? Math.round((goal.targetDate.getTime() - Date.parse(`${today}T00:00:00Z`)) / DAY) : null;
  const studyDaysN = goal?.studyDays?.length ?? 7;
  const pace: Pace & { exam: string; target: number | null; targetLabel: string | null; current: number | null; currentSource: 'FULL' | 'PREDICTED' | null; daysLeft: number | null; targetDate: string | null; history: { date: string; score: number }[] } = {
    exam,
    target,
    targetLabel: !goal ? null : exam === 'TOEIC' ? (goal.targetScore ? String(goal.targetScore) : null) : goal.targetLevel ? `${goal.targetLevel} (≥ ${target})` : null,
    current,
    currentSource: current === null ? null : recentOk ? 'FULL' : 'PREDICTED',
    daysLeft: daysLeft !== null && daysLeft < 0 ? null : daysLeft,
    targetDate: goal?.targetDate ? goal.targetDate.toISOString().slice(0, 10) : null,
    history: examFulls.slice(-8).map((f) => ({ date: f.submittedAt!.toISOString().slice(0, 10), score: Number(f.scoreTotal) })),
    ...computePace({
      exam,
      target,
      current,
      history: examFulls.slice(-8).map((f) => ({ date: f.submittedAt!.toISOString().slice(0, 10), score: Number(f.scoreTotal) })),
      daysLeft: daysLeft !== null && daysLeft >= 0 ? daysLeft : null,
      weeklyMinutes: baseMinutes * studyDaysN,
    }),
  };

  // ---- Mục tiêu tuần (T2 → CN): phút học + số ngày học so với lịch trong mục tiêu
  const weekActs = await prisma.dailyActivity.findMany({ where: { userId, activityDate: { gte: vnWeekStart() } }, select: { minutes: true, goalMet: true } });
  const settings = (user.settings ?? {}) as { streakFreezes?: number; frozenDays?: string[] };
  const freezes = Number(settings.streakFreezes ?? 0);
  const streakNow = liveStreak({ last: user.lastStudyDate ? vnDateStr(user.lastStudyDate) : null, today, streak: user.streakCurrent, freezes });

  return {
    date: today,
    restDay,
    week: {
      minutes: weekActs.reduce((a, d) => a + d.minutes, 0),
      goalMinutes: baseMinutes * studyDaysN,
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
    minutesDone: act?.minutes ?? 0,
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
