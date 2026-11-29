/**
 * Flashcard của một buổi học — /app/courses/:courseId/buoi/:no/flashcard
 *
 * Bộ thẻ = từ vựng của các bài trong buổi; buổi ôn tập dùng thẻ các buổi liền trước.
 * Ba cách luyện:
 *   - Học buổi này (mặc định): thẻ đến hạn của buổi trước → thẻ đến hạn / đang học của buổi → tối đa 20 thẻ mới mỗi lượt
 *   - Ôn thẻ đến hạn: chỉ thẻ đã tới ngày ôn (buổi này + các buổi trước)
 *   - Luyện lại cả bộ: mọi thẻ của buổi, không theo lịch
 * Mỗi lần chấm (Quên / Khó / Nhớ / Dễ) → SM-2 trên máy chủ hẹn ngày ôn lại. Lượt đang học giữ nguyên thứ tự tới khi xong.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Lock, Play, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Breadcrumb, Button, EmptyState, Skeleton } from '@/shared/components/ui';
import { StudyRound, StudyStylePicker, STUDY_STYLES, type StudyStyle } from '@/engines/vocab-flashcard/StudyRound';
import { FlashcardFinish } from '@/engines/vocab-flashcard/FlashcardFinish';
import { CARD_KIND, CARD_STATUS, courseCardToVocab, isCardDue } from '@/engines/vocab-flashcard/courseCards';
import { errorMessage } from '@/shared/api/client';
import { useCourseCardReview, useInvalidateCourseCards, useSessionDeck, type CourseCard, type CourseCardKind } from '@/shared/api/learner';
import { removeWord, saveWord, useInvalidateSavedWords, useSavedWords } from '@/shared/api/vocabNotes';
import type { VocabWord } from '@/shared/types';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';

type Mode = 'buoi' | 'den-han' | 'tat-ca';
const NEW_PER_ROUND = 20;

const KIND = CARD_KIND;
const STATUS = CARD_STATUS;
const isDue = isCardDue;
const dueDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

const toVocab = courseCardToVocab;

const Stat: React.FC<{ label: string; value: number; tone?: string; hint?: string }> = ({ label, value, tone = 'text-slate-900', hint }) => (
  <div className="bg-white px-4 py-3">
    <dt className="text-[12px] text-slate-500">{label}</dt>
    <dd className={cn('font-display text-2xl font-bold tabular-nums', tone)}>{value}</dd>
    {hint && <dd className="text-[11px] text-slate-400">{hint}</dd>}
  </div>
);

export const StudentSessionFlashcardPage: React.FC = () => {
  const { courseId = '', no: noParam = '' } = useParams<{ courseId: string; no: string }>();
  const no = Number(noParam) || undefined;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: deck, isLoading, error } = useSessionDeck(courseId, no);
  const review = useCourseCardReview(courseId);
  const refresh = useInvalidateCourseCards();

  // Bộ lọc + cách luyện (đang học lưu trên URL: Esc / "Về bộ thẻ" quay lại trang tổng quan)
  const [mode, setMode] = useState<Mode>('buoi');
  const [lesson, setLesson] = useState<string>('all');
  const [kinds, setKinds] = useState<CourseCardKind[]>([]);
  const [mixed, setMixed] = useState(false);
  const [style, setStyle] = useState<StudyStyle>('flashcard');
  const studying = params.get('hoc') === '1';
  const [round, setRound] = useState<{ cards: VocabWord[]; rest: number } | null>(null);
  const [done, setDone] = useState<{ again: number; hard: number; good: number; easy: number; total: number } | null>(null);

  // Rời lượt học bằng Esc (engine điều hướng về trang bộ thẻ) → bỏ lượt, làm mới số liệu
  useEffect(() => {
    if (!studying && round) {
      setRound(null);
      setDone(null);
      refresh(courseId);
    }
  }, [studying]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = deck ? `Flashcard · Buổi ${deck.session.no}` : 'Flashcard buổi học';
  useDocumentTitle(title);

  const now = Date.now();
  const cards = deck?.cards ?? [];
  const pool = useMemo(() => cards.map(toVocab), [cards]); // eslint-disable-line react-hooks/exhaustive-deps
  const kindCount = useMemo(() => {
    const m = new Map<CourseCardKind, number>();
    cards.forEach((c) => m.set(c.kind, (m.get(c.kind) ?? 0) + 1));
    return m;
  }, [cards]);
  const pass = (c: CourseCard, withLesson = true) => (!kinds.length || kinds.includes(c.kind)) && (!withLesson || lesson === 'all' || c.lessonId === lesson);
  const own = cards.filter((c) => pass(c));
  const earlier = (deck?.dueEarlier ?? []).filter((c) => pass(c, false));

  /** Hàng đợi theo cách luyện — tính lúc bấm bắt đầu (giữ nguyên trong suốt lượt) */
  const queueOf = (m: Mode) => {
    const byDue = (a: CourseCard, b: CourseCard) => Date.parse(a.dueAt ?? '') - Date.parse(b.dueAt ?? '');
    if (m === 'tat-ca') return { list: own, rest: 0 };
    const dueOwn = own.filter((c) => isDue(c, now)).sort(byDue);
    const dueEarlier = [...earlier].sort(byDue);
    if (m === 'den-han') return { list: [...dueEarlier, ...dueOwn], rest: 0 };
    const learning = own.filter((c) => c.status === 'LEARNING' && !isDue(c, now));
    const fresh = own.filter((c) => c.status === 'NEW');
    return { list: [...dueEarlier, ...dueOwn, ...learning, ...fresh.slice(0, NEW_PER_ROUND)], rest: Math.max(0, fresh.length - NEW_PER_ROUND) };
  };
  const counts = { buoi: queueOf('buoi'), 'den-han': queueOf('den-han'), 'tat-ca': queueOf('tat-ca') };

  // graded = lượt chấm SM-2; lượt "Làm lại" chỉ luyện thêm. played = từ đã học trong các lượt chấm của phiên này
  const [graded, setGraded] = useState(true);
  const [roundNo, setRoundNo] = useState(0);
  const rated = useRef(new Map<string, number>());
  const played = useRef(new Set<string>());
  const startList = (list: CourseCard[], rest = 0) => {
    if (!list.length) return;
    rated.current = new Map();
    setGraded(true);
    setRoundNo((n) => n + 1);
    setRound({ cards: (mixed ? shuffle(list) : list).map(toVocab), rest });
    setDone(null);
    setParams({ hoc: '1' });
  };
  const start = (m = mode) => {
    played.current = new Set();
    startList(counts[m].list, counts[m].rest);
  };
  const replay = (words: VocabWord[]) => {
    rated.current = new Map();
    setGraded(false);
    setRoundNo((n) => n + 1);
    setRound({ cards: words, rest: 0 });
    setDone(null);
  };
  const backToDeck = () => {
    setRound(null);
    setDone(null);
    setParams({});
    refresh(courseId);
  };

  // Lưu thẻ từ vựng vào "Từ cần nhớ" (phím B) — để ôn chung với sổ từ
  const { data: savedWords = [] } = useSavedWords();
  const refreshSaved = useInvalidateSavedWords();
  const findSaved = (c: VocabWord) => savedWords.find((s) => s.word.toLowerCase() === c.word.toLowerCase());
  const toggleSave = (c: VocabWord) => {
    const s = findSaved(c);
    (s ? removeWord(s.wordId) : saveWord({ word: c.word, sentence: c.example || undefined, meaning: c.meaningVi }))
      .then(() => {
        refreshSaved();
        toast.success(s ? 'Đã bỏ khỏi Từ cần nhớ' : 'Đã lưu vào Từ cần nhớ', c.word);
      })
      .catch((e) => toast.error('Chưa lưu được từ', errorMessage(e)));
  };

  const coursePath = deck ? `/courses/${deck.course.slug}` : '/courses';
  const crumbs = [{ label: 'Khoá học', to: '/courses' }, { label: deck?.course.title ?? '…', to: coursePath }, { label: deck ? `Buổi ${deck.session.no}` : 'Buổi' }, { label: 'Flashcard' }];

  if (isLoading || (!deck && !error))
    return (
      <div className="space-y-4">
        <Breadcrumb items={crumbs} />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  if (error || !deck)
    return (
      <div className="space-y-4">
        <Breadcrumb items={crumbs} />
        <EmptyState title="Không mở được bộ thẻ" description={errorMessage(error)} action={<Button onClick={() => navigate(-1)}>Quay lại</Button>} />
      </div>
    );

  // ---------- Đang học một lượt ----------
  if (studying && round) {
    if (done) {
      // Tiếp tục: từ của buổi chưa học ở các lượt vừa rồi → buổi kế tiếp → về khoá học
      const remaining = queueOf('buoi').list.filter((c) => !played.current.has(c.key));
      const nextNo = deck.session.no < deck.session.total ? deck.session.no + 1 : null;
      const cont = remaining.length
        ? { label: `Tiếp tục · ${remaining.length} từ`, hint: 'Học tiếp các từ còn lại của buổi này.', go: () => startList(remaining) }
        : nextNo
          ? { label: `Tiếp tục buổi ${nextNo}`, hint: `Đã học hết từ của Buổi ${deck.session.no}.`, go: () => navigate(`/app/courses/${courseId}/buoi/${nextNo}/flashcard`) }
          : { label: 'Về khoá học', hint: 'Bạn đã học hết từ vựng của khoá.', go: () => navigate(coursePath) };
      return (
        <div className="space-y-5">
          <Breadcrumb items={crumbs} />
          <FlashcardFinish words={round.cards} stats={done} rated={rated.current} graded={graded} onReplay={replay} continueLabel={cont.label} continueHint={cont.hint} onContinue={cont.go} backLabel="Về bộ thẻ của buổi" onBack={backToDeck} />
        </div>
      );
    }
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Breadcrumb items={crumbs} />
          <span className="flex items-center gap-3">
            <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {STUDY_STYLES.find((x) => x.v === style)!.label}
              {!graded && ' · Làm lại'}
            </span>
            <button type="button" onClick={backToDeck} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900">
              <ArrowLeft className="h-4 w-4" /> Về bộ thẻ
            </button>
          </span>
        </div>
        <StudyRound
          key={roundNo}
          style={style}
          words={round.cards}
          pool={pool}
          onExit={backToDeck}
          isSaved={(c) => !!findSaved(c)}
          onToggleSave={toggleSave}
          canSave={(c) => !c.kindLabel}
          onReview={(key, quality) => graded && review.mutate({ key, quality }, { onError: (e) => toast.error('Chưa lưu được kết quả ôn', errorMessage(e)) })}
          onDone={(stats, r) => {
            if (graded) round.cards.forEach((c) => played.current.add(c.id));
            rated.current = r;
            setDone({ ...stats, total: round.cards.length });
            if (graded) refresh(courseId);
          }}
        />
      </div>
    );
  }

  // ---------- Tổng quan bộ thẻ ----------
  const st = { total: cards.length, fresh: cards.filter((c) => c.status === 'NEW').length, learning: cards.filter((c) => c.status === 'LEARNING' || c.status === 'REVIEWING').length, mastered: cards.filter((c) => c.status === 'MASTERED').length, due: cards.filter((c) => isDue(c, now)).length + (deck.dueEarlier?.length ?? 0) };
  const nextDue = cards.filter((c) => c.dueAt && !isDue(c, now)).sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))[0];
  const MODES: { v: Mode; title: string; desc: string; n: number; extra?: string }[] = [
    {
      v: 'buoi',
      title: deck.source === 'REVIEW' ? 'Ôn tập theo lịch' : 'Học buổi này',
      desc: 'Thẻ đến hạn ôn → thẻ đang học → thẻ mới (tối đa 20 thẻ mới mỗi lượt).',
      n: counts.buoi.list.length,
      extra: counts.buoi.rest ? `còn ${counts.buoi.rest} thẻ mới cho lượt sau` : undefined,
    },
    { v: 'den-han', title: 'Ôn thẻ đến hạn', desc: 'Chỉ thẻ đã tới ngày ôn, gồm thẻ của các buổi trước.', n: counts['den-han'].list.length },
    { v: 'tat-ca', title: 'Luyện lại cả bộ', desc: 'Lật hết thẻ của buổi, không theo lịch — hợp để ôn trước kiểm tra.', n: counts['tat-ca'].list.length },
  ];
  const chosen = MODES.find((m) => m.v === mode)!;
  const lessonsWithCards = deck.lessons.filter((l) => l.cards > 0);

  return (
    <div className="space-y-6">
      <Breadcrumb items={crumbs} />

      {/* Đầu trang */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500">
            {deck.session.partTitle ? `${deck.session.partTitle} · ` : ''}
            {deck.session.sectionTitle}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
            Flashcard · Buổi {deck.session.no}
            {deck.source === 'REVIEW' && <span className="ml-2 align-middle rounded-full bg-violet-500/10 px-2.5 py-0.5 text-sm font-semibold text-violet-700">Ôn tập</span>}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {deck.source === 'REVIEW'
              ? deck.reviewFrom
                ? `Buổi ôn tập: gồm thẻ của Buổi ${deck.reviewFrom.from}–${deck.reviewFrom.to}.`
                : 'Buổi ôn tập.'
              : 'Gồm từ vựng của các bài trong buổi. Lật thẻ, chấm mức nhớ sau mỗi từ — hệ thống tự hẹn ngày ôn lại.'}
          </p>
        </div>
        <Button variant="outline" size="sm" to={`${coursePath}#buoi-${deck.session.no}`} leftIcon={<ArrowLeft className="h-4 w-4" />}>
          Về lộ trình
        </Button>
      </header>

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 font-semibold text-slate-900">Thẻ của buổi này chưa mở</p>
          <p className="mt-1 text-sm text-slate-500">
            {deck.lockedCards ? `${deck.lockedCards} thẻ sẽ mở khi bạn học tới các bài của buổi.` : 'Buổi này không có thẻ để luyện.'} Khoá học mở bài theo thứ tự, học xong bài trước để mở bài sau.
          </p>
          <Button className="mt-4" to={coursePath}>
            Về khoá học
          </Button>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-6">
            {/* Số liệu */}
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
              <Stat label="Tổng số thẻ" value={st.total} hint={deck.lockedCards ? `+${deck.lockedCards} thẻ bài chưa mở` : undefined} />
              <Stat label="Chưa học" value={st.fresh} tone="text-slate-700" />
              <Stat label="Đang học / đã nhớ" value={st.learning} tone="text-sky-700" />
              <Stat label="Đã thuộc" value={st.mastered} tone="text-emerald-700" hint="ôn cách ≥ 21 ngày" />
            </dl>

            {/* Cách luyện */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-lg font-bold text-slate-900">Chọn cách luyện</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Cách luyện">
                {MODES.map((m) => (
                  <button
                    key={m.v}
                    type="button"
                    role="radio"
                    aria-checked={mode === m.v}
                    onClick={() => setMode(m.v)}
                    className={cn('flex flex-col rounded-xl border p-3 text-left transition-colors', mode === m.v ? 'border-indigo-500/60 bg-indigo-500/[0.07]' : 'border-slate-200 hover:bg-slate-500/[0.05]')}
                  >
                    <span className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                      {m.title}
                      <span className="rounded-full bg-slate-500/10 px-2 text-xs font-bold tabular-nums text-slate-700">{m.n}</span>
                    </span>
                    <span className="mt-1 text-[12px] leading-snug text-slate-500">{m.desc}</span>
                    {m.extra && <span className="mt-1 text-[11px] text-amber-700">{m.extra}</span>}
                  </button>
                ))}
              </div>

              {/* Kiểu luyện */}
              <div className="mt-4 border-t border-slate-200 pt-4">
                <p className="mb-2 text-xs font-semibold text-slate-500">Kiểu luyện</p>
                <StudyStylePicker value={style} onChange={setStyle} poolSize={cards.length} />
              </div>

              {/* Lọc theo bài / loại thẻ */}
              <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-4">
                {lessonsWithCards.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs font-semibold text-slate-500">Bài:</span>
                    {[{ id: 'all', title: 'Cả buổi', cards: cards.length }, ...lessonsWithCards].map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLesson(l.id)}
                        title={l.title}
                        className={cn('max-w-[240px] truncate rounded-full border px-3 py-1 text-xs font-semibold', lesson === l.id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-400')}
                      >
                        {l.title} <span className="tabular-nums opacity-70">{l.cards}</span>
                      </button>
                    ))}
                  </div>
                )}
                {kindCount.size > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs font-semibold text-slate-500">Loại thẻ:</span>
                    {[...kindCount.entries()].map(([k, n]) => {
                      const on = kinds.includes(k);
                      return (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setKinds((x) => (on ? x.filter((y) => y !== k) : [...x, k]))}
                          className={cn('rounded-full border px-3 py-1 text-xs font-semibold', on ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700' : 'border-slate-200 text-slate-600 hover:border-slate-400')}
                        >
                          {KIND[k].label} <span className="tabular-nums opacity-70">{n}</span>
                        </button>
                      );
                    })}
                    {kinds.length > 0 && (
                      <button type="button" onClick={() => setKinds([])} className="text-xs font-semibold text-indigo-700 hover:underline">
                        Bỏ lọc
                      </button>
                    )}
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
                  <input type="checkbox" checked={mixed} onChange={(e) => setMixed(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
                  <Shuffle className="h-3.5 w-3.5" /> Trộn thứ tự thẻ
                </label>
              </div>

              <div className="mt-5 flex flex-col items-stretch gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] text-slate-500">
                  {chosen.n
                    ? `${chosen.title}: ${chosen.n} thẻ.`
                    : mode === 'den-han'
                      ? `Chưa có thẻ đến hạn.${nextDue ? ` Lượt ôn tiếp theo: ${dueDate(nextDue.dueAt!)}.` : ''}`
                      : 'Bạn đã học hết thẻ của lượt này — chọn “Luyện lại cả bộ” để ôn thêm.'}
                </p>
                <Button size="lg" disabled={!chosen.n} onClick={() => start()} leftIcon={<Play className="h-4 w-4 fill-current" />}>
                  Bắt đầu · {chosen.n} từ
                </Button>
              </div>
            </section>

            {/* Danh sách thẻ theo bài */}
            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <h2 className="font-semibold text-slate-900">Danh sách thẻ</h2>
                <span className="text-xs text-slate-500">{own.length} thẻ</span>
              </div>
              {(lesson === 'all' ? (deck.source === 'REVIEW' ? [...new Set(own.map((c) => c.lessonId))] : deck.lessons.map((l) => l.id)) : [lesson]).map((lid) => {
                const list = own.filter((c) => c.lessonId === lid);
                if (!list.length) return null;
                return (
                  <div key={lid} className="border-b border-slate-200 last:border-b-0">
                    <p className="bg-slate-500/[0.04] px-5 py-2 text-[12px] font-semibold text-slate-600">
                      {deck.source === 'REVIEW' ? `Buổi ${list[0].sessionNo} · ` : ''}
                      {list[0].lessonTitle}
                    </p>
                    <ul className="divide-y divide-slate-100">
                      {list.map((c) => (
                        <li key={c.key} className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-0.5 px-5 py-2.5 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                          <span className="min-w-0">
                            <span className="font-semibold text-slate-900">{c.front}</span>
                            {c.ipa && <span className="ml-1.5 font-mono text-[12px] text-slate-500">{c.ipa}</span>}
                            <span className="ml-1.5 text-[11px] text-slate-400">{c.kind === 'WORD' ? c.pos : KIND[c.kind].short}</span>
                          </span>
                          <span className="col-span-2 row-start-2 min-w-0 truncate text-slate-600 sm:col-span-1 sm:row-start-auto" title={c.back}>
                            {c.back}
                          </span>
                          <span className="col-start-2 row-start-1 flex flex-col items-end sm:col-start-auto sm:row-start-auto">
                            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS[c.status].cls)}>{STATUS[c.status].label}</span>
                            {c.dueAt && c.status !== 'NEW' && <span className={cn('mt-0.5 text-[11px] tabular-nums', isDue(c, now) ? 'font-semibold text-amber-700' : 'text-slate-400')}>{isDue(c, now) ? 'Đến hạn ôn' : `Ôn ${dueDate(c.dueAt)}`}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </section>
          </div>

          {/* Cột phải */}
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="flex items-center gap-2 font-semibold text-slate-900">
                <CalendarClock className="h-4 w-4 text-amber-600" /> Lịch ôn
              </p>
              <p className="mt-2 text-sm text-slate-600">
                {st.due ? (
                  <>
                    <b className="text-amber-700">{st.due} thẻ</b> đến hạn ôn{deck.dueEarlier.length ? ` (có ${deck.dueEarlier.length} thẻ của buổi trước)` : ''}.
                  </>
                ) : nextDue ? (
                  <>
                    Chưa có thẻ đến hạn. Lượt ôn tiếp theo: <b className="text-slate-900">{dueDate(nextDue.dueAt!)}</b>.
                  </>
                ) : (
                  'Học thẻ mới để bắt đầu lịch ôn.'
                )}
              </p>
              <ul className="mt-3 space-y-1.5 text-[13px] text-slate-600">
                <li>
                  <b className="text-rose-600">Quên</b> → ôn lại ngày mai
                </li>
                <li>
                  <b className="text-amber-600">Khó</b> / <b className="text-emerald-600">Nhớ</b> / <b className="text-indigo-600">Dễ</b> → khoảng ôn dài dần: 1 → 6 → 15… ngày
                </li>
                <li>Ôn cách ≥ 21 ngày mà vẫn nhớ = <b className="text-emerald-700">Đã thuộc</b></li>
              </ul>
            </section>
            {deck.source === 'SESSION' && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="font-semibold text-slate-900">Bài trong buổi</p>
                <ul className="mt-2 space-y-1.5 text-[13px]">
                  {deck.lessons.map((l) => (
                    <li key={l.id} className="flex items-start gap-2">
                      <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', l.completed ? 'bg-emerald-500' : 'bg-slate-300')} />
                      <span className="min-w-0 flex-1 text-slate-700">{l.title}</span>
                      <span className="shrink-0 tabular-nums text-slate-400">{l.cards ? `${l.cards} thẻ` : '—'}</span>
                    </li>
                  ))}
                </ul>
                {deck.lockedCards > 0 && (
                  <p className="mt-3 flex items-start gap-1.5 text-[12px] text-slate-500">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {deck.lockedCards} thẻ của bài chưa mở sẽ thêm vào khi bạn học tới bài đó.
                  </p>
                )}
              </section>
            )}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-[13px] text-slate-600">
              <p className="flex items-center gap-2 font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-violet-600" /> Mẹo
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Nhìn từ, tự nhớ nghĩa và đọc to trước khi lật thẻ (phím S / K nghe giọng US / UK).</li>
                <li>
                  Phím <b>B</b> lưu thẻ từ vựng vào <Link to="/app/vocabulary/saved" className="font-semibold text-indigo-700 hover:underline">Từ cần nhớ</Link>.
                </li>
                <li>Học xong bài nên luyện thẻ ngay trong ngày, rồi quay lại khi thẻ đến hạn.</li>
              </ul>
            </section>
            <Button variant="outline" fullWidth to={coursePath} leftIcon={<RotateCcw className="h-4 w-4" />}>
              Học tiếp khoá học
            </Button>
          </aside>
        </div>
      )}
    </div>
  );
};
