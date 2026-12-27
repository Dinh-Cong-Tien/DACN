import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, ChevronRight, ClipboardCheck, Layers, History, Lock, RotateCcw, Volume2, X, BookmarkPlus, HelpCircle, Video, NotebookText, ChevronDown, FileText } from 'lucide-react';
import type { Course, DictionaryEntry, Lesson } from '@/shared/types';
import { LessonKnowledge } from './LessonKnowledge';
import { LessonTranscript } from './LessonTranscript';
import { LessonExercises } from './LessonExercises';
import { LessonArticle } from './LessonArticle';
import { LessonFlashcards } from './LessonFlashcards';
import { useCourseMastery, useLessonDeck } from '@/shared/api/learner';
import { catalogApi } from '@/shared/api/catalog';
import { api, errorMessage, tokenStore } from '@/shared/api/client';
import { cn, formatClock } from '@/shared/utils';
import { embedSrc, useWatchPosition, videoSource } from './useWatchPosition';
import './lesson-engine.css';
import { Badge, Button, Card, ProgressBar } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';
import { BlueCirclePlayIcon } from '@/shared/components/media/EdmicroIcons';

interface LessonEngineProps {
  course: Course;
  lesson: Lesson;
  onSelectLesson: (lessonId: string) => void;
  /** Hoàn thành bài (kèm điểm bài tập nếu có); trả về Promise → chỉ báo hoàn thành khi server ghi nhận */
  onComplete?: (lessonId: string, scorePct?: number) => Promise<unknown> | void;
}

const LESSON_ICON = { VIDEO: Video, READING: Video, QUIZ: HelpCircle } as const;

type WordEntry = DictionaryEntry & { id?: string };

/** Tra từ trong kho words; không có thì trả mục rỗng để popover báo chưa có nghĩa */
const lookupWord = async (word: string): Promise<WordEntry> => {
  const key = word.toLowerCase();
  const hits = (await catalogApi.dictionary(key, 5).catch(() => [])) as WordEntry[];
  return hits.find((h) => h.word.toLowerCase() === key) ?? hits[0] ?? { word: key, ipa: '', pos: '', meaningVi: 'Chưa có trong từ điển của OrbiLingo.', meaningEn: '', example: '' };
};

/** Popover từ điển 1 chạm */
const DictionaryPopover: React.FC<{ entry: WordEntry; x: number; y: number; onClose: () => void }> = ({ entry, x, y, onClose }) => {
  const speak = () => {
    try {
      const u = new SpeechSynthesisUtterance(entry.word);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="fixed z-[90] w-72 bg-white rounded-2xl border-2 border-slate-900 shadow-hard p-4 animate-scale-in" style={{ left: Math.min(x, window.innerWidth - 300), top: y + 12 }}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-black text-slate-900 text-lg leading-tight">{entry.word}</p>
          {(entry.ipa || entry.pos) && (
            <p className="text-xs text-indigo-600 font-mono mt-0.5">
              {entry.ipa}
              {entry.ipa && entry.pos ? ' · ' : ''}
              <span className="italic text-slate-500">{entry.pos}</span>
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={speak} className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50" title="Phát âm">
            <Volume2 className="w-4 h-4" />
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <p className="text-sm font-semibold text-slate-800 mt-2">{entry.meaningVi}</p>
      <p className="text-xs text-slate-500 mt-0.5">{entry.meaningEn}</p>
      {entry.example && <p className="text-xs text-slate-600 italic mt-2 pl-2 border-l-2 border-indigo-200">"{entry.example}"</p>}
      {entry.meaningVi && <a href={`/dictionary/${encodeURIComponent((entry.word).toLowerCase())}`} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline">Xem đầy đủ trong Từ điển →</a>}
      <Button
        size="xs"
        variant="soft"
        fullWidth
        className="mt-3"
        leftIcon={<BookmarkPlus className="w-3.5 h-3.5" />}
        disabled={!entry.id}
        onClick={() => {
          if (!tokenStore.get()) {
            toast.info('Đăng nhập để lưu từ', 'Từ đã lưu sẽ xuất hiện trong lịch ôn tập của bạn.');
            return;
          }
          api
            .post('/learner/vocab/learn', { wordIds: [entry.id] })
            .then(() => toast.success('Đã thêm vào sổ từ', `"${entry.word}" sẽ xuất hiện trong lịch ôn SRS.`))
            .catch((e) => toast.error('Chưa lưu được từ', errorMessage(e)))
            .finally(onClose);
        }}
      >
        Lưu vào sổ từ vựng
      </Button>
    </div>
  );
};

/** Lấy mục "## Tóm tắt" của bài (vài gạch đầu dòng) */
const summaryOf = (md?: string) => {
  const m = md?.match(/^## Tóm tắt[ \t]*\r?\n([\s\S]*?)(?=^#{1,2} |(?![\s\S]))/m);
  return m?.[1].trim() || null;
};

/** Engine bài học: video + script chạy theo video (ẩn/hiện được) + kiến thức trong bài (ngữ pháp, từ vựng, mệnh đề, cây giới từ) + từ điển popover + mục lục khoá học */
export const LessonEngine: React.FC<LessonEngineProps> = ({ course, lesson, onSelectLesson, onComplete }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [popover, setPopover] = useState<{ entry: WordEntry; x: number; y: number } | null>(null);
  const [done, setDone] = useState(lesson.isCompleted);
  const exercises = lesson.exercises ?? [];
  const passPct = lesson.passScorePct ?? 70;
  // bước học: Video bài giảng → Bài tập → Flashcard (?buoc=bai-tap | flashcard mở thẳng bước đó)
  const [step, setStep] = useState<'video' | 'exercise' | 'flashcard'>(() => {
    const b = new URLSearchParams(window.location.search).get('buoc');
    return b === 'bai-tap' ? 'exercise' : b === 'flashcard' ? 'flashcard' : 'video';
  });
  // flashcard của bài = từ vựng của bài (tiến độ SM-2 chung với flashcard theo buổi); bài không có từ vựng → không có bước này
  const { data: deck } = useLessonDeck(course.id, lesson.id, !lesson.isLocked && lesson.type !== 'QUIZ');
  const cardCount = deck?.cards.length ?? 0;
  // mức thành thạo: hoàn thành → "nắm chắc" (bài tập ≥ 80% + nhớ ≥ 80% từ vựng của bài)
  const { data: mastery } = useCourseMastery(course.id);
  const mine = mastery?.lessons[lesson.id];

  useEffect(() => {
    setDone(lesson.isCompleted);
    setPopover(null);
  }, [lesson.id, lesson.isCompleted]);

  const onWordClick = (e: React.MouseEvent, word: string) => {
    e.stopPropagation();
    const clean = word.replace(/[^a-zA-Z'-]/g, '');
    if (!clean) return;
    const { clientX: x, clientY: y } = e;
    void lookupWord(clean).then((entry) => setPopover({ entry, x, y }));
  };

  const complete = (scorePct?: number) => {
    if (done) return;
    void Promise.resolve(onComplete?.(lesson.id, scorePct))
      .then(() => {
        setDone(true);
        const left = allLessons.filter((l) => l.id !== lesson.id && !l.isCompleted).length;
        toast.success('Hoàn thành bài học!', left === 0 ? 'Bạn đã học hết khoá học này.' : next && course.isSequential !== false ? 'Bài tiếp theo đã được mở khoá.' : `Còn ${left} bài chưa hoàn thành trong khoá.`);
      })
      .catch(() => undefined);
  };
  // hết video: bài có bài tập → chuyển sang bài tập; không có → hoàn thành luôn
  const onVideoEnded = () => {
    if (!exercises.length) return complete();
    if (!done) {
      setStep('exercise');
      toast.info('Đến phần bài tập', `Làm ${exercises.length} câu để hoàn thành bài học.`);
    }
  };
  const markDone = () => (exercises.length ? setStep('exercise') : complete());
  const source = useMemo(() => (lesson.type !== 'QUIZ' && lesson.videoUrl ? videoSource(lesson.videoUrl) : null), [lesson.type, lesson.videoUrl]);
  // vị trí đã xem lần trước — chốt 1 lần khi có link video để iframe không bị nạp lại
  const resumeAt = useMemo(() => (source ? Math.floor(lesson.lastPositionSec ?? 0) : 0), [source]); // eslint-disable-line react-hooks/exhaustive-deps
  const allLessons = course.sections.flatMap((s) => s.lessons);
  const idx = allLessons.findIndex((l) => l.id === lesson.id);
  const next = allLessons[idx + 1];
  const watch = useWatchPosition({ lessonId: lesson.id, source, resumeAt, iframeRef, videoRef, onEnded: onVideoEnded });
  const goNext = next ? () => onSelectLesson(next.id) : undefined;
  // bài cần học tiếp (chưa hoàn thành, không khoá) — dùng khi đang mở bài bị khoá
  const firstOpen = allLessons.find((l) => !l.isCompleted && !l.isLocked);
  const isQuiz = lesson.type === 'QUIZ' && exercises.length > 0;
  const showExercise = isQuiz || (step === 'exercise' && exercises.length > 0);
  const showFlash = !isQuiz && !lesson.isLocked && step === 'flashcard' && cardCount > 0;
  const hideVideo = showExercise || showFlash;
  // bài lý thuyết (READING) chưa có video → học bằng nội dung bài, không hiện khung video trống
  const noVideo = !source && lesson.type === 'READING';

  // sang phần bài tập → tạm dừng video (player chỉ bị ẩn, không bị gỡ)
  useEffect(() => {
    if (!hideVideo || !source) return;
    videoRef.current?.pause();
    const w = iframeRef.current?.contentWindow;
    if (source.kind === 'vimeo') w?.postMessage(JSON.stringify({ method: 'pause' }), '*');
    if (source.kind === 'youtube') w?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*');
  }, [hideVideo, source]);
  // học viên học trên video: dưới video chỉ giữ phần "Tóm tắt" (vài ý chính), không hiện cả bài chữ
  const keyPoints = useMemo(() => summaryOf(lesson.content), [lesson.content]);
  // mục lục: mở sẵn chương chứa bài đang học, cuộn bài đó vào giữa khung (không cuộn cả trang)
  const outlineRef = useRef<HTMLDivElement>(null);
  const currentSection = course.sections.find((sec) => sec.lessons.some((l) => l.id === lesson.id))?.id;
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set(currentSection ? [currentSection] : []));
  useEffect(() => {
    if (currentSection) setOpenSections((prev) => (prev.has(currentSection) ? prev : new Set(prev).add(currentSection)));
  }, [currentSection]);
  useEffect(() => {
    // chờ chương vừa mở được vẽ xong rồi mới cuộn
    const t = window.setTimeout(() => {
      const box = outlineRef.current;
      const el = box?.querySelector<HTMLElement>('[data-active]');
      if (box && el) box.scrollTop = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
    }, 0);
    return () => window.clearTimeout(t);
  }, [lesson.id]);
  const toggleSection = (id: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const completedCount = allLessons.filter((l) => l.isCompleted || l.id === (done ? lesson.id : '')).length;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6">
      <div className="space-y-5 min-w-0">
        {/* Bước học: Video bài giảng → Bài tập → Flashcard */}
        {!lesson.isLocked && lesson.type !== 'QUIZ' && (exercises.length > 0 || cardCount > 0) && (
          <div data-tour="lesson-steps" className="lesson-steps" role="tablist" aria-label="Các bước của bài học">
            <button type="button" role="tab" aria-selected={step === 'video'} className={cn('lesson-step', step === 'video' && 'is-current')} onClick={() => setStep('video')}>
              <span className="lesson-step__no">1</span>
              {noVideo ? <FileText className="h-4 w-4" /> : <Video className="h-4 w-4" />} {noVideo ? 'Bài giảng' : 'Video bài giảng'}
            </button>
            {exercises.length > 0 && (
              <>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                <button type="button" role="tab" aria-selected={step === 'exercise'} className={cn('lesson-step', step === 'exercise' && 'is-current', done && 'is-done')} onClick={() => setStep('exercise')}>
                  <span className="lesson-step__no">{done ? <CheckCircle2 className="h-3.5 w-3.5" /> : 2}</span>
                  <ClipboardCheck className="h-4 w-4" /> Bài tập · {exercises.length} câu
                </button>
              </>
            )}
            {cardCount > 0 && (
              <>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                <button type="button" role="tab" aria-selected={step === 'flashcard'} className={cn('lesson-step', step === 'flashcard' && 'is-current')} onClick={() => setStep('flashcard')}>
                  <span className="lesson-step__no">{exercises.length > 0 ? 3 : 2}</span>
                  <Layers className="h-4 w-4" /> Flashcard · {cardCount} từ
                </button>
              </>
            )}
          </div>
        )}

        {/* Mức thành thạo của bài */}
        {mine && !lesson.isLocked && lesson.type !== 'QUIZ' && (mine.hasExercises || mine.words > 0) && (
          <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border px-4 py-2.5 text-[12px]', mine.mastered ? 'border-amber-400/50 bg-amber-400/[0.08]' : 'border-slate-200 bg-white')}>
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              <Award className={cn('h-4 w-4', mine.mastered ? 'text-amber-500' : 'text-slate-400')} />
              {mine.mastered ? 'Bạn đã nắm chắc bài này' : 'Để nắm chắc bài:'}
            </span>
            {!mine.mastered && (
              <>
                <span className={cn('inline-flex items-center gap-1', (mine.completed || done) ? 'text-emerald-700' : 'text-slate-500')}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Hoàn thành bài
                </span>
                {mine.hasExercises && (
                  <button type="button" onClick={() => setStep('exercise')} className={cn('inline-flex items-center gap-1 hover:underline', (mine.score ?? 0) >= (mastery?.masteryPct ?? 80) ? 'text-emerald-700' : 'text-slate-500')}>
                    <ClipboardCheck className="h-3.5 w-3.5" /> Bài tập ≥ {mastery?.masteryPct ?? 80}%{mine.score !== null ? ` (hiện ${mine.score}%)` : ''}
                  </button>
                )}
                {mine.words > 0 && (
                  <button type="button" onClick={() => cardCount && setStep('flashcard')} className={cn('inline-flex items-center gap-1 hover:underline', mine.learned / mine.words >= (mastery?.masteryPct ?? 80) / 100 ? 'text-emerald-700' : 'text-slate-500')}>
                    <Layers className="h-3.5 w-3.5" /> Nhớ {mine.learned}/{mine.words} từ (cần {Math.ceil((mine.words * (mastery?.masteryPct ?? 80)) / 100)})
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {showExercise && (
          <LessonExercises
            key={lesson.id}
            title={isQuiz ? lesson.title : `Bài tập: ${lesson.title}`}
            kind={isQuiz ? 'quiz' : 'exercise'}
            exercises={exercises}
            passPct={passPct}
            done={done}
            onPassed={(pct) => complete(pct)}
            onNext={goNext}
            onBackToVideo={isQuiz ? undefined : () => setStep('video')}
            onFlashcard={!isQuiz && cardCount > 0 ? () => setStep('flashcard') : undefined}
            flashcardCount={cardCount}
          />
        )}

        {showFlash && <LessonFlashcards key={lesson.id} courseId={course.id} lessonId={lesson.id} lessonTitle={lesson.title} onBackToExercise={exercises.length ? () => setStep('exercise') : undefined} onNext={goNext} />}

        {/* Bài đang khoá (học tuần tự): báo rõ và dẫn tới bài cần học trước */}
        {lesson.isLocked && (
          <Card className="animate-fade-up">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <Lock className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900">Bài học này đang khoá</p>
                <p className="mt-0.5 text-sm text-slate-600">Khoá học đi theo lộ trình: hoàn thành bài trước (đạt bài tập) để mở bài này.</p>
              </div>
              {firstOpen && (
                <Button size="sm" rightIcon={<ChevronRight className="h-4 w-4" />} onClick={() => onSelectLesson(firstOpen.id)}>
                  Học bài {allLessons.indexOf(firstOpen) + 1}: {firstOpen.title}
                </Button>
              )}
            </div>
          </Card>
        )}

        {/* Player */}
        <Card padding="none" data-tour="lesson-player" className={cn('overflow-hidden animate-scale-in', (hideVideo || lesson.isLocked) && 'hidden')}>
          {source && source.kind !== 'file' ? (
            <div className="relative bg-black aspect-video">
              <iframe ref={iframeRef} src={embedSrc(source, resumeAt)} title={lesson.title} className="w-full h-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
            </div>
          ) : source ? (
            <div className="relative bg-black aspect-video">
              <video ref={videoRef} src={source.url} controls className="w-full h-full" controlsList="nodownload" {...watch.videoProps} />
            </div>
          ) : noVideo ? null : lesson.type !== 'QUIZ' ? (
            <div className="relative flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-6 py-10 text-center sm:aspect-video sm:py-0">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20">
                <Video className="h-7 w-7" />
              </span>
              <p className="text-base font-bold text-white sm:text-lg">Video bài giảng đang được cập nhật</p>
              <p className="max-w-md text-sm text-slate-300">Giáo viên của khoá sẽ sớm đăng video cho bài này. Trong lúc chờ, bạn xem ý chính bên dưới và làm bài tập để qua bài.</p>
            </div>
          ) : (
            <div className="p-8 text-center space-y-3">
              <HelpCircle className="w-10 h-10 text-indigo-500 mx-auto animate-float" />
              <p className="font-bold text-slate-900">Bài kiểm tra củng cố</p>
              <p className="text-sm text-slate-500">Hoàn thành bài quiz ngắn để khoá kiến thức vừa học.</p>
              <Button to="/app/practice/session/PART_5" rightIcon={<ChevronRight className="w-4 h-4" />}>
                Bắt đầu làm bài
              </Button>
            </div>
          )}
          {source && resumeAt > 0 && !watch.restarted && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-amber-50 border-t border-amber-100 text-sm">
              <span className="inline-flex items-center gap-2 text-amber-900">
                <History className="w-4 h-4" /> Bạn đã học tới <b>{formatClock(resumeAt)}</b> — video đang phát tiếp từ đây
              </span>
              <button type="button" onClick={() => watch.seek(0)} className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 hover:underline">
                <RotateCcw className="w-3.5 h-3.5" /> Xem lại từ đầu
              </button>
            </div>
          )}
          <div className={cn('p-5 flex flex-col md:flex-row md:items-center justify-between gap-3', !noVideo && 'border-t border-slate-100')}>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge tone="indigo" size="xs">
                  {lesson.type === 'QUIZ' ? 'Kiểm tra' : noVideo ? 'Bài giảng' : 'Video'}
                </Badge>
                <span className="text-[11px] text-slate-400">{lesson.durationMin} phút</span>
                {done && (
                  <Badge tone="emerald" size="xs" icon={<CheckCircle2 className="w-3 h-3" />}>
                    Đã hoàn thành
                  </Badge>
                )}
              </div>
              <h2 className="font-black text-slate-900 text-lg">{lesson.title}</h2>
              <p className="text-xs text-slate-500">{course.title}</p>
            </div>
            <div className="flex items-center gap-2">
              {!done && (
                <Button variant="success" size="sm" leftIcon={exercises.length ? <ClipboardCheck className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />} onClick={markDone}>
                  {exercises.length ? `Làm bài tập (${exercises.length} câu)` : 'Đánh dấu hoàn thành'}
                </Button>
              )}
              {next && (
                <Button size="sm" variant={done ? 'primary' : 'outline'} rightIcon={<ChevronRight className="w-4 h-4" />} onClick={() => onSelectLesson(next.id)}>
                  Bài tiếp
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Ý chính của bài (phần Tóm tắt) — ngắn gọn dưới video */}
        {!hideVideo && !lesson.isLocked && lesson.type !== 'QUIZ' && keyPoints ? (
          <Card className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-indigo-600">
              <NotebookText className="h-4 w-4" /> Ý chính của bài
            </div>
            <LessonArticle markdown={keyPoints} />
          </Card>
        ) : null}

        {/* Script chạy theo thời gian video — chỉ khi bài có lời thoại thật (phụ đề admin tải lên) */}
        {!hideVideo && source && lesson.transcript?.length ? <LessonTranscript lines={lesson.transcript} now={watch.now} onSeek={(sec) => watch.seek(sec, true)} onWord={onWordClick} /> : null}

        {/* Kiến thức trong bài */}
        {!hideVideo && (lesson.knowledge || lesson.articleGraph) && <LessonKnowledge knowledge={lesson.knowledge} articleGraph={lesson.articleGraph} onWord={onWordClick} />}
      </div>

      {/* Mục lục khoá: dính theo màn hình, cuộn riêng; chỉ mở chương đang học (bấm tên chương để mở/gập) */}
      <aside data-tour="lesson-outline" className="xl:sticky xl:top-24 xl:self-start">
        <Card padding="none" className="overflow-hidden animate-slide-in-right">
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Nội dung khoá học</p>
              <span className="text-[11px] font-bold tabular-nums text-slate-500">
                {completedCount}/{allLessons.length} bài
              </span>
            </div>
            <ProgressBar value={(completedCount / allLessons.length) * 100} size="sm" tone="emerald" />
          </div>
          <div ref={outlineRef} className="relative max-h-[70vh] overflow-y-auto overscroll-contain xl:max-h-[calc(100vh-13rem)]">
            {course.sections.map((sec) => {
              const open = openSections.has(sec.id);
              const secDone = sec.lessons.filter((l) => l.isCompleted || (done && l.id === lesson.id)).length;
              return (
                <div key={sec.id} className="border-b border-slate-100 last:border-0">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => toggleSection(sec.id)}
                    className="sticky top-0 z-[1] flex w-full items-center gap-2 bg-slate-50 px-4 py-2.5 text-left hover:bg-slate-100"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs font-extrabold uppercase tracking-wide text-slate-700">{sec.title}</span>
                    <span className={cn('shrink-0 text-[11px] font-bold tabular-nums', secDone === sec.lessons.length ? 'text-emerald-600' : 'text-slate-400')}>
                      {secDone}/{sec.lessons.length}
                    </span>
                    <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
                  </button>
                  {open && (
                    <ul>
                      {sec.lessons.map((l) => {
                        const Icon = LESSON_ICON[l.type] ?? Video;
                        const isActive = l.id === lesson.id;
                        const isDone = l.isCompleted || (done && l.id === lesson.id);
                        return (
                          <li key={l.id}>
                            <button
                              type="button"
                              data-active={isActive || undefined}
                              disabled={l.isLocked}
                              onClick={() => onSelectLesson(l.id)}
                              className={cn('flex w-full items-center gap-3 border-l-2 px-4 py-2.5 text-left transition-colors', isActive ? 'border-indigo-600 bg-indigo-50/70' : 'border-transparent hover:bg-slate-50', l.isLocked && 'cursor-not-allowed opacity-50')}
                            >
                              <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', isDone ? 'bg-emerald-100 text-emerald-600' : isActive ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500')}>
                                {l.isLocked ? <Lock className="h-3.5 w-3.5" /> : mastery?.lessons[l.id]?.mastered ? <Award className="h-4 w-4 text-amber-500" /> : isDone ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className={cn('block truncate text-sm', isActive ? 'font-bold text-indigo-900' : 'font-medium text-slate-700')}>{l.title}</span>
                                <span className="flex items-center gap-1 text-[11px] font-semibold text-sky-700 mt-0.5">
                                  <BlueCirclePlayIcon size={12} />
                                  <span>{l.type === 'QUIZ' ? 'Quiz' : l.type === 'READING' && !l.videoUrl ? 'Document' : l.exerciseCount && !l.videoUrl ? 'Practice' : 'Video'}</span>
                                  <span className="font-normal text-slate-400">· {l.type === 'QUIZ' && l.exerciseCount ? `${l.exerciseCount} câu` : `${l.durationMin} phút`}</span>
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      </aside>

      {popover && (
        <>
          <div className="fixed inset-0 z-[80]" onClick={() => setPopover(null)} />
          <DictionaryPopover {...popover} onClose={() => setPopover(null)} />
        </>
      )}
    </div>
  );
};
