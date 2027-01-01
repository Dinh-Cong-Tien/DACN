import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, MousePointerClick, CheckCircle2, ArrowLeft, ArrowRight, Sparkles, Bookmark, BookmarkCheck, Keyboard } from 'lucide-react';
import { fromSm2, fsrsReview, gradeFromQuality, type FsrsCard } from '@toeic-vstep/shared';
import type { VocabWord } from '@/shared/types';
import { cn } from '@/shared/utils';
import { speak as speakTts } from '@/shared/utils/tts';
import { useVoiceStore, type Accent } from '@/shared/stores/voiceStore';
import { VoiceSettings } from './VoiceSettings';
import { Badge, Button, Card, ProgressBar } from '@/shared/components/ui';
import { Kbd, ShortcutSettingsModal, keyLabel, normKey, useFlashcardKeymap } from './flashcardKeys';
import './flashcard-motion.css';
import { apiUrl } from '@/shared/api/client';
import { Img } from '@/shared/components/media/Img';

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

const RATINGS = [
  // tông sẫm, bớt bão hoà để đỡ chói (chữ trắng đủ tương phản)
  { q: 1, label: 'Quên', cls: 'bg-[#b8475b] text-white hover:bg-[#a33d50]' },
  { q: 3, label: 'Khó', cls: 'bg-[#b7832f] text-white hover:bg-[#a37329]' },
  { q: 4, label: 'Nhớ', cls: 'bg-[#2f8a6b] text-white hover:bg-[#287a5e]' },
  { q: 5, label: 'Dễ', cls: 'bg-[#3a7bb0] text-white hover:bg-[#326c9c]' },
];

/** Trạng thái FSRS của thẻ (thẻ cũ chỉ có SM-2 → chuyển đổi giống máy chủ) */
const fsrsOf = (c: VocabWord): FsrsCard =>
  c.stability && c.difficulty
    ? { stability: c.stability, difficulty: c.difficulty, state: (c.fsrsState ?? 2) as FsrsCard['state'], reps: c.repetitions, lapses: c.lapses ?? 0, lastReviewAt: c.lastReviewAt ? new Date(c.lastReviewAt) : null }
    : c.status === 'LEARNING' && !c.repetitions && !c.intervalDays
      ? { stability: 0, difficulty: 0, state: 0, reps: 0, lapses: 0, lastReviewAt: null }
      : fromSm2({ intervalDays: c.intervalDays, easeFactor: c.easeFactor, repetitions: c.repetitions, lapses: c.lapses ?? 0, lastReviewAt: c.lastReviewAt ? new Date(c.lastReviewAt) : null });
const nextInterval = (c: VocabWord, q: number) => fsrsReview(fsrsOf(c), gradeFromQuality(q)).intervalDays;

/** Bấm Quên: thẻ quay lại sau ngần này thẻ trong cùng phiên (lặp tới khi chấm Khó trở lên) */
const RELEARN_GAP = 3;

export const VocabFlashcardEngine: React.FC<VocabFlashcardEngineProps> = ({ cards: initialCards, onCompleteSession, onSubmitReview, exitTo = '/app/vocabulary', onExit, isSaved, onToggleSave: toggleSaveProp, canSave }) => {
  const navigate = useNavigate();
  /** Hàng đợi của phiên: thẻ bấm Quên được chèn lại phía sau để ôn liên tục */
  const [cards, setCards] = useState(initialCards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [leaving, setLeaving] = useState<false | 'left' | 'right'>(false);
  /** Hướng thẻ mới trượt vào + số lần lật (để chạy lại hiệu ứng nhấc thẻ) */
  const [enterDir, setEnterDir] = useState<'left' | 'right' | null>(null);
  /** Lật thẻ: hiện mặt kia ngay, không có hiệu ứng xoay */
  const flip = () => setFlipped((f) => !f);
  const [stats, setStats] = useState({ again: 0, hard: 0, good: 0, easy: 0 });
  const [finished, setFinished] = useState(false);
  const voice = useVoiceStore();
  const accent = voice.accent;
  const [keymap, setKeymap] = useFlashcardKeymap();
  const [keysOpen, setKeysOpen] = useState(false);
  /** Mức đã chấm cho từng thẻ (để đi lại thẻ cũ vẫn thấy mình đã chọn gì, không cộng trùng thống kê) */
  const [rated, setRated] = useState<Record<string, number>>({});
  /** Vuốt trên màn hình cảm ứng: trái = thẻ sau, phải = thẻ trước; thẻ đi theo ngón tay */
  const touch = useRef<{ x: number; y: number; horiz: boolean | null } | null>(null);
  const swiped = useRef(false);
  const [dragX, setDragX] = useState(0);
  /** Bấm "Thẻ x/y" để gõ số thẻ muốn nhảy tới */
  const [jumping, setJumping] = useState(false);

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
    return q < 3 ? 'ôn lại ngay' : `ôn sau ${d < 30 ? `${d} ngày` : d < 365 ? `${Math.round(d / 30)} tháng` : `${Math.round((d / 365) * 10) / 10} năm`}`;
  };
  const backSpeak = card ? card.speakText !== null : false;

  /** Đọc từ (hoặc câu đọc riêng của thẻ) theo giọng người dùng chọn; bấm US/UK thì nhớ luôn accent đó */
  const speak = useCallback(
    (lang: Accent = accent) => {
      const text = card?.speakText === undefined ? card?.word : card.speakText;
      if (!card || !text) return;
      if (lang !== accent) voice.set({ accent: lang });
      speakTts(text, { accent: lang });
    },
    [card, accent, voice],
  );

  // Tự đọc: mở thẻ mới → đọc mặt trước; lật sang mặt sau → đọc từ / câu ví dụ theo cài đặt
  const autoOn = voice.autoRead && !voice.onlyOnKey;
  useEffect(() => {
    if (!autoOn || !card || finished) return;
    if (!flipped) {
      if (frontSpeak) speak();
    } else if (voice.backRead === 'example' && card.example) speakTts(card.example);
    else if (voice.backRead !== 'none' && backSpeak) speak();
  }, [card?.id, flipped, autoOn]); // eslint-disable-line react-hooks/exhaustive-deps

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
        setEnterDir(dir === 1 ? 'right' : 'left');
        if (dir === 1 && index + 1 >= total) finish(s);
        else setIndex((i) => i + dir);
      }, 260);
    },
    [leaving, index, total, finish, stats],
  );

  /** Nhảy thẳng tới thẻ số n (1..total) */
  const jumpTo = (n: number) => {
    setJumping(false);
    if (!Number.isFinite(n)) return;
    const i = Math.min(total, Math.max(1, Math.round(n))) - 1;
    if (i === index) return;
    setFlipped(false);
    setEnterDir(i > index ? 'right' : 'left');
    setIndex(i);
  };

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
    if (q < 3) {
      // chèn lại thẻ sau RELEARN_GAP thẻ (bỏ bản sao chưa tới lượt để không lặp 2 lần); hàng đợi dài thêm nên chưa kết thúc phiên
      const rest = cards.slice(index + 1).filter((c) => c.id !== card.id);
      const at = Math.min(RELEARN_GAP, rest.length);
      setCards([...cards.slice(0, index + 1), ...rest.slice(0, at), card, ...rest.slice(at)]);
      if (leaving) return;
      setLeaving('left');
      setTimeout(() => {
        setLeaving(false);
        setFlipped(false);
        setEnterDir('right');
        setIndex((i) => i + 1);
      }, 260);
      return;
    }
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
      else if (act === 'speak' && (frontSpeak || flipped)) speak();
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
            Bạn đã ôn {initialCards.length} thẻ{total > initialCards.length ? ` (${total - initialCards.length} lượt ôn lại từ quên)` : ''} · nhớ tốt {learned} thẻ. Lịch ôn tiếp theo đã được FSRS tính tự động.
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ['Quên', stats.again, 'text-rose-600 bg-rose-50'],
            ['Khó', stats.hard, 'text-amber-600 bg-amber-50'],
            ['Nhớ', stats.good, 'text-emerald-600 bg-emerald-50'],
            ['Dễ', stats.easy, 'text-sky-600 bg-sky-50'],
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
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="relative z-20 flex items-center justify-between animate-fade-down">
          {jumping ? (
            <label className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700">
              Thẻ
              <input
                type="number"
                min={1}
                max={total}
                autoFocus
                defaultValue={index + 1}
                aria-label={`Nhảy tới thẻ số (1–${total})`}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => jumpTo(Number(e.currentTarget.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') jumpTo(Number(e.currentTarget.value));
                  else if (e.key === 'Escape') setJumping(false);
                }}
                className="w-16 rounded-md border border-indigo-300 bg-white px-1.5 py-0.5 text-center text-sm font-bold text-indigo-700 outline-none focus:ring-2 focus:ring-indigo-400"
              />
              /{total}
            </label>
          ) : (
            <button type="button" onClick={() => setJumping(true)} title="Bấm để nhảy tới thẻ số…" className="rounded-full transition hover:ring-2 hover:ring-indigo-300">
              <Badge tone="indigo" size="md">
                Thẻ {index + 1}/{total}
              </Badge>
            </button>
          )}
          <div className="flex items-center gap-2">
            <Badge tone="slate">{card.topic}</Badge>
            <VoiceSettings flashcard />
          </div>
        </div>
        <ProgressBar value={((index + (rated[card.id] !== undefined ? 1 : 0)) / total) * 100} size="sm" />
      </div>

      {/* Thẻ + nút Trước/Sau hai bên */}
      <div className="flex items-center gap-3 md:gap-5">
        <button type="button" onClick={() => go(-1)} disabled={index === 0} className={cn(navBtn, 'hidden sm:flex')} aria-label={`Thẻ trước (${keyLabel(keymap.prev)})`} title={`Thẻ trước (${keyLabel(keymap.prev)})`}>
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div
          className={cn('h-[420px] md:h-[480px] min-w-0 flex-1 cursor-pointer select-none touch-pan-y', !dragX && 'transition-transform duration-200')}
          style={dragX ? { transform: `translateX(${dragX}px) rotate(${dragX / 25}deg)` } : undefined}
          // đang bôi đen chữ (để copy nghĩa / câu ví dụ) thì không lật thẻ
          onClick={() => (swiped.current ? (swiped.current = false) : window.getSelection()?.toString().trim() ? undefined : flip())}
          onTouchStart={(e) => {
            const t = e.touches[0];
            touch.current = { x: t.clientX, y: t.clientY, horiz: null };
          }}
          onTouchMove={(e) => {
            const s = touch.current;
            if (!s) return;
            const dx = e.touches[0].clientX - s.x;
            const dy = e.touches[0].clientY - s.y;
            if (s.horiz === null && Math.abs(dx) + Math.abs(dy) > 8) s.horiz = Math.abs(dx) > Math.abs(dy);
            if (s.horiz) setDragX(index === 0 && dx > 0 ? dx / 4 : dx);
          }}
          onTouchEnd={(e) => {
            const s = touch.current;
            touch.current = null;
            setDragX(0);
            if (!s?.horiz) return;
            const dx = e.changedTouches[0].clientX - s.x;
            swiped.current = true;
            setTimeout(() => (swiped.current = false), 400);
            if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
          }}
          onTouchCancel={() => {
            touch.current = null;
            setDragX(0);
          }}
        >
          {/* key theo thẻ: thẻ mới mount lại ở mặt trước (không lộ nghĩa khi lật ngược về) */}
          <div key={`${card.id}-${index}`} className={cn('h-full', leaving ? `fc-out-${leaving}` : enterDir && `fc-in-${enterDir}`)}>
            {!flipped ? (
              /* Mặt trước */
              <div className="relative flex h-full flex-col items-center justify-center rounded-3xl border-2 border-slate-900 bg-white p-8 text-center shadow-hard md:p-12">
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
                <p className={cn('font-black text-slate-900 tracking-tight', card.word.length > 26 ? 'text-3xl md:text-4xl' : card.word.length > 14 ? 'text-4xl md:text-5xl' : 'text-5xl md:text-6xl')}>{card.word}</p>
                {card.ipa && <p className="text-indigo-600 font-mono text-lg mt-3">{card.ipa}</p>}
                {card.pos && <p className="text-sm italic text-slate-400 mt-1">{card.pos}</p>}
                {card.frontHint && <p className="mt-4 text-base text-slate-500">{card.frontHint}</p>}
                <div className={cn('mt-7 flex items-center gap-2', !frontSpeak && 'hidden')}>
                  {(['UK', 'US'] as Accent[]).map((a) => (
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
                <p className="absolute bottom-5 text-xs font-semibold text-slate-400 flex items-center gap-1">
                  <MousePointerClick className="w-3.5 h-3.5" /> <span className="hidden md:inline">Nhấn vào thẻ hoặc phím {keyLabel(keymap.flip)} để xem nghĩa · {keyLabel(keymap.speak)} phát âm</span>
                  <span className="md:hidden">Chạm để lật · vuốt trái/phải để chuyển thẻ</span>
                </p>
              </div>
            ) : (
              /* Mặt sau — cùng khung, nền, bố cục căn giữa như mặt trước: ảnh (nếu có) → từ + phiên âm → nghĩa → ví dụ */
              <div className="relative flex h-full flex-col items-center rounded-3xl border-2 border-slate-900 bg-white p-6 text-center shadow-hard md:px-12 md:py-8">
                <Sparkles className="absolute left-5 top-5 h-5 w-5 text-indigo-300" />
                {onToggleSave && (
                  <button
                    type="button"
                    onClick={stop(() => onToggleSave(card))}
                    className={cn('absolute right-4 top-4 rounded-xl p-2 transition', saved ? 'bg-amber-100 text-amber-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700')}
                    aria-label={`${saved ? 'Bỏ lưu từ' : 'Lưu từ'} (${keyLabel(keymap.save)})`}
                    title={`${saved ? 'Bỏ lưu từ' : 'Lưu từ'} (${keyLabel(keymap.save)})`}
                  >
                    {saved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
                  </button>
                )}

                <div className="flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 overflow-y-auto no-scrollbar py-4">
                  {/* không có ảnh / ảnh tải lỗi → ô minh hoạ chữ cái đầu (không bao giờ hiện icon ảnh vỡ) */}
                  <Img
                    key={card.imageUrl ?? card.word}
                    src={card.imageUrl ? apiUrl(card.imageUrl) : undefined}
                    alt={card.word}
                    wrapperClass="h-24 w-36 shrink-0 rounded-2xl border border-slate-200 md:h-32 md:w-48"
                    fallbackClass="bg-gradient-to-br from-indigo-500 to-violet-500"
                    fallback={<span aria-hidden className="absolute inset-0 flex items-center justify-center font-display text-5xl font-black text-white/90">{card.word[0]?.toUpperCase()}</span>}
                  />

                  <div>
                    <div className="flex items-center justify-center gap-2">
                      <p className={cn('font-black tracking-tight text-slate-900', card.word.length > 18 ? 'text-2xl md:text-3xl' : 'text-3xl md:text-4xl')}>{card.word}</p>
                      {backSpeak && (
                        <button
                          type="button"
                          onClick={stop(() => speak())}
                          className="rounded-full p-2 text-indigo-600 transition hover:bg-indigo-50"
                          aria-label={card.speakText ? 'Đọc câu ví dụ' : 'Phát âm'}
                          title={`${card.speakText ? 'Đọc câu ví dụ' : 'Phát âm'} (${keyLabel(keymap.speak)})`}
                        >
                          <Volume2 className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                    {(card.ipa || card.pos) && (
                      <p className="mt-1 flex items-center justify-center gap-2 text-sm">
                        {card.ipa && <span className="font-mono text-indigo-600">{card.ipa}</span>}
                        {card.pos && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold italic text-slate-500">{card.pos}</span>}
                      </p>
                    )}
                  </div>

                  <div className="w-full cursor-text select-text">
                    <p className="text-2xl font-bold leading-snug text-indigo-700 md:text-3xl">{card.meaningVi}</p>
                    {card.meaningEn && <p className="mt-1 text-sm text-slate-500 md:text-base">{card.meaningEn}</p>}
                  </div>

                  {card.example && (
                    <div className="w-full cursor-text select-text rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left md:px-5">
                      <div className="flex items-start gap-2">
                        <p className="flex-1 text-[15px] italic leading-relaxed text-slate-800 md:text-base">{card.example}</p>
                        <button type="button" onClick={stop(() => speakTts(card.example!))} className="shrink-0 rounded-md p-1 text-indigo-600 hover:bg-indigo-50" aria-label="Đọc câu ví dụ" title="Đọc câu ví dụ">
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                      {card.exampleVi && <p className="mt-1 text-sm text-slate-500">{card.exampleVi}</p>}
                    </div>
                  )}
                </div>

                <p className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-400">
                  <MousePointerClick className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Chọn mức nhớ bên dưới (phím 1–4) · {keyLabel(keymap.flip)} để lật lại</span>
                  <span className="md:hidden">Chạm để lật lại · chọn mức nhớ bên dưới</span>
                </p>
              </div>
            )}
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

      <div className="max-w-3xl mx-auto space-y-5">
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
              <button key={r.q} onClick={() => rate(r.q)} className={cn('relative rounded-2xl border-2 border-slate-900 py-3 shadow-hard-sm transition-all duration-200 active:translate-y-0.5 active:shadow-none hover:-translate-y-0.5', r.cls, rated[card.id] === r.q && 'ring-4 ring-slate-900/30')}>
                <span className="absolute left-2 top-1.5 text-[10px] font-bold opacity-70">{i + 1}</span>
                <p className="font-black text-base">{r.label}</p>
                <p className="text-[11px] opacity-90 font-semibold">{nextHint(r.q)}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Thanh phím tắt — luôn hiện; nút bàn phím mở hộp tuỳ chỉnh phím */}
        <div className="relative left-1/2 hidden w-max -translate-x-1/2 md:flex items-center justify-center gap-3">
          <div className="flex items-center gap-2 whitespace-nowrap rounded-2xl border border-slate-200 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-600">
            <Kbd className="min-w-[2.5rem]">{keyLabel(keymap.flip)}</Kbd> Lật thẻ <span className="text-slate-300">-</span>
            <Kbd>{keyLabel(keymap.speak)}</Kbd> Phát âm <span className="text-slate-300">-</span>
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
