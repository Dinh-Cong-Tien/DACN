/**
 * Khoá học của học viên trong dashboard (/app/courses):
 * - Tab "Lịch học": bài của khoá đã đăng ký xếp thành buổi theo ngày học trong mục tiêu, kèm tiến độ so với kế hoạch.
 * - Tab "Khoá học của tôi": các khoá đã đăng ký, tiếp tục học ngay.
 * Học viên thao tác học ở đây thay vì quay ra trang giới thiệu khoá học (/courses).
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, CalendarClock, ChevronRight, LayoutGrid, List, Play, RotateCcw, Trophy, CheckCircle2, AlertCircle, BookOpen, Compass } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, Card, EmptyState, PageHeader, Skeleton, Tabs } from '@/shared/components/ui';
import { useMyCourses, useReschedulePlan, useStudyPlan, type MyCourse, type StudyPlan, type StudySession } from '@/shared/api/learner';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const SKILL: Record<string, string> = { LISTENING: 'Nghe', READING: 'Đọc', GRAMMAR: 'Ngữ pháp', VOCABULARY: 'Từ vựng', WRITING: 'Viết', SPEAKING: 'Nói' };
const TYPE: Record<string, string> = { QUIZ: 'Bài tập', CHECKPOINT: 'Kiểm tra' };

const d = (s: string) => new Date(`${s}T00:00:00`);
const dayLabel = (s: string) => `${WEEKDAY[d(s).getDay()]}, ${String(d(s).getDate()).padStart(2, '0')}/${String(d(s).getMonth() + 1).padStart(2, '0')}`;
const fullDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const monthLabel = (s: string) => `Tháng ${d(s).getMonth() + 1} năm ${d(s).getFullYear()}`;
const daysText = (days: number[]) => {
  const sorted = [...days].sort((a, b) => a - b);
  const name = (n: number) => (n === 7 ? 'CN' : `T${n + 1}`);
  const contiguous = sorted.every((v, i) => i === 0 || v === sorted[i - 1] + 1);
  return contiguous && sorted.length > 2 ? `${name(sorted[0])}–${name(sorted.at(-1)!)}` : sorted.map(name).join(', ');
};
const lessonHref = (courseId: string, lessonId: string) => `/app/courses/${courseId}/lessons/${lessonId}`;

const STATE_STYLE: Record<StudySession['state'], { card: string; badge: string; note: string }> = {
  done: { card: 'border-emerald-500/30 bg-emerald-500/[0.06]', badge: 'bg-emerald-600 text-white', note: 'text-emerald-700' },
  missed: { card: 'border-amber-500/35 bg-amber-500/[0.07]', badge: 'bg-amber-500 text-white', note: 'text-amber-700' },
  today: { card: 'border-indigo-600 bg-indigo-600/[0.05] ring-1 ring-indigo-600', badge: 'bg-indigo-600 text-white', note: 'text-indigo-700' },
  upcoming: { card: 'border-slate-900/10', badge: 'bg-slate-100 text-slate-700', note: 'text-slate-500' },
};

// ---------------- Thẻ một buổi ----------------
const SessionCard: React.FC<{ s: StudySession; courseId: string; compact?: boolean }> = ({ s, courseId, compact }) => {
  const st = STATE_STYLE[s.state];
  const skills = [...new Set(s.lessons.map((l) => (l.skill ? SKILL[l.skill] : TYPE[l.type])).filter(Boolean))] as string[];
  const next = s.lessons.find((l) => !l.completed);
  return (
    <div id={`buoi-${s.no}`} className={cn('rounded-xl border p-4 flex flex-col gap-3 scroll-mt-28', st.card, compact && 'md:flex-row md:items-start md:gap-6')}>
      <div className={cn('flex items-center gap-2', compact && 'md:w-48 md:shrink-0 md:flex-col md:items-start md:gap-1')}>
        <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold', st.badge)}>
          Buổi {s.no}
          {s.state === 'done' && <CheckCircle2 className="w-3.5 h-3.5" />}
          {s.state === 'missed' && <AlertCircle className="w-3.5 h-3.5" />}
        </span>
        <span className="text-sm font-semibold text-slate-800">{dayLabel(s.date)}</span>
        <span className={cn('ml-auto inline-flex items-center gap-1 text-xs font-semibold tabular-nums', s.cups ? 'text-amber-600' : 'text-slate-400', compact && 'md:ml-0')}>
          <Trophy className="w-3.5 h-3.5" /> {s.cups}/{s.total}
        </span>
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <ul className="space-y-1.5">
          {s.lessons.map((l) => (
            <li key={l.id} className="flex items-start gap-2 text-[13px] leading-snug">
              <span className={cn('mt-1.5 w-1.5 h-1.5 rounded-full shrink-0', l.completed ? 'bg-emerald-500' : 'bg-slate-300')} />
              <Link to={lessonHref(courseId, l.id)} className={cn('hover:underline underline-offset-2', l.completed ? 'text-slate-500' : 'text-slate-800')}>
                {l.title}
              </Link>
            </li>
          ))}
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

      <div className={cn('flex items-center justify-between gap-2 text-xs', compact && 'md:w-44 md:shrink-0 md:flex-col md:items-end')}>
        <span className={st.note}>
          {s.state === 'done' && `Hoàn thành ${fullDate(s.completedAt!)}`}
          {s.state === 'missed' && 'Chưa hoàn thành buổi học này'}
          {s.state === 'today' && 'Buổi học hôm nay'}
          {s.state === 'upcoming' && s.cups > 0 && 'Đã học trước một phần'}
        </span>
        {next && (s.state === 'today' || s.state === 'missed') && (
          <Link to={lessonHref(courseId, next.id)} className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline">
            Học tiếp <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
};

// ---------------- Cột tiến độ ----------------
const ProgressPanel: React.FC<{ plan: StudyPlan; onReschedule: () => void; rescheduling: boolean }> = ({ plan, onReschedule, rescheduling }) => {
  const { stats, goal } = plan;
  const donePct = (stats.sessionsDone / Math.max(1, stats.sessionsTotal)) * 100;
  const planPct = (stats.plannedByToday / Math.max(1, stats.sessionsTotal)) * 100;
  const today = plan.sessions.find((s) => s.no === stats.todaySession);
  const next = plan.sessions.find((s) => s.no === stats.nextSession);
  const firstMissed = plan.sessions.find((s) => s.state === 'missed');
  const nextLesson = (today ?? next)?.lessons.find((l) => !l.completed);
  const jump = (no: number) => document.getElementById(`buoi-${no}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="space-y-4 xl:sticky xl:top-24">
      <Card padding="none">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-900/10">
          <h3 className="font-display font-bold text-slate-900">Tiến độ học</h3>
          {stats.missed > 0 && (
            <button onClick={onReschedule} disabled={rescheduling} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline disabled:opacity-50">
              <RotateCcw className={cn('w-3.5 h-3.5', rescheduling && 'animate-spin')} /> Xếp lại lịch
            </button>
          )}
        </div>
        <dl className="px-5 py-3 divide-y divide-slate-900/10 text-sm">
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
          <div className="py-3 space-y-2">
            <dt className="text-slate-600">Buổi học</dt>
            <dd>
              {/* Thanh kép: phần đậm = đã hoàn thành, phần nhạt = kế hoạch đến hôm nay */}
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
          <button onClick={() => jump(firstMissed.no)} className="w-full flex items-center gap-3 px-5 py-3 border-t border-slate-900/10 text-left text-sm hover:bg-slate-900/[0.03] transition-colors rounded-b-2xl">
            <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="flex-1 text-slate-700">
              Bạn có <b className="text-amber-700">{stats.missed}</b> buổi chưa hoàn thành
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        )}
      </Card>

      <Card>
        {today ? (
          <>
            <p className="text-xs font-semibold text-indigo-700">Hôm nay · {dayLabel(today.date)}</p>
            <p className="font-display font-bold text-slate-900 mt-1">
              Buổi {today.no}: {today.sectionTitle}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {today.total} bài · khoảng {today.durationMin} phút
            </p>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-800 font-semibold">Hôm nay không có buổi học.</p>
            <p className="text-xs text-slate-500 mt-1">{next ? `Buổi tiếp theo: Buổi ${next.no}, ${dayLabel(next.date)}.` : 'Bạn đã hoàn thành tất cả các buổi của khoá học.'}</p>
          </>
        )}
        {nextLesson && (
          <Button to={lessonHref(plan.course.id, nextLesson.id)} variant="primary" fullWidth className="mt-3" leftIcon={<Play className="w-4 h-4" />}>
            {today ? 'Vào học' : 'Học trước buổi tiếp theo'}
          </Button>
        )}
        <p className="mt-3 pt-3 border-t border-slate-900/10 text-xs text-slate-500">
          Lịch theo mục tiêu: {daysText(goal.studyDays)}, {goal.minutesPerDay} phút/ngày.{' '}
          {!goal.hasGoal && (
            <Link to="/onboarding/goal" className="font-semibold text-indigo-700 hover:underline">
              Đặt mục tiêu
            </Link>
          )}
        </p>
      </Card>
    </div>
  );
};

// ---------------- Tab Lịch học ----------------
const PlanView: React.FC<{ courses: MyCourse[]; courseId: string; onCourse: (id: string) => void; view: string; onView: (v: string) => void }> = ({ courses, courseId, onCourse, view, onView }) => {
  const { data: plan, isLoading } = useStudyPlan(courseId);
  const reschedule = useReschedulePlan();
  const scrolled = useRef<string | null>(null);

  // Mở trang: cuộn tới buổi hôm nay / buổi chưa xong gần nhất (một lần cho mỗi khoá)
  useEffect(() => {
    if (!plan || scrolled.current === plan.course.id) return;
    scrolled.current = plan.course.id;
    const target = plan.stats.todaySession ?? plan.stats.nextSession;
    if (target && target > 3) setTimeout(() => document.getElementById(`buoi-${target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  }, [plan]);

  const months = useMemo(() => {
    const out: { label: string; sessions: StudySession[] }[] = [];
    for (const s of plan?.sessions ?? []) {
      const label = monthLabel(s.date);
      if (out.at(-1)?.label !== label) out.push({ label, sessions: [] });
      out.at(-1)!.sessions.push(s);
    }
    return out;
  }, [plan]);

  const doReschedule = () =>
    reschedule.mutate(courseId, {
      onSuccess: () => toast.success('Đã xếp lại lịch', 'Các buổi chưa hoàn thành bắt đầu lại từ hôm nay.'),
      onError: (e) => toast.error('Chưa xếp lại được lịch', errorMessage(e)),
    });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
      <Card padding="none" className="min-w-0">
        <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b border-slate-900/10">
          {courses.length > 1 ? (
            <select value={courseId} onChange={(e) => onCourse(e.target.value)} aria-label="Chọn khoá học" className="max-w-full rounded-lg border border-slate-900/15 bg-transparent px-3 py-1.5 font-display font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40">
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          ) : (
            <h2 className="font-display text-lg font-bold text-slate-900">{courses[0]?.title}</h2>
          )}
          <div className="ml-auto inline-flex rounded-lg border border-slate-900/15 p-0.5" role="radiogroup" aria-label="Kiểu hiển thị">
            {[
              { v: 'grid', icon: LayoutGrid, label: 'Dạng lưới' },
              { v: 'list', icon: List, label: 'Dạng danh sách' },
            ].map(({ v, icon: Icon, label }) => (
              <button key={v} role="radio" aria-checked={view === v} aria-label={label} title={label} onClick={() => onView(v)} className={cn('p-1.5 rounded-md transition-colors', view === v ? 'bg-slate-900/[0.08] text-slate-900' : 'text-slate-500 hover:text-slate-900')}>
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 space-y-6">
          {isLoading && <Skeleton className="h-64 w-full" />}
          {plan && plan.sessions.length === 0 && <EmptyState compact icon={<CalendarDays />} title="Khoá học chưa có bài học" description="Giáo viên chưa đăng bài cho khoá này." />}
          {months.map((m) => (
            <section key={m.label}>
              <div className="flex items-center gap-3 mb-3">
                <span className="h-px flex-1 bg-slate-900/10" />
                <h3 className="text-xs font-semibold text-slate-500">{m.label}</h3>
                <span className="h-px flex-1 bg-slate-900/10" />
              </div>
              <div className={cn('grid gap-3', view === 'grid' ? 'sm:grid-cols-2 2xl:grid-cols-3' : 'grid-cols-1')}>
                {m.sessions.map((s) => (
                  <SessionCard key={s.no} s={s} courseId={plan!.course.id} compact={view === 'list'} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </Card>
      {plan ? <ProgressPanel plan={plan} onReschedule={doReschedule} rescheduling={reschedule.isPending} /> : <Skeleton className="h-80 w-full" />}
    </div>
  );
};

// ---------------- Tab Khoá học của tôi ----------------
const MyCoursesView: React.FC<{ courses: MyCourse[]; onPlan: (id: string) => void }> = ({ courses, onPlan }) => (
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {courses.map((c) => {
      const pct = Math.round(c.progressPct);
      return (
        <Card key={c.id} className="flex flex-col">
          <p className="text-xs font-semibold text-slate-500">{[c.track, c.level].filter(Boolean).join(' · ') || 'Khoá học'}</p>
          <h3 className="font-display font-bold text-slate-900 mt-1 leading-snug">{c.title}</h3>
          <p className="text-xs text-slate-500 mt-1">
            {c.lessonsCount} bài · học gần nhất {fullDate(c.lastStudiedAt)}
          </p>
          <div className="mt-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-600">{c.completedAt ? 'Đã hoàn thành' : 'Tiến độ'}</span>
              <span className="font-semibold text-slate-900 tabular-nums">{pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-900/10 flex items-center gap-2">
            <Button to={c.currentLessonId ? lessonHref(c.id, c.currentLessonId) : `/app/courses/${c.id}`} variant="primary" size="sm" className="flex-1" leftIcon={<Play className="w-4 h-4" />}>
              {pct > 0 ? 'Học tiếp' : 'Bắt đầu học'}
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<CalendarDays className="w-4 h-4" />} onClick={() => onPlan(c.id)}>
              Xem lịch
            </Button>
          </div>
        </Card>
      );
    })}
    <Link to="/courses" className="rounded-2xl border border-dashed border-slate-900/20 p-6 flex flex-col items-center justify-center text-center gap-2 text-slate-600 hover:border-slate-900/40 hover:text-slate-900 transition-colors min-h-[180px]">
      <Compass className="w-6 h-6" />
      <span className="font-semibold text-sm">Khám phá thêm khoá học</span>
    </Link>
  </div>
);

export const StudentStudyPlanPage: React.FC = () => {
  useDocumentTitle('Khoá học của tôi');
  const [params, setParams] = useSearchParams();
  const { data, isLoading } = useMyCourses();
  const courses = data?.courses ?? [];
  const tab = params.get('tab') === 'courses' ? 'courses' : 'plan';
  const view = params.get('view') === 'list' ? 'list' : 'grid';
  const courseId = params.get('course') && courses.some((c) => c.id === params.get('course')) ? params.get('course')! : courses[0]?.id;
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v === null ? next.delete(k) : next.set(k, v));
    setParams(next, { replace: true });
  };

  return (
    <div>
      <PageHeader title="Khoá học của tôi" description="Học theo buổi được xếp sẵn theo lịch mục tiêu của bạn. Bỏ lỡ buổi nào, bạn có thể xếp lại lịch bất cứ lúc nào." />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={(k) => set({ tab: k === 'plan' ? null : k })}
        items={[
          { key: 'plan', label: 'Lịch học', icon: <CalendarDays /> },
          { key: 'courses', label: 'Khoá học của tôi', icon: <BookOpen />, count: courses.length || undefined },
        ]}
      />
      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : courses.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpen />}
            title="Bạn chưa tham gia khoá học nào"
            description="Chọn một khoá học và mở bài đầu tiên — lịch học theo buổi sẽ tự xếp theo mục tiêu của bạn."
            action={
              <Button to="/courses" variant="primary">
                Chọn khoá học
              </Button>
            }
          />
        </Card>
      ) : tab === 'plan' ? (
        <PlanView courses={courses} courseId={courseId!} onCourse={(id) => set({ course: id })} view={view} onView={(v) => set({ view: v === 'grid' ? null : v })} />
      ) : (
        <MyCoursesView courses={courses} onPlan={(id) => set({ tab: null, course: id })} />
      )}
    </div>
  );
};
