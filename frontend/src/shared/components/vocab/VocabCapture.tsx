/**
 * Ghi chú từ vựng khi xem lại bài: bôi đen một từ / cụm từ (≤ 6 từ) trong vùng bọc → nhấn H.
 *   - Lưu nhanh: có trong từ điển → lưu ngay vào sổ từ (kèm câu chứa từ) + tô sáng; chưa có → mở cửa sổ xác nhận để nhập nghĩa.
 *   - Xác nhận: mở cửa sổ hiện cụm từ, nghĩa, câu ví dụ → Enter lưu / Esc huỷ.
 *   Shift + H luôn mở cửa sổ xác nhận. Từ đã lưu được tô sáng trong toàn vùng (CSS Custom Highlight API — không đổi DOM của React).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookmarkPlus, Check, Highlighter, Keyboard, Trash2, X } from 'lucide-react';
import { cn } from '@/shared/utils';
import { Button } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { lookupWord, removeWord, saveWord, useInvalidateSavedWords, useSavedWords, type DictEntry, type SavedWord } from '@/shared/api/vocabNotes';
import './VocabCapture.css';

export type VocabMode = 'quick' | 'confirm';
const MODE_KEY = 'orbi-vocab-mode';
const readMode = (): VocabMode => {
  try {
    return localStorage.getItem(MODE_KEY) === 'confirm' ? 'confirm' : 'quick';
  } catch {
    return 'quick';
  }
};

type Pick = { text: string; sentence: string; x: number; y: number };

/** Câu chứa vùng bôi đen */
const sentenceAround = (full: string, start: number, end: number) => {
  const before = Math.max(full.lastIndexOf('.', start - 1), full.lastIndexOf('?', start - 1), full.lastIndexOf('!', start - 1), full.lastIndexOf('\n', start - 1)) + 1;
  const ends = ['.', '?', '!', '\n'].map((c) => full.indexOf(c, end)).filter((i) => i >= 0);
  return full.slice(before, ends.length ? Math.min(...ends) + 1 : full.length).replace(/\s+/g, ' ').trim().slice(0, 300);
};

const normalize = (raw: string) =>
  raw
    .replace(/[’]/g, "'")
    .replace(/[^A-Za-z' -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '');

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Tô sáng từ đã lưu trong vùng: dạng gốc + đuôi s/es/ed/ing; CSS.highlights (trình duyệt cũ: bỏ qua) */
function useSavedHighlight(ref: React.RefObject<HTMLElement>, words: SavedWord[] | undefined) {
  useEffect(() => {
    const el = ref.current;
    const reg = (globalThis as unknown as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
    const HL = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
    if (!el || !reg || !HL || !words?.length) {
      reg?.delete('orbi-vocab');
      return;
    }
    const heads = [...new Set(words.map((w) => w.word.toLowerCase().trim()).filter((w) => w.length > 1))].sort((a, b) => b.length - a.length);
    const re = new RegExp(`\\b(?:${heads.map((h) => escapeRe(h).replace(/ /g, '\\s+') + (h.includes(' ') ? '' : "(?:s|es|ed|d|ing)?")).join('|')})\\b`, 'gi');
    let raf = 0;
    const paint = () => {
      const ranges: Range[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest('input,textarea,[data-vocab-skip]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = n.textContent ?? '';
        if (t.length < 2) continue;
        re.lastIndex = 0;
        for (let m = re.exec(t); m; m = re.exec(t)) {
          const r = document.createRange();
          r.setStart(n, m.index);
          r.setEnd(n, m.index + m[0].length);
          ranges.push(r);
        }
      }
      reg.set('orbi-vocab', new HL(...ranges));
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(paint);
    };
    paint();
    const mo = new MutationObserver(schedule);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
      reg.delete('orbi-vocab');
    };
  }, [ref, words]);
}

/** Cửa sổ xác nhận lưu: cụm từ + nghĩa + câu ví dụ */
const ConfirmWindow: React.FC<{ pick: Pick; saved?: SavedWord; onClose: () => void; onDone: () => void }> = ({ pick, saved, onClose, onDone }) => {
  const [entry, setEntry] = useState<DictEntry | null | undefined>(undefined);
  const [meaning, setMeaning] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    lookupWord(pick.text).then((e) => alive && setEntry(e));
    return () => {
      alive = false;
    };
  }, [pick.text]);
  const canSave = entry !== undefined && (!!entry || !!meaning.trim()) && !busy;
  const save = useCallback(() => {
    if (!canSave) return;
    setBusy(true);
    saveWord({ word: entry?.word ?? pick.text, sentence: pick.sentence, meaning: entry ? undefined : meaning.trim() })
      .then((w) => {
        toast.success('Đã lưu vào sổ từ', `"${w.word}": ${w.meaning}`);
        onDone();
      })
      .catch((e) => toast.error('Chưa lưu được', errorMessage(e)))
      .finally(() => setBusy(false));
  }, [canSave, entry, meaning, pick, onDone]);
  const unsave = () => {
    if (!saved) return;
    setBusy(true);
    removeWord(saved.wordId)
      .then(() => {
        toast.info('Đã bỏ tô sáng', `"${saved.word}" vẫn còn trong lịch ôn từ vựng.`);
        onDone();
      })
      .catch((e) => toast.error('Chưa bỏ được', errorMessage(e)))
      .finally(() => setBusy(false));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Enter' && !saved) {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, save, saved]);
  const idx = pick.sentence.toLowerCase().indexOf(pick.text.toLowerCase());
  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-start justify-center bg-slate-900/30 p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Lưu "${pick.text}"`} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-fade-up">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{pick.text.includes(' ') ? 'Cụm từ' : 'Từ'} bạn chọn</p>
            <p className="mt-0.5 break-words text-2xl font-bold leading-tight text-slate-900">{pick.text}</p>
            {entry && (entry.ipa || entry.pos) && (
              <p className="mt-1 text-sm text-slate-500">
                {entry.ipa} {entry.pos && <i>· {entry.pos}</i>}
                {entry.word.toLowerCase() !== pick.text.toLowerCase() && <span> · dạng gốc: <b className="text-slate-700">{entry.word}</b></span>}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Đóng">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 rounded-xl bg-slate-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Nghĩa</p>
          {entry === undefined ? (
            <p className="mt-1 text-sm text-slate-500">Đang tra từ điển…</p>
          ) : entry ? (
            <>
              <p className="mt-1 text-base font-semibold text-slate-900">{entry.meaningVi}</p>
              {entry.meaningEn && <p className="text-xs text-slate-500">{entry.meaningEn}</p>}
            </>
          ) : (
            <input autoFocus value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="Chưa có trong từ điển — nhập nghĩa để lưu" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-400" />
          )}
        </div>
        {pick.sentence && (
          <p className="mt-3 border-l-2 border-indigo-300 pl-3 text-sm italic leading-relaxed text-slate-600">
            {idx >= 0 ? (
              <>
                {pick.sentence.slice(0, idx)}
                <b className="not-italic text-slate-900">{pick.sentence.slice(idx, idx + pick.text.length)}</b>
                {pick.sentence.slice(idx + pick.text.length)}
              </>
            ) : (
              pick.sentence
            )}
          </p>
        )}
        <div className="mt-5 flex items-center justify-between gap-2">
          {saved ? (
            <Button size="sm" variant="ghost" leftIcon={<Trash2 className="h-4 w-4" />} onClick={unsave} loading={busy}>
              Bỏ tô sáng
            </Button>
          ) : (
            <span className="text-[11px] text-slate-400">
              <kbd className="vocab-kbd">Enter</kbd> lưu · <kbd className="vocab-kbd">Esc</kbd> huỷ
            </span>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={onClose}>
              {saved ? 'Đóng' : 'Huỷ'}
            </Button>
            {!saved && (
              <Button size="sm" leftIcon={<BookmarkPlus className="h-4 w-4" />} disabled={!canSave} loading={busy} onClick={save}>
                Lưu vào sổ từ
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

/** Thanh chọn chế độ ghi chú + hướng dẫn phím tắt */
export const VocabModeBar: React.FC<{ mode: VocabMode; onChange: (m: VocabMode) => void; count?: number; className?: string }> = ({ mode, onChange, count, className }) => (
  <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600', className)} data-vocab-skip>
    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
      <Highlighter className="h-4 w-4 text-amber-500" /> Ghi chú từ vựng
    </span>
    <div role="radiogroup" aria-label="Chế độ ghi chú" className="inline-flex rounded-lg border border-slate-200 p-0.5">
      {(
        [
          ['quick', 'Lưu nhanh'],
          ['confirm', 'Xác nhận trước khi lưu'],
        ] as const
      ).map(([k, label]) => (
        <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => onChange(k)} className={cn('rounded-md px-2.5 py-1 font-semibold transition-colors', mode === k ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')}>
          {label}
        </button>
      ))}
    </div>
    <span className="inline-flex items-center gap-1.5 text-slate-500">
      <Keyboard className="h-3.5 w-3.5" /> Bôi đen từ / cụm từ rồi nhấn <kbd className="vocab-kbd">H</kbd>
      <span className="max-sm:hidden">
        · <kbd className="vocab-kbd">Shift</kbd>+<kbd className="vocab-kbd">H</kbd> mở cửa sổ xác nhận
      </span>
    </span>
    {count !== undefined && count > 0 && <span className="ml-auto inline-flex items-center gap-1 text-slate-500"><span className="vocab-swatch" /> {count} từ đã lưu được tô sáng</span>}
  </div>
);

export const VocabCapture: React.FC<{ children: React.ReactNode; className?: string; bar?: boolean; barClassName?: string }> = ({ children, className, bar = true, barClassName }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setModeState] = useState<VocabMode>(readMode);
  const [pick, setPick] = useState<Pick | null>(null);
  const [confirm, setConfirm] = useState<Pick | null>(null);
  const { data: saved } = useSavedWords();
  const invalidate = useInvalidateSavedWords();
  useSavedHighlight(ref, saved);

  const setMode = (m: VocabMode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* chế độ chỉ giữ trong phiên */
    }
  };

  // Theo dõi vùng bôi đen trong vùng bọc
  useEffect(() => {
    const onSel = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount || !ref.current) return setPick(null);
      const range = sel.getRangeAt(0);
      if (!ref.current.contains(range.commonAncestorContainer)) return setPick(null);
      const text = normalize(sel.toString());
      if (!text || text.length < 2 || text.length > 60 || text.split(' ').length > 6 || !/[a-z]/i.test(text)) return setPick(null);
      const node = range.startContainer;
      const host = (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element))?.closest('p,li,div,button,span') ?? node.parentElement;
      const full = host?.textContent ?? '';
      const start = full.indexOf(sel.toString());
      const rect = range.getBoundingClientRect();
      setPick({ text, sentence: start >= 0 ? sentenceAround(full, start, start + sel.toString().length) : '', x: rect.left + rect.width / 2, y: rect.top });
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []);

  const findSaved = (text: string) => saved?.find((w) => w.word.toLowerCase() === text.toLowerCase());

  const act = useCallback(
    async (p: Pick, forceConfirm: boolean) => {
      window.getSelection()?.removeAllRanges();
      setPick(null);
      if (forceConfirm || mode === 'confirm' || findSaved(p.text)) return setConfirm(p);
      const entry = await lookupWord(p.text);
      if (!entry) {
        toast.info('Chưa có trong từ điển', `Nhập nghĩa của "${p.text}" để lưu.`);
        return setConfirm(p);
      }
      saveWord({ word: entry.word, sentence: p.sentence })
        .then((w) => {
          toast.success(`Đã lưu "${w.word}"`, w.meaning);
          invalidate();
        })
        .catch((e) => toast.error('Chưa lưu được', errorMessage(e)));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, saved]
  );

  // Phím tắt H / Shift+H khi đang bôi đen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!pick || confirm || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'h') return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input,textarea,[contenteditable="true"]')) return;
      e.preventDefault();
      e.stopPropagation();
      void act(pick, e.shiftKey);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [pick, confirm, act]);

  return (
    <div ref={ref} className={className}>
      {bar && <VocabModeBar mode={mode} onChange={setMode} count={saved?.length} className={cn('mb-4', barClassName)} />}
      {children}
      {pick &&
        !confirm &&
        createPortal(
          <button
            type="button"
            data-vocab-skip
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void act(pick, false)}
            className="fixed z-[120] inline-flex -translate-x-1/2 -translate-y-full items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg"
            style={{ left: Math.max(70, Math.min(pick.x, window.innerWidth - 70)), top: Math.max(8, pick.y - 8) }}
          >
            {findSaved(pick.text) ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
            {findSaved(pick.text) ? 'Đã lưu' : 'Lưu từ'} <kbd className="vocab-kbd vocab-kbd--dark">H</kbd>
          </button>,
          document.body
        )}
      {confirm && (
        <ConfirmWindow
          pick={confirm}
          saved={findSaved(confirm.text)}
          onClose={() => setConfirm(null)}
          onDone={() => {
            setConfirm(null);
            invalidate();
          }}
        />
      )}
    </div>
  );
};
