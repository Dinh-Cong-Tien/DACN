/**
 * Khoá học chia theo BUỔI (trang /courses/:slug, chế độ "Theo buổi"):
 * - SessionBoard: thẻ từng buổi gom theo tháng (lưới / danh sách), tự cuộn tới buổi hôm nay.
 * - PlanProgress: cột Tiến độ học (ngày còn lại, cúp, chặng, buổi so với kế hoạch, Xếp lại lịch, buổi hôm nay).
 * Dữ liệu: GET /catalog/courses/:id/plan (khách xem lịch mẫu từ hôm nay; học viên có tiến độ thật).
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarClock, CheckCircle2, ChevronRight, LayoutGrid, List, Lock, Play, RotateCcw, Trophy } from 'lucide-react';
import { Button, Skeleton } from '@/shared/components/ui';
import type { StudyPlan, StudySession } from '@/shared/api/learner';
import { cn } from '@/shared/utils';

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const SKILL: Record<string, string> = { LISTENING: 'Nghe', READING: 'Đọc', GRAMMAR: 'Ngữ pháp', VOCABULARY: 'Từ vựng', WRITING: 'Viết', SPEAKING: 'Nói' };
const TYPE: Record<string, string> = { QUIZ: 'Bài tập', CHECKPOINT: 'Kiểm tra' };

const d = (s: string) => new Date(`${s}T00:00:00`);
export const dayLabel = (s: string) => `${WEEKDAY[d(s).getDay()]}, ${String(d(s).getDate()).padStart(2, '0')}/${String(d(s).getMonth() + 1).padStart(2, '0')}`;
const fullDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const monthLabel = (s: string) => `Tháng ${d(s).getMonth() + 1} năm ${d(s).getFullYear()}`;
const daysText = (days: number[]) => {
  const sorted = [...days].sort((a, b) => a - b);
  const name = (n: number) => (n === 7 ? 'CN' : `T${n + 1}`);
  const contiguous = sorted.every((v, i) => i === 0 || v === sorted[i - 1] + 1);
  return contiguous && sorted.length > 2 ? `${name(sorted[0])}–${name(sorted.at(-1)!)}` : sorted.map(name).join(', ');
};

/** Đường dẫn bài: null = bài đang khoá (học tuần tự) */
export type LessonLink = (lessonId: string) => string | null;

const STATE_STYLE: Record<StudySession['state'], { card: string; badge: string; note: string }> = {
  done: { card: 'border-emerald-500/30 bg-emerald-500/[0.06]', badge: 'bg-emerald-600 text-white', note: 'text-emerald-700' },
  missed: { card: 'border-amber-500/35 bg-amber-500/[0.07]', badge: 'bg-amber-500 text-white', note: 'text-amber-700' },
  today: { card: 'border-indigo-600 bg-indigo-600/[0.05] ring-1 ring-indigo-600', badge: 'bg-indigo-600 text-white', note: 'text-indigo-700' },
  upcoming: { card: 'border-slate-200 bg-white', badge: 'bg-slate-100 text-slate-700', note: 'text-slate-500' },
};

const SessionCard: React.FC<{ s: StudySession; link: LessonLink; tracked: boolean; compact?: boolean }> = ({ s, link, tracked, compact }) => {
  const st = STATE_STYLE[tracked ? s.state : 'upcoming'];
  const skills = [...new Set(s.lessons.map((l) => (l.skill ? SKILL[l.skill] : TYPE[l.type])).filter(Boolean))] as string[];
  const next = s.lessons.find((l) => !l.completed);
  const nextHref = next ? link(next.id) : null;
  return (
    <div id={`buoi-${s.no}`} className={cn('rounded-xl border p-4 flex flex-col gap-3 scroll-mt-28', st.card, compact && 'md:flex-row md:items-start md:gap-6')}>
      <div className={cn('flex items-center gap-2', compact && 'md:w-40 md:shrink-0 md:flex-col md:items-start md:gap-1')}>
        <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold', st.badge)}>
          Buổi {s.no}
          {tracked && s.state === 'done' && <CheckCircle2 className="w-3.5 h-3.5" />}
          {tracked && s.state === 'missed' && <AlertCircle className="w-3.5 h-3.5" />}
        </span>
        {tracked && <span className="text-sm font-semibold text-slate-800">{dayLabel(s.date)}</span>}
        <span className={cn('ml-auto inline-flex items-center gap-1 text-xs font-semibold tabular-nums', s.cups ? 'text-amber-600' : 'text-slate-400', compact && 'md:ml-0')}>
          <Trophy className="w-3.5 h-3.5" /> {s.cups}/{s.total}
        </span>
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <ul className="space-y-1.5">
          {s.lessons.map((l) => {
            const href = link(l.id);
            return (
              <li key={l.id} className="flex items-start gap-2 text-[13px] leading-snug">
                <span className={cn('mt-1.5 w-1.5 h-1.5 rounded-full shrink-0', l.completed ? 'bg-emerald-500' : 'bg-slate-300')} />
                {href ? (
                  <Link to={href} className={cn('hover:underline underline-offset-2', l.completed ? 'text-slate-500' : 'text-slate-800')}>
                    {l.title}
                  </Link>
                ) : (
                  <span className="inline-flex items-start gap-1 text-slate-400" title="Mở sau khi học xong bài trước">
                    {l.title} <Lock className="w-3 h-3 mt-0.5 shrink-0" />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-1.5">
          {skills.map((k) => (
            <span key={k} className="rounded-md border border-slate-900/15 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {k}
            </span>
          ))}
          <span className="px-1 py-0.5 text-[11px] text-slate-400">{s.durationMin} phút</span>
        </div>
      </div>

      {tracked && (s.state !== 'upcoming' || s.cups > 0) && (
        <div className={cn('flex items-center justify-between gap-2 text-xs', compact && 'md:w-40 md:shrink-0 md:flex-col md:items-end')}>
          <span className={st.note}>
            {s.state === 'done' && `Hoàn thành ${fullDate(s.completedAt!)}`}
            {s.state === 'missed' && 'Chưa hoàn thành buổi học này'}
            {s.state === 'today' && 'Buổi học hôm nay'}
            {s.state === 'upcoming' && 'Đã học trước một phần'}
          </span>
          {nextHref && (s.state === 'today' || s.state === 'missed') && (
            <Link to={nextHref} className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline">
              Học tiếp <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
};

/** Danh sách buổi gom theo tháng. tracked=false (khách / chưa học khoá): không hiện ngày & trạng thái */
export const SessionBoard: React.FC<{ plan?: StudyPlan; loading?: boolean; link: LessonLink; tracked: boolean; view: 'grid' | 'list'; onView: (v: 'grid' | 'list') => void }> = ({ plan, loading, link, tracked, view, onView }) => {
  const scrolled = useRef<string | null>(null);
  useEffect(() => {
    if (!plan || !tracked || scrolled.current === plan.course.id) return;
    scrolled.current = plan.course.id;
    const target = plan.stats.todaySession ?? plan.stats.nextSession;
    if (target && target > 2) setTimeout(() => document.getElementById(`buoi-${target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  }, [plan, tracked]);

  const groups = useMemo(() => {
    const out: { label: string; sessions: StudySession[] }[] = [];
    for (const s of plan?.sessions ?? []) {
      // Đã học: gom theo tháng (có ngày) · chưa học: gom theo chương của khoá
      const label = tracked ? monthLabel(s.date) : s.sectionTitle;
      if (out.at(-1)?.label !== label) out.push({ label, sessions: [] });
      out.at(-1)!.sessions.push(s);
    }
    return out;
  }, [plan, tracked]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-slate-500">
          {plan ? `${plan.sessions.length} buổi · ${plan.goal.minutesPerDay} phút mỗi buổi` : ' '}
          {plan && !tracked && ' · bắt đầu học để có lịch theo ngày'}
        </p>
        <div className="inline-flex rounded-lg border border-slate-900/15 p-0.5" role="radiogroup" aria-label="Kiểu hiển thị">
          {(
            [
              { v: 'grid', icon: LayoutGrid, label: 'Dạng lưới' },
              { v: 'list', icon: List, label: 'Dạng danh sách' },
            ] as const
          ).map(({ v, icon: Icon, label }) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} aria-label={label} title={label} onClick={() => onView(v)} className={cn('p-1.5 rounded-md transition-colors', view === v ? 'bg-slate-900/[0.08] text-slate-900' : 'text-slate-500 hover:text-slate-900')}>
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
      </div>
      {loading && <Skeleton className="h-64 w-full" />}
      {groups.map((g, gi) => (
        <section key={`${g.label}-${gi}`}>
          <div className="flex items-center gap-3 mb-3">
            <span className="h-px flex-1 bg-slate-900/10" />
            <h3 className="text-xs font-semibold text-slate-500">{g.label}</h3>
            <span className="h-px flex-1 bg-slate-900/10" />
          </div>
          <div className={cn('grid gap-3', view === 'grid' ? 'sm:grid-cols-2' : 'grid-cols-1')}>
            {g.sessions.map((s) => (
              <SessionCard key={s.no} s={s} link={link} tracked={tracked} compact={view === 'list'} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

/** Cột Tiến độ học (chỉ khi học viên đã học khoá) */
export const PlanProgress: React.FC<{ plan: StudyPlan; link: LessonLink; onReschedule: () => void; rescheduling: boolean }> = ({ plan, link, onReschedule, rescheduling }) => {
  const { stats, goal } = plan;
  const donePct = (stats.sessionsDone / Math.max(1, stats.sessionsTotal)) * 100;
  const planPct = (stats.plannedByToday / Math.max(1, stats.sessionsTotal)) * 100;
  const today = plan.sessions.find((s) => s.no === stats.todaySession);
  const next = plan.sessions.find((s) => s.no === stats.nextSession);
  const firstMissed = plan.sessions.find((s) => s.state === 'missed');
  const nextLesson = (today ?? next)?.lessons.find((l) => !l.completed);
  // Khoá học tuần tự: bài của buổi hôm nay có thể còn khoá → dẫn tới bài đang dở đầu tiên mở được
  const planned = nextLesson ? link(nextLesson.id) : null;
  const firstOpen = plan.sessions.flatMap((s) => s.lessons).find((l) => !l.completed && link(l.id));
  const nextHref = planned ?? (firstOpen ? link(firstOpen.id) : null);
  const jump = (no: number) => document.getElementById(`buoi-${no}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200">
          <p className="font-semibold text-slate-900">Tiến độ học</p>
          {stats.missed > 0 && (
            <button type="button" onClick={onReschedule} disabled={rescheduling} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline disabled:opacity-50">
              <RotateCcw className={cn('w-3.5 h-3.5', rescheduling && 'animate-spin')} /> Xếp lại lịch
            </button>
          )}
        </div>
        <dl className="px-5 py-2 divide-y divide-slate-200 text-[13px]">
          <div className="flex justify-between py-2">
            <dt className="text-slate-600">{goal.targetDate ? 'Số ngày đến kỳ thi' : 'Số ngày còn lại'}</dt>
            <dd className="font-semibold text-slate-900 tabular-nums">
              {stats.daysLeft}/{stats.totalDays} ngày
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-slate-600">Số cúp đạt được</dt>
            <dd className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
              <Trophy className="w-4 h-4 text-amber-500" /> {stats.cups}/{stats.cupsTotal}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-slate-600">Chặng đã hoàn thành</dt>
            <dd className="font-semibold text-slate-900 tabular-nums">
              {stats.sectionsDone}/{stats.sectionsTotal}
            </dd>
          </div>
          <div className="py-3">
            <dt className="text-slate-600 mb-2">Buổi học</dt>
            <dd>
              {/* Thanh kép: đậm = đã hoàn thành, nhạt = kế hoạch đến hôm nay */}
              <div className="relative h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="absolute inset-y-0 left-0 bg-indigo-600/25 rounded-full" style={{ width: `${planPct}%` }} />
                <div className="absolute inset-y-0 left-0 bg-indigo-600 rounded-full" style={{ width: `${donePct}%` }} />
              </div>
              <div className="mt-2 space-y-1 text-xs text-slate-600">
                <p className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-600" /> Hoàn thành: {stats.sessionsDone}/{stats.sessionsTotal} buổi
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-600/30" /> Kế hoạch đến hôm nay: {stats.plannedByToday}/{stats.sessionsTotal} buổi
                </p>
              </div>
            </dd>
          </div>
        </dl>
        {stats.behindPct > 0 ? (
          <p className="mx-5 mb-3 text-xs text-slate-600 leading-relaxed">
            Bạn đang chậm {stats.behindPct}% so với kế hoạch. Hãy học bù hoặc bấm <b className="text-slate-800">Xếp lại lịch</b> để dời các buổi còn lại bắt đầu từ hôm nay.
          </p>
        ) : (
          stats.sessionsDone > 0 && <p className="mx-5 mb-3 text-xs text-emerald-700">Bạn đang theo đúng kế hoạch.</p>
        )}
        {firstMissed && (
          <button type="button" onClick={() => jump(firstMissed.no)} className="w-full flex items-center gap-3 px-5 py-3 border-t border-slate-200 text-left text-[13px] hover:bg-slate-900/[0.03] transition-colors rounded-b-2xl">
            <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="flex-1 text-slate-700">
              Bạn có <b className="text-amber-700">{stats.missed}</b> buổi chưa hoàn thành
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        {today ? (
          <>
            <p className="text-xs font-semibold text-indigo-700">Hôm nay · {dayLabel(today.date)}</p>
            <p className="font-semibold text-slate-900 mt-1">
              Buổi {today.no}: {today.sectionTitle}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {today.total} bài · khoảng {today.durationMin} phút
            </p>
          </>
        ) : (
          <>
            <p className="text-[13px] text-slate-800 font-semibold">Hôm nay không có buổi học.</p>
            <p className="text-xs text-slate-500 mt-1">{next ? `Buổi tiếp theo: Buổi ${next.no}, ${dayLabel(next.date)}.` : 'Bạn đã hoàn thành tất cả các buổi của khoá học.'}</p>
          </>
        )}
        {nextHref && (
          <Button to={nextHref} variant="primary" fullWidth className="mt-3" leftIcon={<Play className="w-4 h-4" />}>
            {!planned ? 'Học tiếp bài đang dở' : today ? 'Vào học' : 'Học trước buổi tiếp theo'}
          </Button>
        )}
        <p className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-500">
          Lịch theo mục tiêu: {daysText(goal.studyDays)}, {goal.minutesPerDay} phút/ngày.{' '}
          {!goal.hasGoal && (
            <Link to="/onboarding/goal" className="font-semibold text-indigo-700 hover:underline">
              Đặt mục tiêu
            </Link>
          )}
        </p>
      </div>
    </>
  );
};
