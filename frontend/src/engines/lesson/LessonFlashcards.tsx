/**
 * Bước "Flashcard" của bài học (Video bài giảng → Bài tập → Flashcard).
 * Thẻ = từ vựng của chính bài — cùng nguồn và cùng tiến độ SM-2 với flashcard theo buổi.
 * Lượt học: thẻ đến hạn → thẻ đang học → thẻ mới. "Luyện lại cả bộ" lật hết thẻ, không theo lịch.
 * 4 kiểu luyện: Lật thẻ · Trắc nghiệm · Gõ từ · Nghe – viết (cùng chấm SM-2).
 */
import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, ClipboardCheck, Lock, Play, RotateCcw } from 'lucide-react';
import { Button, Card, Skeleton } from '@/shared/components/ui';
import { FlashcardFinish, type FlashcardStats } from '@/engines/vocab-flashcard/FlashcardFinish';
import { StudyRound, StudyStylePicker, STUDY_STYLES, type StudyStyle } from '@/engines/vocab-flashcard/StudyRound';
import { CARD_STATUS, courseCardToVocab, isCardDue } from '@/engines/vocab-flashcard/courseCards';
import { errorMessage } from '@/shared/api/client';
import { useCourseCardReview, useInvalidateCourseCards, useLessonDeck, type CourseCard } from '@/shared/api/learner';
import type { VocabWord } from '@/shared/types';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';

export const LessonFlashcards: React.FC<{
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  onBackToExercise?: () => void;
  onNext?: () => void;
}> = ({ courseId, lessonId, lessonTitle, onBackToExercise, onNext }) => {
  const { data, isLoading, error } = useLessonDeck(courseId, lessonId);
  const review = useCourseCardReview(courseId);
  const refresh = useInvalidateCourseCards();
  const [round, setRound] = useState<VocabWord[] | null>(null);
  const [done, setDone] = useState<{ stats: FlashcardStats; rated: Map<string, number> } | null>(null);
  const [style, setStyle] = useState<StudyStyle>('flashcard');
  // graded = lượt chấm SM-2 (lượt đầu); lượt "Làm lại" chỉ luyện thêm
  const [graded, setGraded] = useState(true);
  const [roundNo, setRoundNo] = useState(0);

  const cards = useMemo(() => data?.cards ?? [], [data]);
  const pool = useMemo(() => cards.map(courseCardToVocab), [cards]);
  const now = Date.now();
  const queue = useMemo(() => {
    const byDue = (a: CourseCard, b: CourseCard) => Date.parse(a.dueAt ?? '') - Date.parse(b.dueAt ?? '');
    return [...cards.filter((c) => isCardDue(c, now)).sort(byDue), ...cards.filter((c) => c.status === 'LEARNING' && !isCardDue(c, now)), ...cards.filter((c) => c.status === 'NEW')];
  }, [cards]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (list: CourseCard[]) => {
    if (!list.length) return;
    setGraded(true);
    setDone(null);
    setRoundNo((n) => n + 1);
    setRound(list.map(courseCardToVocab));
  };
  const replay = (list: VocabWord[]) => {
    setGraded(false);
    setDone(null);
    setRoundNo((n) => n + 1);
    setRound(list);
  };
  const back = () => {
    setRound(null);
    setDone(null);
    refresh(courseId);
  };

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <Card className="text-sm text-slate-600">Chưa tải được flashcard của bài: {errorMessage(error)}</Card>;

  // ---------- Xong lượt: Làm lại · Tiếp tục ----------
  if (round && done)
    return <FlashcardFinish words={round} stats={done.stats} rated={done.rated} graded={graded} onReplay={replay} continueLabel={onNext ? 'Tiếp tục bài sau' : 'Tiếp tục'} onContinue={onNext ?? back} backLabel="Về bộ thẻ của bài" onBack={back} />;

  // ---------- Đang học ----------
  if (round)
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-700">
            {STUDY_STYLES.find((x) => x.v === style)!.label}: {lessonTitle}
            {!graded && <span className="ml-2 rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] font-semibold text-violet-700">Làm lại</span>}
          </p>
          <button type="button" onClick={back} className="text-sm font-semibold text-slate-500 hover:text-slate-900">
            Về bộ thẻ
          </button>
        </div>
        <StudyRound
          key={roundNo}
          style={style}
          words={round}
          pool={pool}
          onExit={back}
          // lượt làm lại: chỉ luyện, không chấm SM-2 (tránh đẩy lịch ôn xa ra khi vừa ôn xong)
          onReview={(key, quality) => graded && review.mutate({ key, quality }, { onError: (e) => toast.error('Chưa lưu được kết quả ôn', errorMessage(e)) })}
          onDone={(stats, rated) => {
            setDone({ stats, rated });
            if (graded) refresh(courseId);
          }}
        />
      </div>
    );

  // ---------- Tổng quan bộ thẻ của bài ----------
  if (!cards.length)
    return (
      <Card className="space-y-2 text-center">
        <p className="font-semibold text-slate-900">{data.lockedCards ? 'Flashcard của bài đang khoá' : 'Bài này chưa có flashcard'}</p>
        <p className="text-sm text-slate-500">{data.lockedCards ? 'Hoàn thành bài trước để mở bài này và bộ thẻ của nó.' : 'Flashcard gồm các từ vựng của bài — bài này không có phần từ vựng.'}</p>
      </Card>
    );

  const st = {
    fresh: cards.filter((c) => c.status === 'NEW').length,
    learning: cards.filter((c) => c.status === 'LEARNING' || c.status === 'REVIEWING').length,
    mastered: cards.filter((c) => c.status === 'MASTERED').length,
    due: cards.filter((c) => isCardDue(c, now)).length,
  };
  const nextDue = cards.filter((c) => c.dueAt && !isCardDue(c, now)).sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))[0];

  return (
    <div className="space-y-4 animate-fade-up">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-slate-900">{data.scope === 'SESSION' ? `Flashcard · Từ vựng buổi ${data.sessionNo}` : `Flashcard: ${lessonTitle}`}</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {data.scope === 'SESSION' ? `Bài này không có từ mới — ôn ${cards.length} từ vựng của các bài cùng buổi ${data.sessionNo}.` : `${cards.length} từ vựng của bài.`} Chọn kiểu luyện — kết quả mỗi từ được dùng để hẹn ngày ôn lại.
            </p>
          </div>
          <Button size="sm" variant="ghost" to={`/app/courses/${courseId}/buoi/${data.sessionNo}/flashcard`} rightIcon={<ArrowRight className="h-4 w-4" />}>
            Flashcard cả buổi {data.sessionNo}
          </Button>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
          {(
            [
              ['Chưa học', st.fresh, 'text-slate-900'],
              ['Đang học', st.learning, 'text-amber-600'],
              ['Đã thuộc', st.mastered, 'text-emerald-600'],
              ['Đến hạn ôn', st.due, 'text-rose-600'],
            ] as const
          ).map(([l, v, c]) => (
            <div key={l} className="bg-white px-4 py-3">
              <dt className="text-[12px] text-slate-500">{l}</dt>
              <dd className={cn('font-display text-2xl font-bold tabular-nums', c)}>{v}</dd>
            </div>
          ))}
        </dl>

        {data.enrolled && <StudyStylePicker value={style} onChange={setStyle} poolSize={cards.length} />}

        {!data.enrolled ? (
          <p className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800">
            <Lock className="h-4 w-4" /> Bạn cần học khoá này để luyện và lưu tiến độ flashcard.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {queue.length > 0 ? (
              <Button leftIcon={<Play className="h-4 w-4" />} onClick={() => start(queue)}>
                {st.fresh === cards.length ? 'Bắt đầu học' : 'Học tiếp'} · {queue.length} từ
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-700">
                <CalendarClock className="h-4 w-4" /> Đã ôn xong{nextDue?.dueAt ? ` · lần ôn tới ${new Date(nextDue.dueAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}` : ''}
              </span>
            )}
            <Button variant="outline" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => start(cards)}>
              Luyện lại cả bộ
            </Button>
            {onBackToExercise && (
              <Button variant="ghost" leftIcon={<ClipboardCheck className="h-4 w-4" />} onClick={onBackToExercise}>
                Về bài tập
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Xem trước thẻ */}
      <ul className="grid gap-2 sm:grid-cols-2">
        {cards.map((c) => (
          <li key={c.key} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-slate-900">
                {c.front}
                {c.ipa && <span className="ml-1.5 font-mono text-xs font-normal text-indigo-600">{c.ipa}</span>}
              </span>
              <span className="block text-sm text-slate-600">{c.back}</span>
            </span>
            <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', CARD_STATUS[c.status].cls)}>{CARD_STATUS[c.status].label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
