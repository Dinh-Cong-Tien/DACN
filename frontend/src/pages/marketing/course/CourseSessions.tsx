/**
 * Khoá học chia theo BUỔI (trang /courses/:slug, chế độ "Theo buổi"):
 * - SessionBoard: các buổi dạng roadmap (đường dọc nối mốc từng buổi, thẻ so le 2 bên) hoặc dạng lưới; tự cuộn tới buổi hôm nay.
 * - PlanProgress: cột Tiến độ học (ngày còn lại, cúp, chặng, buổi so với kế hoạch, Xếp lại lịch, buổi hôm nay).
 * Dữ liệu: GET /catalog/courses/:id/plan (khách xem lịch mẫu từ hôm nay; học viên có tiến độ thật).
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BookOpen, CalendarClock, Check, CheckCircle2, ChevronRight, Flag, LayoutGrid, Lock, Milestone, Play, RotateCcw, Trophy } from 'lucide-react';
import { Button, Skeleton } from '@/shared/components/ui';
import type { StudyPlan, StudySession } from '@/shared/api/learner';
import { cn } from '@/shared/utils';

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const SKILL: Record<string, string> = { LISTENING: 'Nghe', READING: 'Đọc', GRAMMAR: 'Ngữ pháp', VOCABULARY: 'Từ vựng', WRITING: 'Viết', SPEAKING: 'Nói' };
const TYPE: Record<string, string> = { QUIZ: 'Bài tập', CHECKPOINT: 'Kiểm tra' };

const d = (s: string) => new Date(`${s}T00:00:00`);
export const dayLabel = (s: string) => `${WEEKDAY[d(s).getDay()]}, ${String(d(s).getDate()).padStart(2, '0')}/${String(d(s).getMonth() + 1).padStart(2, '0')}`;
const fullDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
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

type PlanLesson = StudySession['lessons'][number];
/** Bài tập lẻ ("Bài tập s/es 2", "Bài tập ed 3"…) — bài luyện Part, bài viết/nói, ôn tập, kiểm tra vẫn hiện riêng */
const isPractice = (l: PlanLesson) => /^bài tập\b/i.test(l.title);
/** Gộp ≥ 2 bài tập trong buổi thành 1 dòng "Bài tập" đặt ở vị trí bài tập đầu tiên */
const rows = (lessons: PlanLesson[]): ({ kind: 'lesson'; lesson: PlanLesson } | { kind: 'practice'; items: PlanLesson[] })[] => {
  const practice = lessons.filter(isPractice);
  if (practice.length < 2) return lessons.map((lesson) => ({ kind: 'lesson', lesson }));
  const out: ({ kind: 'lesson'; lesson: PlanLesson } | { kind: 'practice'; items: PlanLesson[] })[] = [];
  for (const l of lessons) {
    if (!isPractice(l)) out.push({ kind: 'lesson', lesson: l });
    else if (l === practice[0]) out.push({ kind: 'practice', items: practice });
  }
  return out;
};

const SessionCard: React.FC<{ s: StudySession; link: LessonLink; tracked: boolean; roadmap?: boolean; onChapter?: (sectionId: string) => void }> = ({ s, link, tracked, roadmap, onChapter }) => {
  const st = STATE_STYLE[tracked ? s.state : 'upcoming'];
  const skills = [...new Set(s.lessons.map((l) => (l.skill ? SKILL[l.skill] : TYPE[l.type])).filter(Boolean))] as string[];
  const next = s.lessons.find((l) => !l.completed);
  const nextHref = next ? link(next.id) : null;
  return (
    <div id={roadmap ? undefined : `buoi-${s.no}`} className={cn('rounded-xl border p-4 flex flex-col gap-3 scroll-mt-28', st.card)}>
      <div className="flex items-center gap-2">
        <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold', st.badge)}>
          Buổi {s.no}
          {tracked && s.state === 'done' && <CheckCircle2 className="w-3.5 h-3.5" />}
          {tracked && s.state === 'missed' && <AlertCircle className="w-3.5 h-3.5" />}
        </span>
        {tracked && <span className={cn('text-sm font-semibold text-slate-800', roadmap && 'md:hidden')}>{dayLabel(s.date)}</span>}
        <span className={cn('ml-auto inline-flex items-center gap-1 text-xs font-semibold tabular-nums', s.cups ? 'text-amber-600' : 'text-slate-400')}>
          <Trophy className="w-3.5 h-3.5" /> {s.cups}/{s.total}
        </span>
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        {/* Buổi thuộc chương nào → bấm để mở chương đó ở chế độ Theo chương */}
        {onChapter ? (
          <button type="button" onClick={() => onChapter(s.sectionId)} className="group/ch inline-flex max-w-full items-center gap-1 text-left text-[12px] font-semibold text-slate-500 hover:text-indigo-700">
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{s.sectionTitle}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover/ch:opacity-100" />
          </button>
        ) : (
          <p className="truncate text-[12px] font-semibold text-slate-500">{s.sectionTitle}</p>
        )}
        <ul className="space-y-1.5">
          {rows(s.lessons).map((row) => {
            if (row.kind === 'practice') {
              // Gộp các bài tập trong buổi thành 1 dòng: mở bài tập chưa làm đầu tiên
              const done = row.items.filter((l) => l.completed).length;
              const target = row.items.find((l) => !l.completed) ?? row.items[0];
              const href = link(target.id);
              const all = done === row.items.length;
              return (
                <li key={`bt-${target.id}`} className="flex items-start gap-2 text-[13px] leading-snug">
                  <span className={cn('mt-1.5 w-1.5 h-1.5 rounded-full shrink-0', all ? 'bg-emerald-500' : 'bg-slate-300')} />
                  {href ? (
                    <Link to={href} className={cn('hover:underline underline-offset-2', all ? 'text-slate-500' : 'text-slate-800')}>
                      Bài tập
                    </Link>
                  ) : (
                    <span className="inline-flex items-start gap-1 text-slate-400" title="Mở sau khi học xong bài trước">
                      Bài tập <Lock className="w-3 h-3 mt-0.5 shrink-0" />
                    </span>
                  )}
                  <span className="text-[12px] text-slate-500 tabular-nums">
                    · {row.items.length} bài{done > 0 && !all ? `, xong ${done}` : ''}
                  </span>
                </li>
              );
            }
            const l = row.lesson;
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
        <div className="flex items-center justify-between gap-2 text-xs">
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

const TILE: Record<StudySession['state'], string> = {
  done: 'bg-emerald-500/[0.09]',
  missed: 'bg-amber-500/[0.09]',
  today: 'bg-indigo-600/[0.07] ring-1 ring-inset ring-indigo-600/60',
  upcoming: 'bg-slate-100',
};
const TILE_MAX = 2;

/** Thẻ buổi gọn cho dạng lưới: tối đa 2 dòng bài, 1 chip kỹ năng, 1 dòng trạng thái */
const SessionTile: React.FC<{ s: StudySession; link: LessonLink; tracked: boolean }> = ({ s, link, tracked }) => {
  const state = tracked ? s.state : 'upcoming';
  const st = STATE_STYLE[state];
  const skills = [...new Set(s.lessons.map((l) => (l.skill ? SKILL[l.skill] : TYPE[l.type])).filter(Boolean))] as string[];
  const list = rows(s.lessons);
  const shown = list.slice(0, TILE_MAX);
  const more = list.slice(TILE_MAX).reduce((t, r) => t + (r.kind === 'practice' ? r.items.length : 1), 0);
  const next = s.lessons.find((l) => !l.completed);
  const nextHref = next ? link(next.id) : null;
  const note = !tracked
    ? `${s.durationMin} phút`
    : { done: s.completedAt ? `Hoàn thành ${fullDate(s.completedAt)}` : 'Đã hoàn thành', missed: 'Bạn chưa hoàn thành buổi học này', today: 'Buổi học hôm nay', upcoming: s.cups > 0 ? 'Đã học trước một phần' : `${s.durationMin} phút` }[state];

  return (
    <div id={`buoi-${s.no}`} className={cn('flex min-w-0 scroll-mt-28 flex-col gap-3 rounded-2xl p-4', TILE[state])}>
      <div className="flex items-center gap-2">
        <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold', st.badge)}>
          Buổi {s.no}
          {state === 'done' && <CheckCircle2 className="h-3.5 w-3.5" />}
          {state === 'missed' && <AlertCircle className="h-3.5 w-3.5" />}
        </span>
        {tracked && <span className="truncate text-[13px] font-semibold text-slate-800">{dayLabel(s.date)}</span>}
        <span className={cn('ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums', s.cups ? 'text-amber-600' : 'text-slate-400')}>
          <Trophy className="h-3.5 w-3.5" /> {s.cups}/{s.total}
        </span>
      </div>

      <ul className="space-y-1.5">
        {shown.map((row) => {
          const items = row.kind === 'practice' ? row.items : [row.lesson];
          const done = items.every((l) => l.completed);
          const target = items.find((l) => !l.completed) ?? items[0];
          const href = link(target.id);
          const title = row.kind === 'practice' ? `Bài tập · ${row.items.length} bài` : row.lesson.title;
          return (
            <li key={target.id} className="flex items-center gap-2 text-[13px]">
              <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', done ? 'bg-emerald-500' : state === 'missed' ? 'bg-amber-500' : 'bg-indigo-500')} />
              {href ? (
                <Link to={href} title={title} className={cn('truncate hover:underline underline-offset-2', done ? 'text-slate-500' : 'text-slate-700')}>
                  {title}
                </Link>
              ) : (
                <span title={`${title} — mở sau khi học xong bài trước`} className="truncate text-slate-400">
                  {title}
                </span>
              )}
            </li>
          );
        })}
        {more > 0 && <li className="pl-3.5 text-xs text-slate-500">+{more} bài nữa</li>}
      </ul>

      {skills.length > 0 && (
        <span className="self-start rounded-full border border-slate-900/10 bg-white px-3 py-1 text-xs font-medium text-slate-700">
          {skills[0]}
          {skills.length > 1 && ` +${skills.length - 1} kỹ năng`}
        </span>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 text-xs">
        <span className={tracked ? st.note : 'text-slate-500'}>{note}</span>
        {tracked && nextHref && (state === 'today' || state === 'missed') && (
          <Link to={nextHref} className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-indigo-700 hover:underline">
            Học <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
};

const NODE: Record<StudySession['state'], string> = {
  done: 'bg-emerald-600 text-white',
  missed: 'bg-amber-500 text-white',
  today: 'bg-indigo-600 text-white ring-4 ring-indigo-600/20',
  upcoming: 'bg-white text-slate-500 border-2 border-slate-300',
};

/** Đoạn đường dọc trong cột mốc (nối liền giữa các hàng; xanh = đoạn đã đi qua) */
const Rail: React.FC<{ on?: boolean; top?: boolean; bottom?: boolean; children?: React.ReactNode }> = ({ on, top = true, bottom = true, children }) => (
  <div className="relative flex justify-center">
    <span aria-hidden className={cn('absolute left-1/2 w-0.5 -translate-x-1/2', top ? 'top-0' : 'top-6', bottom ? 'bottom-0' : 'h-6', on ? 'bg-emerald-500' : 'bg-slate-200')} />
    {children}
  </div>
);

type StageGroup = { label: string; sessions: StudySession[] };
/** Dòng phụ của cột mốc chặng: đã xong / ngày dự kiến xong (theo lịch) / số buổi */
const stageNote = (g: StageGroup, tracked: boolean) => {
  const last = g.sessions.at(-1)!;
  if (!tracked) return `${g.sessions.length} buổi · ${g.sessions.reduce((t, x) => t + x.total, 0)} bài`;
  if (g.sessions.every((x) => x.state === 'done')) return 'Đã hoàn thành';
  return `Dự kiến xong ${dayLabel(last.date)}`;
};

/**
 * Roadmap dạng timeline một phía: [ngày học] [đường + mốc] [thẻ buổi].
 * Mỗi chặng mở đầu bằng cột mốc có thanh tiến độ riêng; cuối đường là mốc Hoàn thành khoá học.
 */
const Roadmap: React.FC<{ groups: StageGroup[]; link: LessonLink; tracked: boolean; onChapter?: (sectionId: string) => void }> = ({ groups, link, tracked, onChapter }) => {
  const rowCls = 'grid grid-cols-[40px_1fr] gap-x-3 md:grid-cols-[92px_40px_1fr] md:gap-x-4';
  const all = groups.flatMap((g) => g.sessions);
  const courseDone = tracked && all.length > 0 && all.every((x) => x.state === 'done');
  return (
    <ol>
      {groups.map((g, gi) => {
        const doneCount = tracked ? g.sessions.filter((x) => x.state === 'done').length : 0;
        const stageDone = tracked && doneCount === g.sessions.length;
        const prevDone = gi > 0 && tracked && groups[gi - 1].sessions.every((x) => x.state === 'done');
        return (
          <React.Fragment key={`${g.label}-${gi}`}>
            {/* Cột mốc chặng */}
            <li className={rowCls}>
              <div className="hidden md:block" />
              <Rail on={prevDone} top={gi > 0}>
                <span className={cn('relative z-10 mt-4 flex h-10 w-10 items-center justify-center rounded-xl shadow-sm', stageDone ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white')}>
                  <Flag className="h-4 w-4" />
                </span>
              </Rail>
              <div className="py-3">
                <div className={cn('rounded-xl border px-4 py-3', stageDone ? 'border-emerald-500/30 bg-emerald-500/[0.06]' : 'border-slate-200 bg-white')}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="font-display text-[15px] font-bold text-slate-900">{g.label}</h3>
                    <span className="text-xs text-slate-500">{stageNote(g, tracked)}</span>
                  </div>
                  {tracked && (
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(doneCount / g.sessions.length) * 100}%` }} />
                      </div>
                      <span className="text-[11px] font-semibold tabular-nums text-slate-600">
                        {doneCount}/{g.sessions.length} buổi
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </li>

            {g.sessions.map((s) => {
              const state = tracked ? s.state : 'upcoming';
              return (
                <li key={s.no} id={`buoi-${s.no}`} className={cn(rowCls, 'scroll-mt-28')}>
                  {/* Cột ngày (máy tính) */}
                  <div className="hidden md:flex flex-col items-end pt-5 text-right">
                    {tracked ? (
                      <>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{WEEKDAY[new Date(`${s.date}T00:00:00`).getDay()]}</span>
                        <span className={cn('font-display text-lg font-bold leading-tight tabular-nums', state === 'today' ? 'text-indigo-700' : 'text-slate-800')}>{dayLabel(s.date).slice(4)}</span>
                        {state === 'today' && <span className="mt-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">Hôm nay</span>}
                      </>
                    ) : (
                      <span className="text-xs text-slate-500">{s.durationMin} phút</span>
                    )}
                  </div>
                  <Rail on={tracked && s.state === 'done'}>
                    <span className={cn('relative z-10 mt-4 flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold tabular-nums shadow-sm', NODE[state])}>
                      {state === 'done' ? <Check className="h-5 w-5 stroke-[3]" /> : s.no}
                    </span>
                  </Rail>
                  <div className="min-w-0 py-2">
                    <SessionCard s={s} link={link} tracked={tracked} roadmap onChapter={onChapter} />
                  </div>
                </li>
              );
            })}
          </React.Fragment>
        );
      })}
      {/* Đích: hoàn thành khoá học */}
      <li className={rowCls}>
        <div className="hidden md:block" />
        <Rail on={courseDone} bottom={false}>
          <span className={cn('relative z-10 mt-4 flex h-10 w-10 items-center justify-center rounded-full shadow-sm', courseDone ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white')}>
            <Trophy className="h-5 w-5" />
          </span>
        </Rail>
        <div className="py-5">
          <p className="font-display text-[15px] font-bold text-slate-900">Hoàn thành khoá học</p>
          <p className="text-xs text-slate-500">{tracked && all.length ? (courseDone ? 'Bạn đã hoàn thành toàn bộ lộ trình.' : `Dự kiến ${dayLabel(all.at(-1)!.date)} nếu học đúng lịch`) : `${all.length} buổi theo thứ tự`}</p>
        </div>
      </li>
    </ol>
  );
};

/** Danh sách buổi gom theo chặng. tracked=false (khách / chưa học khoá): không hiện ngày & trạng thái */
export type BoardView = 'roadmap' | 'grid';
export const SessionBoard: React.FC<{ plan?: StudyPlan; loading?: boolean; link: LessonLink; tracked: boolean; view: BoardView; onView: (v: BoardView) => void; onChapter?: (sectionId: string) => void }> = ({
  plan,
  loading,
  link,
  tracked,
  view,
  onView,
  onChapter,
}) => {
  const scrolled = useRef<string | null>(null);
  useEffect(() => {
    if (!plan || !tracked || scrolled.current === plan.course.id) return;
    scrolled.current = plan.course.id;
    const target = plan.stats.todaySession ?? plan.stats.nextSession;
    if (target && target > 2) setTimeout(() => document.getElementById(`buoi-${target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  }, [plan, tracked]);

  const groups = useMemo(() => {
    const out: StageGroup[] = [];
    for (const s of plan?.sessions ?? []) {
      // Gom theo chặng của khoá (Chặng 1 · Phát âm…) — mỗi chặng là một cột mốc trên lộ trình
      const label = s.partTitle ?? s.sectionTitle;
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
              { v: 'roadmap', icon: Milestone, label: 'Dạng lộ trình' },
              { v: 'grid', icon: LayoutGrid, label: 'Dạng lưới' },
            ] as const
          ).map(({ v, icon: Icon, label }) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} aria-label={label} title={label} onClick={() => onView(v)} className={cn('p-1.5 rounded-md transition-colors', view === v ? 'bg-slate-900/[0.08] text-slate-900' : 'text-slate-500 hover:text-slate-900')}>
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
      </div>
      {loading && <Skeleton className="h-64 w-full" />}
      {view === 'roadmap' ? (
        <Roadmap groups={groups} link={link} tracked={tracked} onChapter={onChapter} />
      ) : (
        groups.map((g, gi) => (
          <section key={`${g.label}-${gi}`}>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <Flag className="h-4 w-4 shrink-0 text-amber-600" />
              <h3 className="text-[13px] font-bold text-slate-800">{g.label}</h3>
              <span className="text-[11px] text-slate-500">{stageNote(g, tracked)}</span>
              <span className="hidden h-px flex-1 bg-slate-900/10 sm:block" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.sessions.map((s) => (
                <SessionTile key={s.no} s={s} link={link} tracked={tracked} />
              ))}
            </div>
          </section>
        ))
      )}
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
