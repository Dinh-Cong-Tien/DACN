/**
 * Từ điển Anh – Việt — /dictionary, /dictionary/:word (kiểu Cambridge + Study4)
 *   Ô tra: gợi ý khi đang gõ (↑ ↓ Enter), tra gần đây.
 *   Kết quả: khớp đúng / dạng gốc ("went" là dạng của go) / gõ sai ("Hiển thị kết quả cho phone · Có phải bạn muốn tìm…")
 *            / đang gõ dở (danh sách) / theo nghĩa tiếng Việt.
 *   Mục từ: ảnh minh hoạ, phiên âm + phát âm UK/US, nghĩa theo từ loại (CEFR, cấu trúc, ví dụ song ngữ),
 *           cách dùng, cụm từ đi kèm, lỗi hay gặp, mẹo thi + câu thật trong ngân hàng đề, họ từ, đồng / trái nghĩa, bộ từ vựng.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BookmarkCheck, BookmarkPlus, CheckCircle2, Clock, GraduationCap, Image as ImageIcon, Lightbulb, Loader2, Search, Sparkles, Volume2, X, XCircle } from 'lucide-react';
import type { DictDetail, DictExample, DictHit, DictSearchResult } from '@toeic-vstep/shared';
import { pushRecentLookup, recentLookups, useDictEntry, useDictSearch, useDictSuggest } from '@/shared/api/dictionary';
import { saveWord, useInvalidateSavedWords, useSavedWords } from '@/shared/api/vocabNotes';
import { apiUrl, errorMessage } from '@/shared/api/client';
import { Img } from '@/shared/components/media/Img';
import { useAuthStore } from '@/shared/stores/authStore';
import { toast } from '@/shared/stores/uiStore';
import { useDocumentTitle } from '@/shared/hooks';
import { cn } from '@/shared/utils';
import { speak } from '@/shared/utils/tts';
import { Skeleton } from '@/shared/components/ui';
import { PageHeader } from './shared/PageKit';

const POS_FULL: Record<string, string> = { n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'trạng từ', prep: 'giới từ', conj: 'liên từ', pron: 'đại từ', phrase: 'cụm từ', phr: 'cụm từ', interj: 'thán từ', det: 'hạn định từ' };
const posLabel = (p: string) => POS_FULL[p.toLowerCase()] ?? p;
/** Nghĩa tóm tắt: gộp nghĩa của các từ loại, bỏ trùng ("tiến hành, thực hiện; tiến hành" → "tiến hành, thực hiện") */
const viSummary = (senses: { defVi?: string }[], max: number) => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of senses)
    for (const part of (s.defVi ?? '').split(/[;,]\s*/)) {
      const p = part.trim();
      if (p && !seen.has(p.toLowerCase())) (seen.add(p.toLowerCase()), out.push(p));
    }
  return out.slice(0, max).join(', ');
};

const LEVEL_TONE: Record<string, string> = { A1: 'bg-emerald-50 text-emerald-700', A2: 'bg-emerald-50 text-emerald-700', B1: 'bg-sky-50 text-sky-700', B2: 'bg-sky-50 text-sky-700', C1: 'bg-violet-50 text-violet-700', C2: 'bg-violet-50 text-violet-700' };
const wordHref = (w: string) => `/dictionary/${encodeURIComponent(w.toLowerCase())}`;
const card = 'rounded-2xl border border-slate-200 bg-white';

/** Phát âm: file thật (Wiktionary) nếu có, không thì giọng đọc của trình duyệt theo giọng UK / US */
function play(text: string, accent: 'UK' | 'US', url?: string) {
  if (url) {
    const a = new Audio(url);
    a.play().catch(() => speak(text, { accent }));
  } else speak(text, { accent });
}

/** In đậm từ đang tra (và các dạng của nó) trong câu ví dụ */
const Highlight: React.FC<{ text: string; word: string }> = ({ text, word }) => {
  const stem = word.toLowerCase().replace(/(e|y)$/, '');
  if (stem.length < 2) return <>{text}</>;
  const re = new RegExp(`(\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*\\b)`, 'gi');
  return (
    <>
      {text.split(re).map((p, i) =>
        i % 2 ? (
          <strong key={i} className="font-semibold text-indigo-700">
            {p}
          </strong>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        )
      )}
    </>
  );
};

// ---------------------------------------------------------------- Ô tra từ

const SearchBox: React.FC<{ initial?: string; autoFocus?: boolean; onSubmit: (q: string) => void }> = ({ initial = '', autoFocus, onSubmit }) => {
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [debounced, setDebounced] = useState(q);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setQ(initial), [initial]);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 180);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const { data: sugg = [], isFetching } = useDictSuggest(open ? debounced : '');
  const recent = useMemo(() => (open && !q.trim() ? recentLookups().slice(0, 8) : []), [open, q]);
  const list: { word: string; sub?: string; pos?: string; recent?: boolean }[] = q.trim() ? sugg.map((s) => ({ word: s.word, sub: s.meaningVi, pos: s.pos })) : recent.map((w) => ({ word: w, recent: true }));
  const go = (w: string) => {
    if (!w.trim()) return;
    setOpen(false);
    setActive(-1);
    onSubmit(w.trim());
  };
  return (
    <div ref={box} className="relative w-full">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(active >= 0 && list[active] ? list[active].word : q);
        }}
        className="flex h-14 items-center gap-2 rounded-2xl border-2 border-slate-900 bg-white pl-4 pr-2 shadow-hard-sm focus-within:ring-4 focus-within:ring-indigo-600/15"
      >
        <Search className="h-5 w-5 shrink-0 text-slate-400" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(list.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((i) => Math.max(-1, i - 1));
            } else if (e.key === 'Escape') setOpen(false);
          }}
          autoFocus={autoFocus}
          placeholder="Nhập từ tiếng Anh hoặc nghĩa tiếng Việt… (gõ sai cũng không sao)"
          aria-label="Tra từ"
          role="combobox"
          aria-expanded={open && list.length > 0}
          aria-autocomplete="list"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        {isFetching && q.trim() && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" />}
        {q && (
          <button type="button" onClick={() => setQ('')} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Xoá">
            <X className="h-4 w-4" />
          </button>
        )}
        <button type="submit" className="h-10 shrink-0 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">
          Tra từ
        </button>
      </form>
      {open && list.length > 0 && (
        <ul role="listbox" className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {!q.trim() && <li className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Tra gần đây</li>}
          {list.map((s, i) => (
            <li key={s.word + i} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(s.word)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left', i === active ? 'bg-indigo-50' : 'hover:bg-slate-50')}
              >
                {s.recent ? <Clock className="h-4 w-4 shrink-0 text-slate-400" /> : <Search className="h-4 w-4 shrink-0 text-slate-300" />}
                <span className="font-semibold text-slate-900">{s.word}</span>
                {s.pos && <span className="text-xs italic text-slate-400">{s.pos}</span>}
                {s.sub && <span className="min-w-0 flex-1 truncate text-right text-sm text-slate-500" data-no-i18n>{s.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- Kết quả tìm kiếm

const HitList: React.FC<{ items: DictHit[] }> = ({ items }) => (
  <ul className="grid gap-3 sm:grid-cols-2">
    {items.map((h) => (
      <li key={h.word + h.pos}>
        <Link to={wordHref(h.word)} className={cn(card, 'flex items-center gap-3 p-3 transition hover:border-indigo-300 hover:shadow-sm')}>
          <Img key={h.imageUrl ?? h.word} src={h.imageUrl ? apiUrl(h.imageUrl) : undefined} wrapperClass="h-12 w-12 shrink-0 rounded-xl" fallbackClass="bg-indigo-50" fallback={<span className="absolute inset-0 flex items-center justify-center font-display text-lg font-bold text-indigo-700">{h.word[0]?.toUpperCase()}</span>} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="truncate font-semibold text-slate-900">{h.word}</span>
              {h.pos && <span className="text-xs italic text-slate-400">{h.pos}</span>}
              {h.ipa && <span className="hidden truncate font-mono text-xs text-indigo-600 sm:inline">{h.ipa}</span>}
            </span>
            <span className="block truncate text-sm text-slate-600" data-no-i18n={h.meaningVi ? '' : undefined}>{h.meaningVi || 'Xem nghĩa và cách dùng'}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
        </Link>
      </li>
    ))}
  </ul>
);

/** Dòng "Hiển thị kết quả cho …" / "Có phải bạn muốn tìm …" */
const Correction: React.FC<{ r: DictSearchResult }> = ({ r }) => {
  if (r.mode === 'lemma' && r.corrected)
    return (
      <p className="text-sm text-slate-600">
        <b className="text-slate-900">“{r.query}”</b> là một dạng của <Link to={wordHref(r.corrected)} className="font-semibold text-indigo-700 hover:underline">{r.corrected}</Link> — đang hiển thị từ gốc.
      </p>
    );
  if (r.mode === 'fuzzy' && r.corrected)
    return (
      <div className="space-y-1 text-sm text-slate-600">
        <p>
          Hiển thị kết quả cho <b className="text-indigo-700">{r.corrected}</b>. Không tìm thấy “{r.query}” trong từ điển.
        </p>
        {!!r.alternatives?.length && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            Có phải bạn muốn tìm:
            {r.alternatives.map((a) => (
              <Link key={a} to={wordHref(a)} className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-medium text-indigo-700 hover:border-indigo-300">
                {a}
              </Link>
            ))}
          </p>
        )}
      </div>
    );
  return null;
};

// ---------------------------------------------------------------- Mục từ

const ExampleRow: React.FC<{ ex: DictExample; word: string }> = ({ ex, word }) => (
  <li className="group flex items-start gap-2">
    <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
    <div className="min-w-0 flex-1">
      <p className="text-[15px] leading-relaxed text-slate-800">
        <Highlight text={ex.en} word={word} />
        <button type="button" onClick={() => speak(ex.en)} className="ml-1.5 inline-flex translate-y-0.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" aria-label="Đọc câu">
          <Volume2 className="h-4 w-4" />
        </button>
      </p>
      {ex.vi && <p className="text-sm text-slate-500" data-no-i18n>{ex.vi}</p>}
    </div>
  </li>
);

const Block: React.FC<{ icon: React.ElementType; title: string; children: React.ReactNode; tone?: 'amber' | 'indigo' | 'rose' }> = ({ icon: Icon, title, children, tone }) => (
  <section className={cn(card, 'p-5 md:p-6')}>
    <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-slate-900">
      <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl', tone === 'amber' ? 'bg-amber-50 text-amber-600' : tone === 'rose' ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600')}>
        <Icon className="h-4 w-4" />
      </span>
      {title}
    </h2>
    {children}
  </section>
);

const EntrySkeleton: React.FC = () => (
  <div className="space-y-4">
    <Skeleton className="h-40 w-full rounded-2xl" />
    <Skeleton className="h-56 w-full rounded-2xl" />
    <Skeleton className="h-32 w-full rounded-2xl" />
  </div>
);

const SaveButton: React.FC<{ d: DictDetail }> = ({ d }) => {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const { data: saved = [] } = useSavedWords();
  const invalidate = useInvalidateSavedWords();
  const [busy, setBusy] = useState(false);
  const isSaved = saved.some((s) => s.word.toLowerCase() === d.word.toLowerCase());
  return (
    <button
      type="button"
      disabled={busy || isSaved}
      onClick={() => {
        if (!user) return navigate(`/auth/login?next=${encodeURIComponent(wordHref(d.word))}`);
        setBusy(true);
        saveWord({ word: d.word, meaning: viSummary(d.senses, 3), sentence: d.senses[0]?.examples[0]?.en })
          .then(() => {
            invalidate();
            toast.success('Đã lưu vào sổ từ', 'Ôn lại trong Từ vựng → Từ đã lưu.');
          })
          .catch((e) => toast.error('Chưa lưu được', errorMessage(e)))
          .finally(() => setBusy(false));
      }}
      className={cn('inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition', isSaved ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700')}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isSaved ? <BookmarkCheck className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
      {isSaved ? 'Đã lưu' : 'Lưu từ'}
    </button>
  );
};

const Entry: React.FC<{ d: DictDetail }> = ({ d }) => {
  const levels = [...new Set(d.senses.map((s) => s.level).filter(Boolean))] as string[];
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        {/* Đầu mục: từ, phiên âm, phát âm, ảnh */}
        <header className={cn(card, 'overflow-hidden')}>
          <div className="flex flex-col gap-5 p-5 md:flex-row md:p-7">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words font-display text-4xl font-black tracking-tight text-slate-900 md:text-5xl">{d.word}</h1>
                {levels.map((l) => (
                  <span key={l} className={cn('rounded-md px-1.5 py-0.5 text-xs font-bold', LEVEL_TONE[l] ?? 'bg-slate-100 text-slate-600')} title="Trình độ CEFR">
                    {l}
                  </span>
                ))}
              </div>
              <p className="mt-1 text-sm italic text-slate-500">{[...new Set(d.senses.map((s) => posLabel(s.pos)))].join(' · ')}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(['UK', 'US'] as const).map((acc) => {
                  const ipa = acc === 'UK' ? (d.ipaUk ?? d.ipaUs) : (d.ipaUs ?? d.ipaUk);
                  return (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => play(d.word, acc, acc === 'UK' ? d.audioUk : d.audioUs)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm transition hover:border-indigo-300"
                      aria-label={`Phát âm giọng ${acc}`}
                    >
                      <span className="rounded-md bg-indigo-600 px-1.5 py-0.5 text-[11px] font-bold text-white">{acc}</span>
                      <Volume2 className="h-4 w-4 text-indigo-600" />
                      {ipa && <span className="font-mono text-slate-700">{ipa}</span>}
                    </button>
                  );
                })}
                <SaveButton d={d} />
              </div>
              {d.senses[0]?.defVi && <p className="mt-4 text-xl font-semibold leading-snug text-indigo-700" data-no-i18n>{viSummary(d.senses, 4)}</p>}
            </div>
            {d.image ? (
              <figure className="w-full shrink-0 md:w-64">
                <Img key={d.image.url} src={apiUrl(d.image.url)} alt={`Minh hoạ: ${d.word}`} ratio="4/3" wrapperClass="w-full rounded-xl border border-slate-200" fallbackClass="bg-gradient-to-br from-indigo-500 to-violet-500" fallback={<span aria-hidden className="absolute inset-0 flex items-center justify-center font-display text-6xl font-black text-white/90">{d.word[0]?.toUpperCase()}</span>} />
                {d.image.provider !== 'ORBI' && (
                  <figcaption className="mt-1 truncate text-[11px] text-slate-400">
                    Ảnh:{' '}
                    {d.image.sourceUrl ? (
                      <a href={d.image.sourceUrl} target="_blank" rel="noreferrer noopener" className="hover:underline">
                        {d.image.creator || 'nguồn'}
                      </a>
                    ) : (
                      d.image.creator
                    )}
                    {d.image.license && ` · ${d.image.license.replace(/^CC CC0/, 'CC0').replace(/^CC PDM.*/, 'Public Domain')}`}
                  </figcaption>
                )}
              </figure>
            ) : (
              d.enriching && (
                <div className="flex aspect-[4/3] w-full shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-xs text-slate-400 md:w-64">
                  <ImageIcon className="h-6 w-6" />
                  Đang tìm ảnh minh hoạ…
                </div>
              )
            )}
          </div>
          {d.enriching && (
            <p className="flex items-center gap-2 border-t border-slate-100 bg-indigo-50 px-5 py-2.5 text-sm text-indigo-700 md:px-7 dark:!bg-[#12352f] dark:!text-[#a7ecd6]">
              <Loader2 className="h-4 w-4 animate-spin" /> Đang soạn thêm cách dùng, ví dụ và hình ảnh cho từ này (lần đầu tra, khoảng 10–30 giây)…
            </p>
          )}
        </header>

        {/* Nghĩa theo từ loại */}
        {d.senses.map((s, i) => (
          <section key={s.pos + i} className={cn(card, 'p-5 md:p-6')}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-white">{posLabel(s.pos)}</span>
              {s.level && <span className={cn('rounded-md px-1.5 py-0.5 text-xs font-bold', LEVEL_TONE[s.level] ?? 'bg-slate-100 text-slate-600')}>{s.level}</span>}
            </div>
            {s.defVi && <p className="text-lg font-semibold text-slate-900" data-no-i18n>{s.defVi}</p>}
            {s.defEn && <p className="mt-0.5 text-[15px] text-slate-600">{s.defEn}</p>}
            {!!s.patterns?.length && (
              <div className="mt-3 flex flex-wrap gap-2">
                {s.patterns.map((p) => (
                  <code key={p} className="rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-1 font-mono text-[13px] text-indigo-800 dark:!border-[#2b6e60] dark:!bg-[#12352f] dark:!text-[#a7ecd6]">
                    {p}
                  </code>
                ))}
              </div>
            )}
            {!!s.examples.length && (
              <ul className="mt-4 space-y-2.5 border-l-2 border-slate-100 pl-3">
                {s.examples.map((ex) => (
                  <ExampleRow key={ex.en} ex={ex} word={d.word} />
                ))}
              </ul>
            )}
          </section>
        ))}

        {d.enriching && !d.usage && (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        )}

        {d.usage && (
          <Block icon={Lightbulb} title="Cách dùng" tone="amber">
            <p className="leading-relaxed text-slate-700" data-no-i18n>{d.usage}</p>
          </Block>
        )}

        {!!d.collocations?.length && (
          <Block icon={Sparkles} title="Cụm từ thường gặp">
            <ul className="grid gap-2 sm:grid-cols-2">
              {d.collocations.map((c) => (
                <li key={c.phrase} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                  <span className="font-medium text-slate-900">
                    <Highlight text={c.phrase} word={d.word} />
                  </span>
                  <span className="text-right text-sm text-slate-500" data-no-i18n>{c.vi}</span>
                </li>
              ))}
            </ul>
          </Block>
        )}

        {!!d.mistakes?.length && (
          <Block icon={AlertTriangle} title="Lỗi thường gặp" tone="rose">
            <ul className="space-y-3">
              {d.mistakes.map((m) => (
                <li key={m.wrong} className="rounded-xl bg-slate-50 p-3" data-no-i18n>
                  <p className="flex items-start gap-2 text-slate-500">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                    <span className="line-through decoration-rose-400">{m.wrong}</span>
                  </p>
                  <p className="mt-1 flex items-start gap-2 font-medium text-slate-900">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    {m.right}
                  </p>
                  <p className="ml-6 mt-1 text-sm text-slate-600">{m.note}</p>
                </li>
              ))}
            </ul>
          </Block>
        )}

        {(d.examTip || !!d.examSentences?.length) && (
          <Block icon={GraduationCap} title="Trong đề TOEIC / VSTEP">
            {d.examTip && <p className="leading-relaxed text-slate-700" data-no-i18n>{d.examTip}</p>}
            {!!d.examSentences?.length && (
              <>
                <p className={cn('text-xs font-semibold uppercase tracking-wider text-slate-400', d.examTip && 'mt-4')}>Câu thật trong ngân hàng đề</p>
                <ul className="mt-2 space-y-2">
                  {d.examSentences.map((s) => (
                    <li key={s.en} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                      <p className="text-[15px] leading-relaxed text-slate-800">
                        <Highlight text={s.en} word={d.word} />
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-400">{s.source}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Block>
        )}
      </div>

      {/* Cột phải: họ từ, đồng / trái nghĩa, bộ từ vựng */}
      <aside className="space-y-5">
        {!!d.wordFamily?.length && (
          <section className={cn(card, 'p-5')}>
            <h2 className="mb-3 font-display font-bold text-slate-900">Họ từ</h2>
            <ul className="divide-y divide-slate-100">
              {d.wordFamily.map((f) => (
                <li key={f.word + f.pos} className="flex items-baseline justify-between gap-3 py-2">
                  <Link to={wordHref(f.word)} className="font-semibold text-indigo-700 hover:underline">
                    {f.word}
                  </Link>
                  <span className="text-right text-sm text-slate-500">
                    <i className="text-slate-400">{f.pos}</i> · <span data-no-i18n>{f.vi}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {(!!d.synonyms?.length || !!d.antonyms?.length) && (
          <section className={cn(card, 'space-y-4 p-5')}>
            {[
              ['Đồng nghĩa', d.synonyms],
              ['Trái nghĩa', d.antonyms],
            ].map(([label, list]) =>
              (list as string[] | undefined)?.length ? (
                <div key={label as string}>
                  <h2 className="mb-2 font-display font-bold text-slate-900">{label as string}</h2>
                  <div className="flex flex-wrap gap-2">
                    {(list as string[]).map((w) => (
                      <Link key={w} to={wordHref(w)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-700 hover:border-indigo-300 hover:text-indigo-700">
                        {w}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null
            )}
          </section>
        )}
        {!!d.topics?.length && (
          <section className={cn(card, 'p-5')}>
            <h2 className="mb-1 font-display font-bold text-slate-900">Có trong bộ từ vựng</h2>
            <p className="mb-3 text-sm text-slate-500">Học tiếp bằng flashcard cùng chủ đề.</p>
            <ul className="space-y-1.5">
              {d.topics.slice(0, 5).map((t) => (
                <li key={t.slug}>
                  <Link to={`/app/vocabulary/flashcards/${t.slug}`} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-700">
                    {t.name}
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="px-1 text-[11px] leading-relaxed text-slate-400">
          Nghĩa và ví dụ gốc do OrbiLingo biên soạn; phần cách dùng, cụm từ, lỗi hay gặp được soạn với hỗ trợ AI và kiểm duyệt tự động. Định nghĩa tiếng Anh, phát âm tham khảo Wiktionary (CC BY-SA).
        </p>
      </aside>
    </div>
  );
};

// ---------------------------------------------------------------- Trang

export const DictionaryPage: React.FC = () => {
  const { word: raw } = useParams();
  const q = raw ? decodeURIComponent(raw) : '';
  const navigate = useNavigate();
  useDocumentTitle(q ? `${q} — nghĩa, cách dùng, ví dụ | Từ điển` : 'Từ điển Anh – Việt');
  const search = useDictSearch(q);
  const r = search.data;
  const target = r && (r.mode === 'exact' || r.mode === 'lemma' || r.mode === 'fuzzy') && r.items.length ? (r.corrected ?? r.items[0].word) : undefined;
  const entry = useDictEntry(target);
  useEffect(() => {
    if (target) pushRecentLookup(target.toLowerCase());
  }, [target]);
  const submit = (w: string) => navigate(wordHref(w));
  const recent = useMemo(() => (q ? [] : recentLookups()), [q]);

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Từ điển', to: q ? '/dictionary' : undefined }, ...(q ? [{ label: q }] : [])]}
        eyebrow="Từ điển Anh – Việt"
        title={q ? 'Tra từ' : 'Từ điển cho người luyện TOEIC & VSTEP'}
        lead={q ? undefined : 'Nghĩa theo từ loại, phát âm UK/US, ví dụ song ngữ, hình ảnh, cách dùng, cụm từ và lỗi hay gặp — kèm câu thật trong đề thi. Gõ sai chính tả hay gõ tiếng Việt đều tra được.'}
        aside={undefined}
      />
      <div className="relative bg-page">
        <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
          <div data-tour="dict-search" className="-mt-4 mb-6 max-w-3xl">
            <SearchBox initial={q} autoFocus={!q} onSubmit={submit} />
          </div>

          {!q && (
            <div className="space-y-6">
              {!!recent.length && (
                <section>
                  <h2 className="mb-2 text-sm font-semibold text-slate-500">Bạn tra gần đây</h2>
                  <div className="flex flex-wrap gap-2">
                    {recent.map((w) => (
                      <Link key={w} to={wordHref(w)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700">
                        {w}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              <section data-tour="dict-try">
                <h2 className="mb-2 text-sm font-semibold text-slate-500">Thử tra</h2>
                <div className="flex flex-wrap gap-2">
                  {['accomplish', 'warehouse', 'recieve', 'went', 'thành tựu', 'look forward to', 'enviroment', 'reimburse'].map((w) => (
                    <Link key={w} to={wordHref(w)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-700 hover:border-indigo-300 hover:text-indigo-700">
                      {w}
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          )}

          {q && search.isLoading && <EntrySkeleton />}
          {q && search.isError && <p className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{errorMessage(search.error)}</p>}

          {r && (
            <div className="space-y-5">
              <Correction r={r} />
              {target ? (
                entry.isLoading ? (
                  <EntrySkeleton />
                ) : entry.data ? (
                  <Entry d={entry.data} />
                ) : (
                  <p className="text-sm text-rose-700">{entry.isError ? errorMessage(entry.error) : 'Không mở được mục từ.'}</p>
                )
              ) : r.mode === 'prefix' || r.mode === 'vi' ? (
                <>
                  <p className="text-sm text-slate-600">{r.mode === 'vi' ? <>Từ tiếng Anh có nghĩa “<b className="text-slate-900">{r.query}</b>”:</> : <>Các từ bắt đầu bằng “<b className="text-slate-900">{r.query}</b>”:</>}</p>
                  <HitList items={r.items} />
                </>
              ) : (
                <div className={cn(card, 'p-8 text-center')}>
                  <p className="font-display text-xl font-bold text-slate-900">Không tìm thấy “{r.query}”</p>
                  <p className="mt-2 text-sm text-slate-600">Kiểm tra lại chính tả, thử dạng gốc của từ (vd “go” thay cho “went”) hoặc gõ nghĩa tiếng Việt.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default DictionaryPage;
