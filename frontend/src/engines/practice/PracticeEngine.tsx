import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IQuestion } from '@toeic-vstep/shared';
import { ArrowRight, RotateCcw, AlertCircle, Trophy, Target, Zap, BookmarkPlus, Home, Flame, Timer } from 'lucide-react';
import { QuestionRenderer, PassageBlock } from '../exam/QuestionRenderer';
import { cn, getCorrectKey, isAnswerCorrect } from '@/shared/utils';
import { Button, Badge, Card, RingProgress, ProgressBar } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';

interface PracticeEngineProps {
  title?: string;
  questions: IQuestion[];
  onMistakeRecorded?: (questionId: string, wrongKey: string) => void;
  onFinishPractice?: (summary: { correct: number; total: number; mistakes: string[] }) => void;
  exitTo?: string;
  /** Chế độ dictation: hiển thị ô nhập thay vì chọn đáp án */
  mode?: 'QUIZ';
  /** Nút ở màn hình tổng kết (thay nhóm nút mặc định) — vd bài tập sau bài học: Học bài tiếp / Xem lại video */
  finishActions?: (s: { correct: number; total: number; pct: number; restart: () => void }) => React.ReactNode;
  /** Dòng nhận xét dưới điểm (thay câu mặc định) */
  finishNote?: (s: { correct: number; total: number; pct: number }) => React.ReactNode;
  /** Cho báo lỗi câu hỏi (chỉ câu trong ngân hàng đề) */
  allowFlagReport?: boolean;
  /** Nút "Làm lại câu này" sau khi xem đáp án (tắt với bài có chấm đạt / không đạt) */
  allowRetry?: boolean;
  /** Thời gian từ lúc hiện câu tới lần chọn đáp án đầu tiên (ms) — để lưu attempt_answers.time_spent_ms */
  onAnswerTimed?: (questionId: string, ms: number) => void;
  /** Hiện đồng hồ từng câu so với nhịp chuẩn (giây / câu), vd luyện Reading */
  paceSec?: number;
  /**
   * Đọc lướt – tìm nhanh: đoạn văn ẩn tới khi bấm "Mở đoạn văn" (đọc câu hỏi trước); mở rồi giữ nguyên cho các câu cùng đoạn.
   * findMs = thời gian từ lúc mở đoạn văn tới khi chọn đáp án (câu đầu của đoạn), hoặc từ lúc hiện câu (câu sau).
   */
  skim?: boolean;
  onSkimTimed?: (questionId: string, t: { readMs: number; findMs: number }) => void;
  /** Cho bôi đen từ trong đoạn văn để tra nghĩa + lưu sổ từ (luyện Reading) */
  wordLookup?: boolean;
  /** Màn hình rộng: đoạn văn cố định cột trái, câu hỏi cột phải (không phải cuộn qua lại) — luyện Part 6 / 7 */
  splitPassage?: boolean;
  /** Phím tắt: A–D hoặc 1–4 chọn đáp án · Enter / → câu tiếp (mặc định bật) */
  keyboard?: boolean;
  /** Nhãn riêng cho từng câu cạnh số câu (vd "Ôn lại câu từng sai") */
  questionTag?: (q: IQuestion) => React.ReactNode;
}

/** Engine luyện tập: phản hồi tức thì, giải thích, ghi nhận lỗi sai, màn hình tổng kết */
export const PracticeEngine: React.FC<PracticeEngineProps> = ({
  title = 'Luyện tập',
  questions,
  onMistakeRecorded,
  onFinishPractice,
  exitTo = '/app/practice',
  finishActions,
  finishNote,
  allowFlagReport = true,
  allowRetry = true,
  onAnswerTimed,
  paceSec,
  skim = false,
  onSkimTimed,
  wordLookup = false,
  splitPassage = false,
  keyboard = true,
  questionTag,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | undefined>();
  const [isAnswered, setIsAnswered] = useState(false);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [correctIds, setCorrectIds] = useState<string[]>([]);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [finished, setFinished] = useState(false);

  const currentQ = questions[currentIndex];
  const total = questions.length;
  // Đo thời gian mỗi câu: tính từ lúc câu hiện ra tới lần chọn đầu tiên; tab ẩn không tính
  const shownAt = useRef(Date.now());
  const hiddenMs = useRef(0);
  const [qSec, setQSec] = useState(0);
  const [lockedSec, setLockedSec] = useState<number | null>(null);
  useEffect(() => {
    shownAt.current = Date.now();
    hiddenMs.current = 0;
    setQSec(0);
    setLockedSec(null);
  }, [currentIndex]);
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt) {
        hiddenMs.current += Date.now() - hiddenAt;
        hiddenAt = 0;
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => {
    if (!paceSec || isAnswered || finished) return;
    const t = setInterval(() => setQSec(Math.floor((Date.now() - shownAt.current - hiddenMs.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [paceSec, isAnswered, finished, currentIndex]);
  // Đọc lướt: đoạn văn đã mở (theo passage id) + thời điểm mở
  const [revealed, setRevealed] = useState<Record<string, number>>({});
  // Đọc lướt / tra từ: đoạn văn luôn hiện riêng phía trên câu hỏi (kể cả đoạn chỉ có 1 câu)
  const skimPassage = skim || wordLookup ? (currentQ?.passage ?? null) : null;
  const skimHidden = skim && !!skimPassage?.id && !revealed[skimPassage.id];
  const reveal = () => skimPassage?.id && setRevealed((r) => ({ ...r, [skimPassage.id!]: Date.now() }));
  // công cụ dịch / phân tích đoạn văn: chỉ khi đã trả lời hết các câu của đoạn (không lộ gợi ý cho câu chưa làm)
  const passageDone = (id?: string | null) => !!id && questions.filter((q) => q.passage?.id === id).every((q) => correctIds.includes(q.id) || mistakes.includes(q.id));
  const groupedPassage = useMemo(() => (currentQ?.passage && questions.filter((q) => q.passage?.id === currentQ.passage?.id).length > 1 ? currentQ.passage : null), [currentQ, questions]);

  // Phím tắt: gọi qua ref để luôn dùng state mới nhất (handler khai báo sau early return)
  const keyHandler = useRef<((e: KeyboardEvent) => void) | null>(null);
  useEffect(() => {
    if (!keyboard) return;
    const onKey = (e: KeyboardEvent) => keyHandler.current?.(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keyboard]);

  if (!total) {
    return (
      <Card className="max-w-md mx-auto text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-slate-300 mx-auto" />
        <p className="font-bold text-slate-800">Không có câu hỏi</p>
        <Button to={exitTo} variant="outline">
          Quay lại
        </Button>
      </Card>
    );
  }

  const handleSelect = (key: string) => {
    if (isAnswered || !currentQ) return;
    setSelectedKey(key);
    setIsAnswered(true);
    // chỉ tính lần trả lời đầu tiên của mỗi câu (làm lại câu không cộng điểm thêm)
    if (correctIds.includes(currentQ.id) || mistakes.includes(currentQ.id)) return;
    const ms = Math.max(0, Date.now() - shownAt.current - hiddenMs.current);
    setLockedSec(Math.round(ms / 1000));
    onAnswerTimed?.(currentQ.id, ms);
    if (skim && currentQ.passage?.id) {
      const at = revealed[currentQ.passage.id] ?? Date.now();
      const from = Math.max(at, shownAt.current);
      onSkimTimed?.(currentQ.id, {
        readMs: Math.max(0, at - shownAt.current),
        findMs: Math.max(0, Date.now() - from),
      });
    }
    const ok = isAnswerCorrect(currentQ, key);
    if (ok) {
      setCorrectIds((c) => [...c, currentQ.id]);
      setCombo((c) => {
        const n = c + 1;
        setBestCombo((b) => Math.max(b, n));
        if (n === 3) toast.success('Combo x3!', 'Phong độ tuyệt vời, tiếp tục nào!');
        if (n === 5) toast.success('Combo x5', 'Bạn đang cực kỳ tập trung!');
        return n;
      });
    } else {
      setCombo(0);
      setMistakes((m) => [...m, currentQ.id]);
      onMistakeRecorded?.(currentQ.id, key);
    }
  };

  const handleNext = () => {
    setSelectedKey(undefined);
    setIsAnswered(false);
    if (currentIndex + 1 < total) setCurrentIndex((i) => i + 1);
    else {
      setFinished(true);
      onFinishPractice?.({ correct: correctIds.length, total, mistakes });
    }
  };

  keyHandler.current = (e) => {
    const el = e.target as HTMLElement | null;
    if (finished || !currentQ || e.ctrlKey || e.metaKey || e.altKey) return;
    if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
    if (isAnswered && (e.key === 'Enter' || e.key === 'ArrowRight')) {
      e.preventDefault();
      handleNext();
      return;
    }
    const k = e.key.toUpperCase();
    const pos = '1234'.indexOf(k);
    const opt = currentQ.options.find((o) => o.key.toUpperCase() === k) ?? (pos >= 0 ? currentQ.options[pos] : undefined);
    if (opt && !isAnswered) {
      e.preventDefault();
      if (skimHidden) toast.info('Mở đoạn văn trước', 'Bấm "Mở đoạn văn" để dò thông tin rồi chọn đáp án.');
      else handleSelect(opt.key);
    }
  };

  const restart = () => {
    setRevealed({});
    setCurrentIndex(0);
    setSelectedKey(undefined);
    setIsAnswered(false);
    setMistakes([]);
    setCorrectIds([]);
    setCombo(0);
    setFinished(false);
  };

  if (finished) {
    const pct = Math.round((correctIds.length / total) * 100);
    const tone = pct >= 80 ? 'emerald' : pct >= 50 ? 'amber' : 'rose';
    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-scale-in">
        <Card className="text-center space-y-5" padding="lg">
          <div className="relative inline-flex">
            <RingProgress value={pct} size={150} stroke={12} tone={tone}>
              <div>
                <p className="text-3xl font-black text-slate-900">{pct}%</p>
                <p className="text-[11px] font-bold text-slate-400 uppercase">Chính xác</p>
              </div>
            </RingProgress>
            <Trophy className="absolute -top-2 -right-2 w-9 h-9 text-amber-400 animate-bounce-soft" />
          </div>
          <div>
            <h3 className="text-2xl font-black text-slate-900">{pct >= 80 ? 'Xuất sắc!' : pct >= 50 ? 'Khá tốt, tiếp tục nhé!' : 'Cần ôn lại kỹ hơn'}</h3>
            <p className="text-sm text-slate-500 mt-1">
              {finishNote ? (
                finishNote({ correct: correctIds.length, total, pct })
              ) : (
                <>
                  Bạn trả lời đúng <b className="text-slate-800">{correctIds.length}</b>/{total} câu
                  {onMistakeRecorded ? ` · ${mistakes.length} câu đã lưu vào Sổ tay lỗi sai` : ''}.
                </>
              )}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
              <Target className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
              <p className="text-xl font-black text-emerald-700">{correctIds.length}</p>
              <p className="text-[10px] font-bold uppercase text-emerald-600/70">Đúng</p>
            </div>
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100">
              <AlertCircle className="w-5 h-5 text-rose-600 mx-auto mb-1" />
              <p className="text-xl font-black text-rose-700">{mistakes.length}</p>
              <p className="text-[10px] font-bold uppercase text-rose-600/70">Sai</p>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
              <Zap className="w-5 h-5 text-amber-600 mx-auto mb-1" />
              <p className="text-xl font-black text-amber-700">x{bestCombo}</p>
              <p className="text-[10px] font-bold uppercase text-amber-600/70">Combo tối đa</p>
            </div>
          </div>
          {finishActions ? (
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              {finishActions({
                correct: correctIds.length,
                total,
                pct,
                restart,
              })}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <Button variant="outline" leftIcon={<RotateCcw className="w-4 h-4" />} onClick={restart}>
                Làm lại
              </Button>
              {mistakes.length > 0 && (
                <Button variant="soft" leftIcon={<BookmarkPlus className="w-4 h-4" />} to="/app/mistakes">
                  Xem sổ tay lỗi sai
                </Button>
              )}
              <Button leftIcon={<Home className="w-4 h-4" />} to={exitTo}>
                Về trang luyện tập
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  const passageNode = skimPassage ? (
    skimHidden ? (
      // Đọc câu hỏi trước, xác định từ khoá rồi mới mở đoạn văn để dò
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
        <p className="text-sm font-semibold text-slate-900">Đọc câu hỏi và gạch từ khoá cần tìm</p>
        <p className="mt-1 text-xs text-slate-500">Đoạn văn đang ẩn. Mở ra khi bạn đã biết mình cần dò thông tin gì — đồng hồ tìm đáp án bắt đầu từ lúc mở.</p>
        <Button size="sm" className="mt-3" onClick={reveal}>
          Mở đoạn văn
        </Button>
      </div>
    ) : (
      <PassageBlock passage={skimPassage} lookup={wordLookup} tools={passageDone(skimPassage.id)} />
    )
  ) : groupedPassage ? (
    <PassageBlock passage={groupedPassage} lookup={wordLookup} tools={passageDone(groupedPassage.id)} />
  ) : null;
  const split = splitPassage && !!passageNode;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Card padding="sm" className="animate-fade-down">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900 text-sm">{title}</span>
            <Badge tone="indigo">
              Câu {currentIndex + 1}/{total}
            </Badge>
            {currentQ && questionTag?.(currentQ)}
          </div>
          <div className="flex items-center gap-2">
            {paceSec ? (
              <Badge tone={(lockedSec ?? qSec) > paceSec ? ((lockedSec ?? qSec) > paceSec * 1.5 ? 'rose' : 'amber') : 'slate'} icon={<Timer className="w-3 h-3" />} className="tabular-nums" title={`Nhịp chuẩn ${paceSec} giây / câu`}>
                {lockedSec ?? qSec}s / {paceSec}s
              </Badge>
            ) : null}
            {combo >= 2 && (
              <Badge tone="amber" solid icon={<Flame className="w-3 h-3" />} className="animate-pop">
                Combo x{combo}
              </Badge>
            )}
            <Badge tone="emerald">{correctIds.length} đúng</Badge>
            <Badge tone="rose">{mistakes.length} sai</Badge>
            {(currentIndex > 0 || isAnswered) && (
              <Button variant="ghost" size="xs" leftIcon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => window.confirm('Làm lại bài từ câu đầu tiên? Kết quả lượt này sẽ được tính lại từ đầu.') && restart()}>
                Làm lại từ đầu
              </Button>
            )}
          </div>
        </div>
        <ProgressBar value={((currentIndex + (isAnswered ? 1 : 0)) / total) * 100} size="sm" className="mt-3" />
      </Card>

      <div className={cn(split ? 'grid items-start gap-5 lg:grid-cols-2' : 'space-y-4')}>
        {passageNode && <div className={cn(split && 'lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1')}>{passageNode}</div>}

        <div className="min-w-0 space-y-4">
          {currentQ && (
            <div key={currentQ.id} className="animate-slide-in-right">
              <QuestionRenderer
                question={currentQ}
                index={currentIndex}
                selectedAnswer={selectedKey}
                onSelectAnswer={(k) => (skimHidden ? toast.info('Mở đoạn văn trước', 'Bấm "Mở đoạn văn" để dò thông tin rồi chọn đáp án.') : handleSelect(k))}
                showExplanation={isAnswered}
                isReadOnly={isAnswered}
                hidePassage={skimPassage ? true : !!groupedPassage}
                // đoạn văn chưa làm hết thì chưa bật công cụ ở đoạn văn → đặt thanh công cụ ngay trên câu đã trả lời
                showToolbar={skimPassage || groupedPassage ? !passageDone((skimPassage ?? groupedPassage)!.id) : undefined}
                allowFlagReport={allowFlagReport}
              />
            </div>
          )}

          {isAnswered && (
            <div className="flex items-center justify-between bg-white p-3 md:p-4 rounded-2xl border-2 border-slate-900 shadow-hard animate-fade-up sticky bottom-4">
              {allowRetry ? (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="w-4 h-4" />}
                  onClick={() => {
                    setIsAnswered(false);
                    setSelectedKey(undefined);
                  }}
                >
                  Làm lại câu này
                </Button>
              ) : (
                <span className={cn('text-sm font-bold', isAnswerCorrect(currentQ, selectedKey) ? 'text-emerald-700' : 'text-rose-700')}>{isAnswerCorrect(currentQ, selectedKey) ? 'Chính xác!' : 'Chưa đúng — xem giải thích bên trên'}</span>
              )}
              <Button size="md" variant={currentIndex + 1 < total ? 'primary' : 'success'} onClick={handleNext} rightIcon={<ArrowRight className="w-4 h-4" />} className={cn('animate-pop')}>
                {currentIndex + 1 < total ? 'Câu tiếp theo' : 'Xem kết quả'}
              </Button>
            </div>
          )}
          {keyboard && (
            <p className="hidden text-center text-[11px] text-slate-400 md:block">
              Phím tắt: <b className="font-semibold text-slate-500">A–D</b> hoặc <b className="font-semibold text-slate-500">1–4</b> chọn đáp án · <b className="font-semibold text-slate-500">Enter</b> câu tiếp theo
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
