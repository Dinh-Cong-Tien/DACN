/**
 * Engine luyện từ vựng ngoài flashcard (dùng chung mọi bộ từ):
 *   - quiz:   trắc nghiệm 4 lựa chọn, xen kẽ hai chiều (từ → nghĩa, nghĩa → từ); đáp án nhiễu lấy trong cùng bộ, ưu tiên cùng từ loại
 *   - typing: cho nghĩa + phiên âm + câu ví dụ (che từ) → gõ lại từ; mỗi lần bấm Gợi ý mở thêm 1 chữ cái
 *   - listen: nghe phát âm (giọng máy US/UK) → gõ lại từ
 * Chấm lịch ôn (FSRS) ở lần trả lời đầu của mỗi từ: đúng ngay = 4, đúng nhờ gợi ý / sai 1 chữ = 3, sai = 1.
 * Từ trả lời sai hoặc phải dùng gợi ý được hỏi lại ở cuối lượt (tới khi tự làm đúng) để nhớ ngay trong buổi học.
 * Phím: 1–4 chọn đáp án · Enter kiểm tra / câu tiếp · R (ngoài ô gõ) hoặc Ctrl + Space phát âm.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Lightbulb, RotateCcw, Volume2, X } from 'lucide-react';
import type { VocabWord } from '@/shared/types';
import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/utils';
import { speak } from '@/shared/utils/tts';
import { useVoiceStore } from '@/shared/stores/voiceStore';
import { VoiceSettings } from '../vocab-flashcard/VoiceSettings';

export type VocabQuizMode = 'quiz' | 'typing' | 'listen';
export interface VocabQuizStats {
  total: number;
  /** đúng ngay lần đầu */
  firstTry: number;
  /** số từ phải hỏi lại */
  retried: number;
}
interface Props {
  mode: VocabQuizMode;
  /** từ cần luyện trong lượt */
  cards: VocabWord[];
  /** cả bộ từ (lấy đáp án nhiễu) */
  pool: VocabWord[];
  /** lần trả lời đầu của mỗi từ → chất lượng 1 / 3 / 4 (Quên / Khó / Nhớ) */
  onAnswer?: (card: VocabWord, quality: number) => void;
  onComplete: (s: VocabQuizStats) => void;
}

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' -]/g, '').replace(/\s+/g, ' ').trim();
/** Khoảng cách sửa chữ (Levenshtein) — sai đúng 1 chữ với từ dài ≥ 5 chữ cái vẫn tính gần đúng */
function edits(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** Che từ trong câu ví dụ (kể cả dạng chia: -s, -ed, -ing) */
const blankOut = (example: string, word: string) => {
  const stem = word.trim().replace(/e$/, '');
  if (!stem) return example;
  const re = new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*\\b`, 'gi');
  return example.replace(re, (m) => '_'.repeat(Math.max(3, m.length)));
};
const say = (text: string, accent?: 'US' | 'UK') => speak(text, { accent });

type Q = { card: VocabWord; dir: 'word2meaning' | 'meaning2word'; options: VocabWord[]; retry: boolean };

export const VocabQuizEngine: React.FC<Props> = ({ mode, cards, pool, onAnswer, onComplete }) => {
  /** Câu hỏi của lượt: chiều trắc nghiệm xen kẽ, đáp án nhiễu cùng từ loại nếu đủ */
  const build = (c: VocabWord, i: number, retry = false): Q => {
    const others = pool.filter((w) => w.id !== c.id && norm(w.word) !== norm(c.word) && w.meaningVi !== c.meaningVi);
    const samePos = shuffle(others.filter((w) => w.pos && w.pos === c.pos));
    const distract = [...samePos, ...shuffle(others.filter((w) => !samePos.includes(w)))].slice(0, 3);
    return { card: c, dir: i % 2 ? 'meaning2word' : 'word2meaning', options: shuffle([c, ...distract]), retry };
  };
  const [queue, setQueue] = useState<Q[]>(() => cards.map((c, i) => build(c, i)));
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<null | 'ok' | 'near' | 'wrong'>(null);
  /** số chữ cái đã mở bằng Gợi ý (0 = chưa dùng) */
  const [hint, setHint] = useState(0);
  const answered = useRef(new Set<string>());
  const stats = useRef({ firstTry: 0, retried: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const q = queue[pos];
  const done = pos >= queue.length;

  useEffect(() => {
    setPicked(null);
    setTyped('');
    setVerdict(null);
    setHint(0);
    if (!q) return;
    const v = useVoiceStore.getState();
    if (mode === 'listen' ? !v.onlyOnKey : mode === 'quiz' && q.dir === 'word2meaning' && v.autoRead && !v.onlyOnKey) setTimeout(() => say(q.card.word), 250);
    if (mode !== 'quiz') setTimeout(() => inputRef.current?.focus(), 60);
  }, [pos, q?.card.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (done) onComplete({ total: cards.length, ...stats.current });
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const grade = (v: 'ok' | 'near' | 'wrong') => {
    setVerdict(v);
    const c = q.card;
    if (!answered.current.has(c.id)) {
      answered.current.add(c.id);
      onAnswer?.(c, v === 'ok' && !hint ? 4 : v === 'wrong' ? 1 : 3);
      if (v === 'ok' && !hint) stats.current.firstTry += 1;
    }
    if (v === 'wrong' || hint > 0) {
      // sai hoặc phải nhờ gợi ý → hỏi lại cuối lượt
      stats.current.retried += q.retry ? 0 : 1;
      setQueue((qs) => [...qs, build(c, qs.length, true)]);
    }
    if (mode !== 'quiz' || q.dir === 'meaning2word') say(c.word);
  };
  const choose = (o: VocabWord) => {
    if (verdict) return;
    setPicked(o.id);
    grade(o.id === q.card.id ? 'ok' : 'wrong');
  };
  const checkTyped = () => {
    if (verdict || !typed.trim()) return;
    const a = norm(typed);
    const b = norm(q.card.word);
    grade(a === b ? 'ok' : b.length >= 5 && edits(a, b) === 1 ? 'near' : 'wrong');
  };
  const next = () => setPos((p) => p + 1);

  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
      // R / Ctrl+Space phát âm — không đọc trước khi trả lời nếu đề là nghĩa (lộ đáp án), trừ chế độ nghe
      const canSay = verdict || mode === 'listen' || (mode === 'quiz' && q.dir === 'word2meaning');
      if (((e.ctrlKey || e.metaKey) && e.key === ' ') || (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'r')) {
        e.preventDefault();
        if (canSay) say(q.card.word);
        return;
      }
      if (e.key === 'Enter') {
        if (verdict) {
          e.preventDefault();
          next();
        } else if (mode !== 'quiz') {
          e.preventDefault();
          checkTyped();
        }
        return;
      }
      if (mode === 'quiz' && !verdict && ['1', '2', '3', '4'].includes(e.key)) {
        const o = q.options[Number(e.key) - 1];
        if (o) choose(o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const total = cards.length;
  const progress = useMemo(() => Math.min(100, Math.round((answered.current.size / Math.max(1, total)) * 100)), [pos, verdict, total]); // eslint-disable-line react-hooks/exhaustive-deps
  if (done || !q) return null;
  const c = q.card;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="relative z-20 flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>
          {q.retry ? 'Hỏi lại' : `Từ ${Math.min(answered.current.size + (verdict ? 0 : 1), total)}/${total}`}
          {queue.length > total && (() => {
            const rest = queue.slice(pos + 1);
            const wrong = rest.filter((x) => x.retry).length;
            return (
              <span className="ml-2 text-amber-600">
                · {rest.length - wrong} câu còn lại{wrong > 0 && <span className="text-rose-600"> + {wrong} câu sai cần làm lại</span>}
              </span>
            );
          })()}
        </span>
        <span className="flex items-center gap-3">
          <span className="tabular-nums">{stats.current.firstTry} đúng ngay</span>
          <VoiceSettings />
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-500/15">
        <div className="h-full rounded-full bg-indigo-500 transition-[width]" style={{ width: `${progress}%` }} />
      </div>

      <section className="rounded-3xl border-2 border-slate-900 bg-white p-6 shadow-hard">
        {/* Đề */}
        {mode === 'quiz' && q.dir === 'word2meaning' && (
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Chọn nghĩa đúng</p>
            <p className="mt-2 font-display text-4xl font-black tracking-tight text-slate-900">{c.word}</p>
            <p className="mt-1 font-mono text-indigo-600">
              {c.ipa} <span className="ml-1 text-xs italic text-slate-400">{c.pos}</span>
              <button type="button" onClick={() => say(c.word)} className="ml-2 align-middle text-slate-400 hover:text-indigo-600" aria-label="Nghe (phím R)" title="Nghe (phím R)">
                <Volume2 className="inline h-4 w-4" />
              </button>
            </p>
          </div>
        )}
        {mode === 'quiz' && q.dir === 'meaning2word' && (
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Chọn từ tiếng Anh</p>
            <p className="mt-2 font-display text-3xl font-black text-slate-900">{c.meaningVi}</p>
            {c.pos && <p className="mt-1 text-xs italic text-slate-400">{c.pos}</p>}
          </div>
        )}
        {mode === 'typing' && (
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Gõ từ tiếng Anh</p>
            <p className="mt-2 font-display text-3xl font-black text-slate-900">{c.meaningVi}</p>
            <p className="mt-1 font-mono text-indigo-600">
              {c.ipa} <span className="ml-1 text-xs italic text-slate-400">{c.pos}</span>
            </p>
            {c.example && <p className="mt-3 text-sm italic text-slate-500">“{blankOut(c.example, c.word)}”</p>}
          </div>
        )}
        {mode === 'listen' && (
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Nghe và gõ lại từ</p>
            <div className="mt-3 flex justify-center gap-2">
              {(['US', 'UK'] as const).map((a) => (
                <button key={a} type="button" onClick={() => say(c.word, a)} className="flex h-12 items-center gap-2 rounded-full border-2 border-slate-900 bg-indigo-600 px-5 font-bold text-white shadow-hard-sm transition hover:-translate-y-0.5">
                  <Volume2 className="h-5 w-5" /> {a}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-400">Ctrl + Space để nghe lại</p>
            {verdict && <p className="mt-2 text-sm text-slate-600">Nghĩa: {c.meaningVi}</p>}
          </div>
        )}

        {/* Trả lời */}
        {mode === 'quiz' ? (
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {q.options.map((o, i) => {
              const right = verdict && o.id === c.id;
              const wrong = verdict && picked === o.id && o.id !== c.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => choose(o)}
                  disabled={!!verdict}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-[15px] font-semibold transition-colors',
                    right ? 'border-emerald-500 bg-emerald-500/10 text-emerald-800' : wrong ? 'border-rose-500 bg-rose-500/10 text-rose-700' : 'border-slate-200 text-slate-800 hover:border-slate-900',
                    verdict && !right && !wrong && 'opacity-60'
                  )}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-500/10 text-xs text-slate-500">{i + 1}</span>
                  <span className="min-w-0 flex-1">{q.dir === 'word2meaning' ? o.meaningVi : o.word}</span>
                  {right && <Check className="h-4 w-4" />}
                  {wrong && <X className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-6">
            {hint > 0 && !verdict && (
              <p className="mb-2 text-center font-mono text-lg tracking-[0.3em] text-slate-500">
                {c.word
                  .split('')
                  .map((ch, i) => (i < hint || ch === ' ' || ch === '-' ? ch : '_'))
                  .join('')}
              </p>
            )}
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={!!verdict}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Gõ từ rồi nhấn Enter"
              className={cn(
                'h-14 w-full rounded-xl border-2 bg-white px-4 text-center text-2xl font-bold tracking-wide text-slate-900 outline-none',
                verdict === 'ok' ? 'border-emerald-500' : verdict === 'near' ? 'border-amber-500' : verdict === 'wrong' ? 'border-rose-500' : 'border-slate-300 focus:border-indigo-500'
              )}
            />
          </div>
        )}

        {/* Kết quả */}
        {verdict && (
          <div className={cn('mt-5 rounded-xl px-4 py-3 text-sm', verdict === 'ok' ? 'bg-emerald-500/10 text-emerald-800' : verdict === 'near' ? 'bg-amber-500/10 text-amber-800' : 'bg-rose-500/10 text-rose-800')}>
            <p className="font-bold">
              {verdict === 'ok' ? 'Chính xác!' : verdict === 'near' ? 'Gần đúng — sai 1 chữ cái' : 'Chưa đúng — từ này sẽ được hỏi lại cuối lượt'}
              {verdict !== 'wrong' && hint > 0 && <span className="font-semibold text-amber-700"> · đã dùng gợi ý nên sẽ được hỏi lại cuối lượt</span>}
            </p>
            <p className="mt-1 text-slate-700">
              <b className="text-slate-900">{c.word}</b> <span className="font-mono text-indigo-600">{c.ipa}</span> — {c.meaningVi}
            </p>
            {c.example && <p className="mt-1 italic text-slate-600">“{c.example}”</p>}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-2">
          {mode !== 'quiz' && !verdict ? (
            <Button variant="ghost" size="sm" leftIcon={<Lightbulb className="h-4 w-4" />} onClick={() => { setHint((h) => Math.min(c.word.length - 1, h + 1)); inputRef.current?.focus(); }} disabled={hint >= c.word.length - 1}>
              {hint ? `Gợi ý thêm 1 chữ (${hint}/${c.word.length})` : 'Gợi ý'}
            </Button>
          ) : (
            <span className="text-[11px] text-slate-400">{mode === 'quiz' ? 'Phím 1–4 chọn đáp án · R phát âm · Enter câu tiếp' : 'R phát âm · Enter câu tiếp'}</span>
          )}
          {verdict ? (
            <Button rightIcon={<ArrowRight className="h-4 w-4" />} onClick={next}>
              {pos + 1 >= queue.length ? 'Xem kết quả' : 'Câu tiếp'}
            </Button>
          ) : mode !== 'quiz' ? (
            <Button leftIcon={<Check className="h-4 w-4" />} onClick={checkTyped} disabled={!typed.trim()}>
              Kiểm tra
            </Button>
          ) : null}
        </div>
      </section>
    </div>
  );
};

/** Màn tổng kết lượt luyện */
export const VocabQuizSummary: React.FC<{ s: VocabQuizStats; onAgain: () => void; extra?: React.ReactNode }> = ({ s, onAgain, extra }) => (
  <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center">
    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
      <CheckCircle2 className="h-7 w-7" />
    </span>
    <h3 className="mt-3 font-display text-2xl font-bold text-slate-900">Xong lượt luyện!</h3>
    <p className="mt-1 text-sm text-slate-500">
      Đúng ngay {s.firstTry}/{s.total} từ{s.retried ? ` · ${s.retried} từ đã được hỏi lại tới khi đúng` : ''}. Kết quả đã cập nhật vào lịch ôn ngắt quãng.
    </p>
    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
      <Button variant="outline" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={onAgain}>
        Luyện lượt mới
      </Button>
      {extra}
    </div>
  </div>
);
