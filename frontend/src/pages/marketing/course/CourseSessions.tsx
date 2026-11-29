/**
 * Khoá học chia theo BUỔI (trang /courses/:slug, chế độ "Theo buổi"):
 * - SessionBoard: dạng lộ trình (bảng thẻ "Buổi n" kiểu study plan: Bài mới / Kiểm tra / Ôn lần 1 / Ôn lần 2) hoặc dạng lưới; gom theo tháng; tự cuộn tới buổi hôm nay.
 * - PlanProgress: cột Tiến độ học (ngày còn lại, cúp, chặng, buổi so với kế hoạch, Xếp lại lịch, buổi hôm nay).
 * Dữ liệu: GET /catalog/courses/:id/plan (khách xem lịch mẫu từ hôm nay; học viên có tiến độ thật).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Award, BookOpen, ClipboardCheck, CalendarClock, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight, Clock, Layers, LayoutGrid, Lock, Milestone, Play, RotateCcw, Trophy } from 'lucide-react';
import { Button, Skeleton } from '@/shared/components/ui';
import { useCourseMastery, type StudyPlan, type StudySession } from '@/shared/api/learner';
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

/**
 * Flashcard của buổi: thẻ lấy từ từ vựng / mẫu câu / ngữ pháp / phát âm của các bài trong buổi (buổi ôn tập: thẻ các buổi liền trước).
 * Khoá khi chưa học khoá hoặc mọi bài của buổi còn khoá; hiện số thẻ đã nhớ và số thẻ đến hạn ôn.
 */
const FlashcardLink: React.FC<{ s: StudySession; courseId?: string; className?: string }> = ({ s, courseId, className }) => {
  const f = s.flashcards;
  if (!f || !courseId) return null;
  const label = f.review ? 'Flashcard ôn tập' : 'Flashcard';
  const base = 'flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] leading-tight';
  if (f.locked)
    return (
      <div title={f.available ? '' : 'Mở khi bạn học tới các bài của buổi này'} className={cn(base, 'cursor-not-allowed border-dashed border-slate-300 text-slate-400', className)}>
        <Lock className="h-3 w-3 shrink-0" />
        <span className="min-w-0 truncate">
          {label} · {f.total} thẻ
        </span>
      </div>
    );
  return (
    <Link
      to={`/app/courses/${courseId}/buoi/${s.no}/flashcard`}
      title={`${f.available} thẻ · đã nhớ ${f.learned} · thuộc ${f.mastered}${f.due ? ` · ${f.due} thẻ đến hạn ôn` : ''}`}
      className={cn(base, 'border-violet-500/30 bg-violet-500/[0.07] text-slate-700 transition-colors hover:border-violet-500/60 hover:bg-violet-500/[0.12]', className)}
    >
      <Layers className="h-3 w-3 shrink-0 text-violet-600" />
      <span className="min-w-0 flex-1 truncate font-semibold">{label}</span>
      {f.due > 0 ? (
        <span className="shrink-0 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold tabular-nums text-white">{f.due} ôn</span>
      ) : (
        <span className="shrink-0 tabular-nums text-slate-500">
          {f.learned}/{f.available}
        </span>
      )}
    </Link>
  );
};

/** Kiểm tra nhanh cuối buổi: mở khi đã hoàn thành ≥ 1 bài có bài tập trong buổi; hiện điểm cao nhất và số bài "nắm chắc" */
const QuizLink: React.FC<{ s: StudySession; courseId?: string; className?: string }> = ({ s, courseId, className }) => {
  const { data } = useCourseMastery(courseId);
  const m = data?.sessions.find((x) => x.no === s.no);
  if (!courseId || !m || (!m.quizAvailable && !m.quiz)) return null;
  const passed = !!m.quiz?.passed;
  return (
    <Link
      to={`/app/courses/${courseId}/buoi/${s.no}/kiem-tra`}
      title={`Kiểm tra nhanh 10 câu trộn từ các bài đã học · ${m.mastered}/${m.lessons} bài nắm chắc`}
      className={cn(
        'flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] leading-tight transition-colors',
        passed ? 'border-emerald-500/40 bg-emerald-500/[0.08] text-emerald-800 hover:bg-emerald-500/[0.14]' : 'border-sky-500/30 bg-sky-500/[0.07] text-slate-700 hover:border-sky-500/60 hover:bg-sky-500/[0.12]',
        className
      )}
    >
      {passed ? <Award className="h-3 w-3 shrink-0 text-emerald-600" /> : <ClipboardCheck className="h-3 w-3 shrink-0 text-sky-600" />}
      <span className="min-w-0 flex-1 truncate font-semibold">{passed ? 'Đã củng cố' : 'Kiểm tra nhanh'}</span>
      <span className="shrink-0 tabular-nums text-slate-500">{m.quiz ? `${m.quiz.best}%` : `${m.mastered}/${m.lessons}`}</span>
    </Link>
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
const SessionTile: React.FC<{ s: StudySession; link: LessonLink; tracked: boolean; courseId?: string }> = ({ s, link, tracked, courseId }) => {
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

      <FlashcardLink s={s} courseId={courseId} className="self-start" />
      <QuizLink s={s} courseId={courseId} className="self-start" />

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

/** Loại khối trong thẻ buổi — màu theo chú thích ở đầu lộ trình */
type BlockKind = 'new' | 'test' | 'review1' | 'review2';
const BLOCK: Record<BlockKind, { label: string; cls: string }> = {
  new: { label: 'Bài học mới', cls: 'border-amber-500/30 bg-amber-500/[0.08]' },
  test: { label: 'Kiểm tra', cls: 'border-slate-500/35 bg-slate-500/[0.08]' },
  review1: { label: 'Ôn lần 1', cls: 'border-emerald-500/30 bg-emerald-500/[0.08]' },
  review2: { label: 'Ôn lần 2', cls: 'border-sky-500/30 bg-sky-500/[0.09]' },
};
const LEGEND_DOT: Record<BlockKind, string> = { new: 'bg-amber-400', test: 'bg-slate-500', review1: 'bg-emerald-400', review2: 'bg-sky-400' };
/** Ôn ngắt quãng: bài chính của buổi n được nhắc ôn ở buổi n + 2 (lần 1, ~4–5 ngày sau) và buổi n + 6 (lần 2, ~2 tuần sau với 3 buổi/tuần) */
const REVIEW_GAP = { review1: 2, review2: 6 } as const;
const isTest = (l: PlanLesson) => l.type === 'CHECKPOINT' || /^(bài )?kiểm tra\b/i.test(l.title);
/** Bài đại diện để ôn lại: bài học đầu tiên của buổi (không phải bài kiểm tra; ưu tiên bài giảng hơn bài tập lẻ) */
const topicOf = (s?: StudySession) => s?.lessons.find((l) => !isTest(l) && !isPractice(l)) ?? s?.lessons.find((l) => !isTest(l)) ?? null;

type Block = { key: string; kind: BlockKind; title: string; sub?: string; lessons: PlanLesson[]; from?: number };
const blocksOf = (s: StudySession, byNo: Map<number, StudySession>): Block[] => {
  const main: Block[] = rows(s.lessons).map((r) =>
    r.kind === 'practice'
      ? { key: r.items[0].id, kind: 'new', title: 'Bài tập', sub: `${r.items.length} bài`, lessons: r.items }
      : { key: r.lesson.id, kind: isTest(r.lesson) ? 'test' : 'new', title: r.lesson.title, lessons: [r.lesson] }
  );
  const reviews = (['review1', 'review2'] as const).flatMap((k): Block[] => {
    const src = byNo.get(s.no - REVIEW_GAP[k]);
    const topic = topicOf(src);
    return src && topic ? [{ key: `${k}-${topic.id}`, kind: k, title: topic.title, lessons: [topic], from: src.no }] : [];
  });
  return [...main, ...reviews];
};

const TAB: Record<StudySession['state'], string> = {
  done: 'bg-emerald-600 text-white',
  missed: 'bg-amber-500 text-white',
  today: 'bg-indigo-600 text-white',
  upcoming: 'border border-slate-300 bg-white text-slate-700',
};
/** Số khối bài mới hiện sẵn trong thẻ; còn lại bấm "+n bài" */
const MAIN_MAX = 3;

const PlanBlock: React.FC<{ b: Block; link: LessonLink; tracked: boolean; nextId?: string }> = ({ b, link, tracked, nextId }) => {
  const target = b.lessons.find((l) => !l.completed) ?? b.lessons[0];
  const href = link(target.id);
  const review = b.from !== undefined;
  // khối ôn tập không có tiến độ riêng → không đánh dấu xong
  const done = tracked && !review && b.lessons.every((l) => l.completed);
  const current = tracked && !review && !!nextId && b.lessons.some((l) => l.id === nextId);
  const body = (
    <>
      <span className="sr-only">{BLOCK[b.kind].label}: </span>
      {(review || b.kind === 'test') && (
        <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">{review ? `${BLOCK[b.kind].label} · Buổi ${b.from}` : BLOCK.test.label}</span>
      )}
      <span className={cn('line-clamp-3 text-[12.5px] font-medium leading-snug', done ? 'text-slate-500' : href ? 'text-slate-800' : 'text-slate-400')}>{b.title}</span>
      {b.sub && <span className="mt-0.5 block text-[11px] text-slate-500">{b.sub}</span>}
      {done && <CheckCircle2 className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-emerald-600" />}
      {!href && !done && <Lock className="absolute right-1.5 top-1.5 h-3 w-3 text-slate-400" />}
    </>
  );
  const cls = cn('relative block rounded-lg border px-2.5 py-2 pr-6 text-left', BLOCK[b.kind].cls, current && 'ring-2 ring-indigo-500/60');
  return href ? (
    <Link to={href} title={b.title} className={cn(cls, 'transition-colors hover:border-slate-900/30')}>
      {body}
    </Link>
  ) : (
    <div title={`${b.title} — mở sau khi học xong bài trước`} className={cn(cls, 'cursor-not-allowed')}>
      {body}
    </div>
  );
};

/** Thẻ buổi trên bảng lộ trình: nhãn "Buổi n" + các khối bài mới / kiểm tra / ôn tập */
const PlanCard: React.FC<{ s: StudySession; blocks: Block[]; link: LessonLink; tracked: boolean; nextId?: string; onChapter?: (sectionId: string) => void; courseId?: string }> = ({ s, blocks, link, tracked, nextId, onChapter, courseId }) => {
  const [open, setOpen] = useState(false);
  const state = tracked ? s.state : 'upcoming';
  const main = blocks.filter((b) => b.from === undefined);
  const reviews = blocks.filter((b) => b.from !== undefined);
  const shown = open ? main : main.slice(0, MAIN_MAX);
  return (
    <article id={`buoi-${s.no}`} className={cn('relative mt-3 flex min-w-0 scroll-mt-28 flex-col rounded-xl border bg-white px-2.5 pb-2.5 pt-5', state === 'today' ? 'border-indigo-500/60 shadow-sm ring-4 ring-indigo-500/10' : 'border-slate-200')}>
      <span className={cn('absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold tabular-nums shadow-sm', TAB[state])}>
        Buổi {s.no}
        {state === 'done' && <Check className="h-3.5 w-3.5 stroke-[3]" />}
      </span>
      {tracked && (
        <p className={cn('mb-2 text-center text-[11px] tabular-nums', state === 'today' ? 'font-semibold text-indigo-700' : state === 'missed' ? 'text-amber-700' : 'text-slate-500')}>
          {dayLabel(s.date)}
          {state === 'today' ? ' · Hôm nay' : state === 'missed' ? ' · Chưa học' : ''}
        </p>
      )}
      <div className="flex flex-1 flex-col gap-1.5">
        {shown.map((b) => (
          <PlanBlock key={b.key} b={b} link={link} tracked={tracked} nextId={nextId} />
        ))}
        {main.length > MAIN_MAX && (
          <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900">
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
            {open ? 'Thu gọn' : `+${main.length - MAIN_MAX} bài`}
          </button>
        )}
        {reviews.map((b) => (
          <PlanBlock key={b.key} b={b} link={link} tracked={tracked} nextId={nextId} />
        ))}
        <FlashcardLink s={s} courseId={courseId} className="mt-auto" />
        <QuizLink s={s} courseId={courseId} />
      </div>
      <footer className="mt-2.5 flex items-center gap-2.5 border-t border-slate-100 pt-2 text-[11px] tabular-nums text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" /> {s.durationMin} phút
        </span>
        <span className={cn('inline-flex items-center gap-1 font-semibold', s.cups ? 'text-amber-600' : 'text-slate-400')} title="Cúp đạt được / số bài">
          <Trophy className="h-3 w-3" /> {s.cups}/{s.total}
        </span>
        {onChapter && (
          <button type="button" onClick={() => onChapter(s.sectionId)} title={s.sectionTitle} aria-label={`Xem chương: ${s.sectionTitle}`} className="ml-auto rounded p-0.5 text-slate-400 hover:bg-slate-900/[0.05] hover:text-indigo-700">
            <BookOpen className="h-3.5 w-3.5" />
          </button>
        )}
      </footer>
    </article>
  );
};

type StageGroup = { label: string; sessions: StudySession[] };

/**
 * Bảng lộ trình theo buổi (kiểu study plan): lưới thẻ "Buổi n", mỗi thẻ gồm khối Bài mới / Kiểm tra
 * và khối ôn lại bài của buổi trước đó (Ôn lần 1: 2 buổi trước, Ôn lần 2: 6 buổi trước). Gom theo tháng học.
 */
const Roadmap: React.FC<{ groups: StageGroup[]; link: LessonLink; tracked: boolean; onChapter?: (sectionId: string) => void; courseId?: string }> = ({ groups, link, tracked, onChapter, courseId }) => {
  const all = useMemo(() => groups.flatMap((g) => g.sessions), [groups]);
  const byNo = useMemo(() => new Map(all.map((s) => [s.no, s])), [all]);
  const courseDone = tracked && all.length > 0 && all.every((x) => x.state === 'done');
  // bài cần học tiếp (mở được) → viền nổi bật
  const nextId = tracked ? all.flatMap((s) => s.lessons).find((l) => !l.completed && link(l.id))?.id : undefined;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700">
        {(Object.keys(BLOCK) as BlockKind[]).map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={cn('h-3 w-3 rounded-sm', LEGEND_DOT[k])} />
            {BLOCK[k].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <Layers className="h-3 w-3 text-violet-600" /> Flashcard của buổi
        </span>
        <span className="text-[11px] text-slate-500 sm:ml-auto">Bài của mỗi buổi được ôn lại sau 2 buổi và sau 6 buổi; thẻ flashcard tự hẹn ngày ôn.</span>
      </div>

      {groups.map((g, gi) => {
        const doneCount = tracked ? g.sessions.filter((x) => x.state === 'done').length : 0;
        return (
          <section key={`${g.label}-${gi}`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 border-b border-slate-200 pb-2">
              <h3 className="inline-flex items-center gap-2 font-display text-[15px] font-bold text-slate-900">
                <CalendarDays className="h-4 w-4 text-slate-500" /> {g.label}
              </h3>
              <span className="text-xs tabular-nums text-slate-500">{tracked ? `${doneCount}/${g.sessions.length} buổi đã xong` : `${g.sessions.length} buổi`}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3 xl:grid-cols-4">
              {g.sessions.map((s) => (
                <PlanCard key={s.no} s={s} blocks={blocksOf(s, byNo)} link={link} tracked={tracked} nextId={nextId} onChapter={onChapter} courseId={courseId} />
              ))}
            </div>
          </section>
        );
      })}

      {all.length > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white', courseDone ? 'bg-emerald-600' : 'bg-amber-500')}>
            <Trophy className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-[14px] font-bold text-slate-900">Hoàn thành khoá học</p>
            <p className="text-xs text-slate-500">{tracked ? (courseDone ? 'Bạn đã hoàn thành toàn bộ lộ trình.' : `Dự kiến ${dayLabel(all.at(-1)!.date)} nếu học đúng lịch`) : `${all.length} buổi theo thứ tự`}</p>
          </div>
        </div>
      )}
    </div>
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
      // Gom theo tháng học (Tháng 11 Năm 2026); khách / chưa học khoá chưa có lịch thật → gom mỗi 10 buổi
      const [y, m] = s.date.split('-');
      const from = Math.floor((s.no - 1) / 10) * 10 + 1;
      const label = tracked ? `Tháng ${Number(m)} Năm ${y}` : `Buổi ${from}–${Math.min(from + 9, plan!.sessions.length)}`;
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
        <Roadmap groups={groups} link={link} tracked={tracked} onChapter={onChapter} courseId={plan?.course.id} />
      ) : (
        groups.map((g, gi) => (
          <section key={`${g.label}-${gi}`}>
            <div className="mb-3 flex items-center gap-4">
              <span className="h-px flex-1 bg-slate-900/10" />
              <h3 className="font-display text-base font-bold text-slate-600">{g.label}</h3>
              <span className="h-px flex-1 bg-slate-900/10" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.sessions.map((s) => (
                <SessionTile key={s.no} s={s} link={link} tracked={tracked} courseId={plan?.course.id} />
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
          Lịch học: {daysText(goal.sessionDays ?? goal.studyDays)}, {goal.minutesPerDay} phút/buổi, nghỉ ít nhất 1 ngày giữa 2 buổi.{' '}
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
