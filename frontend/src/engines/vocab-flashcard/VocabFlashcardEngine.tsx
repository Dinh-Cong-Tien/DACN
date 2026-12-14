import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, RotateCw, CheckCircle2, ArrowLeft, ArrowRight, Sparkles, Bookmark, BookmarkCheck, Keyboard } from 'lucide-react';
import { fromSm2, fsrsReview, gradeFromQuality, type FsrsCard } from '@toeic-vstep/shared';
import type { VocabWord } from '@/shared/types';
import { cn } from '@/shared/utils';
import { apiUrl } from '@/shared/api/client';
import { Badge, Button, Card, ProgressBar } from '@/shared/components/ui';
import { Kbd, ShortcutSettingsModal, keyLabel, normKey, useFlashcardKeymap } from './flashcardKeys';
import './flashcard-motion.css';

interface VocabFlashcardEngineProps {
  cards: VocabWord[];
  onCompleteSession: (stats: { again: number; hard: number; good: number; easy: number }) => void;
  onSubmitReview?: (cardId: string, quality: number, newIntervalDays: number) => void;
  exitTo?: string;
  /** Thoát tại chỗ (Esc / nút quay lại) thay vì điều hướng tới exitTo — dùng khi engine nhúng trong trang khác */
  onExit?: () => void;
  /** Lưu/Bỏ từ (phím B) — truyền vào khi trang có sổ từ; không truyền thì ẩn nút */
  isSaved?: (card: VocabWord) => boolean;
  onToggleSave?: (card: VocabWord) => void;
  /** Thẻ nào được lưu vào sổ từ (mặc định: mọi thẻ) — vd flashcard buổi học chỉ lưu thẻ từ vựng */
  canSave?: (card: VocabWord) => boolean;
}

type Accent = 'US' | 'UK';

const RATINGS = [
  {
    q: 1,
    label: 'Quên',
    hint: '< 1 ngày',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
  },
  {
    q: 3,
    label: 'Khó',
    hint: '~ 1 ngày',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
  },
  {
    q: 4,
    label: 'Nhớ',
    hint: '~ 3 ngày',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
  },
  {
    q: 5,
    label: 'Dễ',
    hint: '~ 7 ngày',
    cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
  },
];

/** Trạng thái FSRS của thẻ (thẻ cũ chỉ có SM-2 → chuyển đổi giống máy chủ) */
const fsrsOf = (c: VocabWord): FsrsCard =>
  c.stability && c.difficulty
    ? { stability: c.stability, difficulty: c.difficulty, state: (c.fsrsState ?? 2) as FsrsCard['state'], reps: c.repetitions, lapses: c.lapses ?? 0, lastReviewAt: c.lastReviewAt ? new Date(c.lastReviewAt) : null }
    : c.status === 'LEARNING' && !c.repetitions && !c.intervalDays
      ? { stability: 0, difficulty: 0, state: 0, reps: 0, lapses: 0, lastReviewAt: null }
      : fromSm2({ intervalDays: c.intervalDays, easeFactor: c.easeFactor, repetitions: c.repetitions, lapses: c.lapses ?? 0, lastReviewAt: c.lastReviewAt ? new Date(c.lastReviewAt) : null });
const nextInterval = (c: VocabWord, q: number) => fsrsReview(fsrsOf(c), gradeFromQuality(q)).intervalDays;

/** Giọng đọc trình duyệt */
const speakTts = (text: string, lang: Accent) => {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'US' ? 'en-US' : 'en-GB';
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === u.lang);
    if (voice) u.voice = voice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
};

export const VocabFlashcardEngine: React.FC<VocabFlashcardEngineProps> = ({ cards, onCompleteSession, onSubmitReview, exitTo = '/app/vocabulary', onExit, isSaved, onToggleSave: toggleSaveProp, canSave }) => {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [leaving, setLeaving] = useState<false | 'left' | 'right'>(false);
  /** Hướng thẻ mới trượt vào + số lần lật (để chạy lại hiệu ứng nhấc thẻ) */
  const [enterDir, setEnterDir] = useState<'left' | 'right' | null>(null);
  const [flips, setFlips] = useState(0);
  const tiltRef = useRef<HTMLDivElement>(null);
  const flip = () => {
    setFlipped((f) => !f);
    setFlips((n) => n + 1);
  };
  const [stats, setStats] = useState({ again: 0, hard: 0, good: 0, easy: 0 });
  const [finished, setFinished] = useState(false);
  const [accent, setAccent] = useState<Accent>('US');
  const [keymap, setKeymap] = useFlashcardKeymap();
  const [keysOpen, setKeysOpen] = useState(false);
  /** Mức đã chấm cho từng thẻ (để đi lại thẻ cũ vẫn thấy mình đã chọn gì, không cộng trùng thống kê) */
  const [rated, setRated] = useState<Record<string, number>>({});

  const card = cards[index];
  const total = cards.length;
  const saved = card && isSaved ? isSaved(card) : false;
  // Nút lưu chỉ cho thẻ được phép lưu (thẻ ngữ pháp / mẫu câu không vào sổ từ)
  const onToggleSave = toggleSaveProp && (!card || !canSave || canSave(card)) ? toggleSaveProp : undefined;
  const frontSpeak = card?.frontSpeak !== false;
  /** Ngày ôn lại thật của thẻ đang xem nếu chọn mức này — cùng công thức FSRS với máy chủ */
  const nextHint = (q: number) => {
    if (!card) return '';
    const d = nextInterval(card, q);
    return q < 3 ? 'ôn lại ngày mai' : `ôn sau ${d < 30 ? `${d} ngày` : d < 365 ? `${Math.round(d / 30)} tháng` : `${Math.round((d / 365) * 10) / 10} năm`}`;
  };
  const backSpeak = card ? card.speakText !== null : false;
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speak = useCallback(
    (lang: Accent = accent) => {
      const text = card?.speakText === undefined ? card?.word : card.speakText;
      if (!card || !text) return;
      setAccent(lang);
      // Từ có file phát âm thật (giọng UK) → phát file; lỗi tải thì quay về giọng đọc trình duyệt
      if (lang === 'UK' && card.audioUrl && card.speakText === undefined) {
        window.speechSynthesis?.cancel();
        audioRef.current?.pause();
        const a = new Audio(apiUrl(card.audioUrl));
        audioRef.current = a;
        a.play().catch(() => speakTts(text, lang));
        return;
      }
      audioRef.current?.pause();
      speakTts(text, lang);
    },
    [card, accent],
  );

  const finish = useCallback(
    (s = stats) => {
      setFinished(true);
      onCompleteSession(s);
    },
    [stats, onCompleteSession],
  );

  /** Chuyển thẻ có hiệu ứng trượt; đi quá thẻ cuối = kết thúc phiên */
  const go = useCallback(
    (dir: 1 | -1, s = stats) => {
      if (leaving) return;
      if (dir === -1 && index === 0) return;
      setLeaving(dir === 1 ? 'left' : 'right');
      setTimeout(() => {
        setLeaving(false);
        setFlipped(false);
        setFlips(0);
        setEnterDir(dir === 1 ? 'right' : 'left');
        if (dir === 1 && index + 1 >= total) finish(s);
        else setIndex((i) => i + dir);
      }, 260);
    },
    [leaving, index, total, finish, stats],
  );

  const rate = (q: number) => {
    if (!card || leaving) return;
    onSubmitReview?.(card.id, q, nextInterval(card, q));
    const keyOf = (v: number) => (v < 3 ? 'again' : v === 3 ? 'hard' : v === 4 ? 'good' : 'easy') as keyof typeof stats;
    const nextStats = { ...stats };
    const prev = rated[card.id];
    if (prev !== undefined) nextStats[keyOf(prev)] = Math.max(0, nextStats[keyOf(prev)] - 1);
    nextStats[keyOf(q)] += 1;
    setStats(nextStats);
    setRated((r) => ({ ...r, [card.id]: q }));
    go(1, nextStats);
  };

  // Phím tắt theo bộ phím người dùng tự đặt (mặc định: Space lật · B lưu/bỏ · S/K giọng US/UK · ←/→ trước/sau · Esc quay lại); 1–4 chấm mức nhớ
  useEffect(() => {
    if (finished || !card || keysOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = normKey(e.key);
      const act = (Object.keys(keymap) as (keyof typeof keymap)[]).find((a) => keymap[a] === k);
      if (act) e.preventDefault();
      if (act === 'flip') flip();
      else if (act === 'next') go(1);
      else if (act === 'prev') go(-1);
      else if (act === 'save') onToggleSave?.(card);
      // thẻ nhớ chủ động (mặt trước tiếng Việt): chỉ đọc khi đã lật, tránh lộ đáp án
      else if ((act === 'us' || act === 'uk') && (frontSpeak || flipped)) speak(act === 'us' ? 'US' : 'UK');
      else if (act === 'exit') (onExit ? onExit() : navigate(exitTo));
      else if (flipped && ['1', '2', '3', '4'].includes(e.key)) rate(RATINGS[Number(e.key) - 1].q);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (finished || !card) {
    const learned = stats.good + stats.easy;
    return (
      <Card className="max-w-md mx-auto text-center space-y-5 animate-scale-in" padding="lg">
        <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto animate-pop">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <div>
          <h3 className="text-2xl font-black text-slate-900">Hoàn thành phiên ôn!</h3>
          <p className="text-sm text-slate-500 mt-1">
            Bạn đã ôn {total} thẻ · nhớ tốt {learned} thẻ. Lịch ôn tiếp theo đã được FSRS tính tự động.
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ['Quên', stats.again, 'text-rose-600 bg-rose-50'],
            ['Khó', stats.hard, 'text-amber-600 bg-amber-50'],
            ['Nhớ', stats.good, 'text-emerald-600 bg-emerald-50'],
            ['Dễ', stats.easy, 'text-indigo-600 bg-indigo-50'],
          ].map(([l, v, c]) => (
            <div key={l as string} className={cn('rounded-xl p-2.5', c as string)}>
              <p className="text-lg font-black">{v as number}</p>
              <p className="text-[10px] font-bold uppercase opacity-70">{l as string}</p>
            </div>
          ))}
        </div>
        <Button fullWidth to={onExit ? undefined : exitTo} onClick={onExit} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Quay lại kho từ vựng
        </Button>
      </Card>
    );
  }

  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };
  const isLast = index + 1 >= total;
  const navBtn =
    'flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-slate-900 bg-white text-slate-900 shadow-hard-sm transition hover:-translate-y-0.5 active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-30';

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex items-center justify-between animate-fade-down">
          <Badge tone="indigo" size="md">
            Thẻ {index + 1}/{total}
          </Badge>
          <Badge tone="slate">{card.topic}</Badge>
        </div>
        <ProgressBar value={((index + (rated[card.id] !== undefined ? 1 : 0)) / total) * 100} size="sm" />
      </div>

      {/* Thẻ + nút Trước/Sau hai bên */}
      <div className="flex items-center gap-3 md:gap-5">
        <button type="button" onClick={() => go(-1)} disabled={index === 0} className={cn(navBtn, 'hidden sm:flex')} aria-label={`Thẻ trước (${keyLabel(keymap.prev)})`} title={`Thẻ trước (${keyLabel(keymap.prev)})`}>
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div
          className="h-[340px] min-w-0 flex-1 cursor-pointer select-none"
          onClick={flip}
          onMouseMove={(e) => {
            const el = tiltRef.current;
            if (!el || leaving) return;
            const r = e.currentTarget.getBoundingClientRect();
            el.style.setProperty('--rx', `${(-((e.clientY - r.top) / r.height - 0.5) * 6).toFixed(2)}deg`);
            el.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(2)}deg`);
          }}
          onMouseLeave={() => {
            tiltRef.current?.style.setProperty('--rx', '0deg');
            tiltRef.current?.style.setProperty('--ry', '0deg');
          }}
        >
          {/* key theo thẻ: thẻ mới mount lại ở mặt trước (không lộ nghĩa khi lật ngược về) */}
          <div key={card.id} className={cn('h-full', leaving ? `fc-out-${leaving}` : enterDir && `fc-in-${enterDir}`)}>
            <div ref={tiltRef} className="fc-tilt h-full">
              <div className={cn('fc-lift h-full', flips > 0 && (flips % 2 ? 'fc-lift-a' : 'fc-lift-b'))}>
                <div className={cn('flip-inner fc-inner relative w-full h-full', flipped && 'is-flipped')}>
                  {/* Front */}
                  <div className="flip-face absolute inset-0 rounded-3xl bg-white border-2 border-slate-900 shadow-hard flex flex-col items-center justify-center p-8 text-center">
                    <Sparkles className="w-5 h-5 text-indigo-300 absolute top-5 left-5" />
                    {onToggleSave && (
                      <button
                        type="button"
                        onClick={stop(() => onToggleSave(card))}
                        className={cn('absolute top-4 right-4 rounded-xl p-2 transition', saved ? 'bg-amber-100 text-amber-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700')}
                        aria-label={`${saved ? 'Bỏ lưu từ' : 'Lưu từ'} (${keyLabel(keymap.save)})`}
                        title={`${saved ? 'Bỏ lưu từ' : 'Lưu từ'} (${keyLabel(keymap.save)})`}
                      >
                        {saved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
                      </button>
                    )}
                    {card.kindLabel && <span className="mb-3 rounded-full bg-indigo-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600">{card.kindLabel}</span>}
                    <p className={cn('font-black text-slate-900 tracking-tight', card.word.length > 26 ? 'text-2xl md:text-3xl' : card.word.length > 14 ? 'text-3xl md:text-4xl' : 'text-4xl md:text-5xl')}>{card.word}</p>
                    {card.ipa && <p className="text-indigo-600 font-mono mt-2">{card.ipa}</p>}
                    {card.pos && <p className="text-xs italic text-slate-400 mt-1">{card.pos}</p>}
                    {card.frontHint && <p className="mt-4 text-sm text-slate-500">{card.frontHint}</p>}
                    <div className={cn('mt-6 flex items-center gap-2', !frontSpeak && 'hidden')}>
                      {(['US', 'UK'] as Accent[]).map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={stop(() => speak(a))}
                          className={cn(
                            'flex h-10 items-center gap-1.5 rounded-full border-2 border-slate-900 px-4 text-sm font-bold shadow-hard-sm transition hover:-translate-y-0.5',
                            accent === a ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700',
                          )}
                          aria-label={`Phát âm giọng ${a}`}
                        >
                          <Volume2 className="h-4 w-4" /> {a}
                        </button>
                      ))}
                    </div>
                    <p className="absolute bottom-5 text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                      <RotateCw className="w-3 h-3" /> Nhấn vào thẻ hoặc phím {keyLabel(keymap.flip)} để lật
                    </p>
                  </div>
                  {/* Back */}
                  <div className="flip-face flip-back absolute inset-0 rounded-3xl bg-slate-900 border-2 border-slate-900 text-white shadow-hard flex flex-col justify-center p-8">
                    <div aria-hidden className="absolute inset-0 bg-grid opacity-10 rounded-3xl" />
                    <div className="relative space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-2xl font-black">{card.word}</p>
                        {backSpeak && (
                          <button type="button" onClick={stop(() => speak())} className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25" aria-label={card.speakText ? 'Đọc câu ví dụ' : 'Phát âm'} title={card.speakText ? 'Đọc câu ví dụ' : 'Phát âm'}>
                            <Volume2 className="w-4 h-4" />
                          </button>
                        )}
                        {card.ipa && <span className="font-mono text-sm text-indigo-200">{card.ipa}</span>}
                      </div>
                      <p className="text-xl font-bold text-amber-200">{card.meaningVi}</p>
                      {card.meaningEn && <p className="text-sm text-indigo-100">{card.meaningEn}</p>}
                      {card.example && (
                        <div className="pt-3 border-t border-white/15">
                          <p className="text-sm italic leading-relaxed">"{card.example}"</p>
                          {card.exampleVi && <p className="text-xs text-indigo-200 mt-1">{card.exampleVi}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => go(1)}
          className={cn(navBtn, 'hidden sm:flex')}
          aria-label={`${isLast ? 'Kết thúc phiên' : 'Thẻ sau'} (${keyLabel(keymap.next)})`}
          title={`${isLast ? 'Kết thúc phiên' : 'Thẻ sau'} (${keyLabel(keymap.next)})`}
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>

      <div className="max-w-xl mx-auto space-y-5">
        {/* Nút Trước/Sau cho màn hình nhỏ */}
        <div className="flex items-center justify-between gap-3 sm:hidden">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={() => go(-1)} disabled={index === 0}>
            Trước
          </Button>
          <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />} onClick={() => go(1)}>
            {isLast ? 'Kết thúc' : 'Sau'}
          </Button>
        </div>

        <div className={cn('transition-all duration-300', flipped ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none')}>
          <p className="text-center text-xs font-semibold text-slate-500 mb-2">Bạn nhớ từ này tới mức nào? (phím 1–4)</p>
          <div className="grid grid-cols-4 gap-2">
            {RATINGS.map((r, i) => (
              <button key={r.q} onClick={() => rate(r.q)} className={cn('relative rounded-2xl border py-3 transition-all duration-200 active:scale-95 hover:-translate-y-0.5', r.cls, rated[card.id] === r.q && 'ring-2 ring-slate-900')}>
                <span className="absolute left-2 top-1.5 text-[10px] font-bold opacity-50">{i + 1}</span>
                <p className="font-black text-sm">{r.label}</p>
                <p className="text-[10px] opacity-70 font-semibold">{nextHint(r.q)}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Thanh phím tắt — luôn hiện; nút bàn phím mở hộp tuỳ chỉnh phím */}
        <div className="relative left-1/2 hidden w-max -translate-x-1/2 md:flex items-center justify-center gap-3">
          <div className="flex items-center gap-2 whitespace-nowrap rounded-2xl border border-slate-200 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-600">
            <Kbd className="min-w-[2.5rem]">{keyLabel(keymap.flip)}</Kbd> Lật thẻ <span className="text-slate-300">-</span>
            {toggleSaveProp && (
              <>
                <Kbd>{keyLabel(keymap.save)}</Kbd> Lưu/Bỏ từ <span className="text-slate-300">-</span>
              </>
            )}
            <Kbd>{keyLabel(keymap.us)}</Kbd> / <Kbd>{keyLabel(keymap.uk)}</Kbd> Giọng US/UK <span className="text-slate-300">-</span>
            <Kbd>{keyLabel(keymap.prev)}</Kbd> Trước <span className="text-slate-300">-</span>
            <Kbd>{keyLabel(keymap.next)}</Kbd> Sau <span className="text-slate-300">-</span>
            <Kbd className="min-w-[2.5rem]">{keyLabel(keymap.exit)}</Kbd> Quay lại
          </div>
          <button
            type="button"
            onClick={() => setKeysOpen(true)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-sky-500 bg-sky-50 text-sky-600 transition hover:-translate-y-0.5 hover:bg-sky-100"
            aria-label="Tuỳ chỉnh phím tắt"
            title="Tuỳ chỉnh phím tắt"
          >
            <Keyboard className="h-5 w-5" />
          </button>
        </div>
        <ShortcutSettingsModal open={keysOpen} onClose={() => setKeysOpen(false)} keymap={keymap} onChange={setKeymap} hasSave={!!toggleSaveProp} />
      </div>
    </div>
  );
};
