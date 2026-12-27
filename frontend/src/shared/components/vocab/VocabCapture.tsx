/**
 * Tra nghĩa khi xem lại bài: bôi đen một từ / cụm từ (≤ 6 từ) trong vùng bọc → hiện ngay khung nghĩa tiếng Việt
 * (từ điển OrbiLingo, không có thì dịch máy) kèm phiên âm, câu chứa từ và nút Lưu vào sổ từ (phím tắt H).
 * Từ đã lưu được tô sáng trong toàn vùng (CSS Custom Highlight API — không đổi DOM của React).
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { BookmarkPlus, Check, ChevronRight, Languages, Trash2, X } from 'lucide-react';
import { cn } from '@/shared/utils';
import { Button } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { lemmasOf, removeWord, saveWord, translateText, useInvalidateSavedWords, useSavedWords, type SavedWord, type Translation } from '@/shared/api/vocabNotes';
import './VocabCapture.css';

type Pick = { text: string; sentence: string; x: number; top: number; bottom: number };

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
    const re = new RegExp(`\\b(?:${heads.map((h) => escapeRe(h).replace(/ /g, '\\s+') + (h.includes(' ') ? '' : '(?:s|es|ed|d|ing)?')).join('|')})\\b`, 'gi');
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

/** Khung nghĩa hiện ngay dưới (hoặc trên) chỗ bôi đen */
const MeaningPopover: React.FC<{ pick: Pick; saved?: SavedWord; onClose: () => void; onChanged: () => void }> = ({ pick, saved, onClose, onChanged }) => {
  const [tr, setTr] = useState<Translation | null | undefined>(undefined);
  const [meaning, setMeaning] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    translateText(pick.text, pick.sentence).then((r) => alive && setTr(r));
    return () => {
      alive = false;
    };
  }, [pick.text]);
  const finalMeaning = tr?.meaningVi ?? meaning.trim();
  const canSave = tr !== undefined && !!finalMeaning && !busy && !saved;
  const save = () => {
    if (!canSave) return;
    setBusy(true);
    // có trong từ điển → lưu theo mục từ điển; dịch máy / tự nhập → lưu kèm nghĩa
    saveWord({ word: tr?.source === 'dictionary' && tr.word ? tr.word : pick.text, sentence: pick.sentence, meaning: tr?.source === 'dictionary' ? undefined : finalMeaning })
      .then((w) => {
        toast.success(`Đã lưu "${w.word}"`, 'Từ được tô sáng trong bài và có trong lịch ôn từ vựng.');
        onChanged();
      })
      .catch((e) => toast.error('Chưa lưu được', errorMessage(e)))
      .finally(() => setBusy(false));
  };
  const unsave = () => {
    if (!saved) return;
    setBusy(true);
    removeWord(saved.wordId)
      .then(() => {
        toast.info('Đã bỏ tô sáng', `"${saved.word}" vẫn còn trong lịch ôn từ vựng.`);
        onChanged();
      })
      .catch((e) => toast.error('Chưa bỏ được', errorMessage(e)))
      .finally(() => setBusy(false));
  };
  // H = lưu nhanh · Esc = đóng · Enter trong ô nhập nghĩa = lưu
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === 'Escape') return onClose();
      if (t?.closest('input,textarea')) {
        if (e.key === 'Enter') saveRef.current();
        return;
      }
      if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const W = Math.min(320, window.innerWidth - 16);
  const below = pick.bottom + 250 < window.innerHeight;
  const style: React.CSSProperties = { left: Math.max(8, Math.min(pick.x - W / 2, window.innerWidth - W - 8)), width: W, ...(below ? { top: pick.bottom + 8 } : { bottom: Math.max(8, window.innerHeight - pick.top + 8) }) };
  return createPortal(
    <div role="dialog" aria-label={`Nghĩa của "${pick.text}"`} data-vocab-popover data-vocab-skip className="fixed z-[130] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl animate-fade-in" style={style}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-lg font-bold leading-tight text-slate-900">{pick.text}</p>
          {tr && (tr.ipa || tr.pos) && (
            <p className="mt-0.5 text-xs text-slate-500">
              {tr.ipa} {tr.pos && <i>· {tr.pos}</i>}
              {tr.word && tr.word.toLowerCase() !== pick.text.toLowerCase() && (
                <span>
                  {' '}
                  · gốc: <b className="text-slate-700">{tr.word}</b>
                </span>
              )}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Đóng">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2.5">
        {tr === undefined ? (
          <p className="text-sm text-slate-500">Đang dịch…</p>
        ) : tr?.meaningVi ? (
          <>
            <p className="text-[15px] font-semibold leading-snug text-slate-900">{tr.meaningVi}</p>
            {tr.meaningEn && <p className="mt-0.5 text-xs text-slate-500">{tr.meaningEn}</p>}
            {tr.word && !tr.word.includes(' ') && <a href={`/dictionary/${encodeURIComponent((tr.word).toLowerCase())}`} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline">Xem đầy đủ trong Từ điển →</a>}
            {(tr.source === 'machine' || tr.source === 'ai') && (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                <Languages className="h-3 w-3" /> Dịch tự động
              </p>
            )}
          </>
        ) : (
          <input autoFocus value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="Chưa dịch được — nhập nghĩa để lưu" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-slate-400" />
        )}
      </div>
      {pick.sentence && pick.sentence.toLowerCase() !== pick.text.toLowerCase() && <p className="mt-2.5 line-clamp-3 border-l-2 border-indigo-300 pl-2 text-xs italic text-slate-600">{pick.sentence}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        {saved ? (
          <>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
              <Check className="h-3.5 w-3.5" /> Đã lưu
            </span>
            <Button size="xs" variant="ghost" leftIcon={<Trash2 className="h-3.5 w-3.5" />} loading={busy} onClick={unsave}>
              Bỏ tô sáng
            </Button>
          </>
        ) : (
          <>
            <span className="text-[11px] text-slate-400">
              <kbd className="vocab-kbd">H</kbd> lưu · <kbd className="vocab-kbd">Esc</kbd> đóng
            </span>
            <Button size="xs" leftIcon={<BookmarkPlus className="h-3.5 w-3.5" />} loading={busy} disabled={!canSave} onClick={save}>
              Lưu vào sổ từ
            </Button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};

/** Dòng hướng dẫn ngắn ở đầu vùng */
export const VocabHint: React.FC<{ count?: number; className?: string }> = ({ count, className }) => (
  <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600', className)} data-vocab-skip>
    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
      <Languages className="h-4 w-4 text-indigo-600" /> Tra nghĩa nhanh
    </span>
    <span className="text-slate-500">Bôi đen một từ hoặc cụm từ tiếng Anh để xem nghĩa ngay · bấm Lưu (hoặc phím H) để đưa vào sổ từ</span>
    <Link
      to="/app/vocabulary/saved"
      className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold text-indigo-700 transition hover:bg-slate-100 hover:underline"
      title="Mở danh sách Từ cần nhớ"
    >
      {count !== undefined && count > 0 ? (
        <>
          <span className="vocab-swatch" /> {count} từ đã lưu · Xem
        </>
      ) : (
        'Từ cần nhớ'
      )}
      <ChevronRight className="h-3.5 w-3.5" />
    </Link>
  </div>
);

export const VocabCapture: React.FC<{ children: React.ReactNode; className?: string; bar?: boolean; barClassName?: string }> = ({ children, className, bar = true, barClassName }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const { data: saved } = useSavedWords();
  const invalidate = useInvalidateSavedWords();
  useSavedHighlight(ref, saved);

  // Bôi đen xong (thả chuột / nhấc tay / Shift + phím mũi tên) → mở khung nghĩa
  useEffect(() => {
    let timer = 0;
    const read = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount || !ref.current) return;
      const range = sel.getRangeAt(0);
      if (!ref.current.contains(range.commonAncestorContainer)) return;
      // vùng không tra (phương án của câu chưa trả lời, thanh gợi ý…) → bỏ qua
      const el = (n: Node) => (n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as Element));
      if (el(range.startContainer)?.closest('[data-vocab-skip]') || el(range.endContainer)?.closest('[data-vocab-skip]')) return;
      const raw = sel.toString();
      const text = normalize(raw);
      if (!text || text.length < 2 || text.length > 60 || text.split(' ').length > 6 || !/[a-z]{2}/i.test(text)) return;
      const node = range.startContainer;
      const host = (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element))?.closest('p,li,div,button,span') ?? node.parentElement;
      const full = host?.textContent ?? '';
      const start = full.indexOf(raw);
      const rect = range.getBoundingClientRect();
      setPick({ text, sentence: start >= 0 ? sentenceAround(full, start, start + raw.length) : '', x: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom });
    };
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(read, 10);
    };
    const onKeyUp = (e: KeyboardEvent) => e.shiftKey && later();
    const onDown = (e: Event) => !(e.target as HTMLElement | null)?.closest?.('[data-vocab-popover]') && setPick(null);
    // đang gõ nghĩa trong khung (bàn phím ảo trên điện thoại làm trang cuộn) → giữ khung
    const onScroll = () => !document.activeElement?.closest('[data-vocab-popover]') && setPick(null);
    document.addEventListener('mouseup', later);
    document.addEventListener('touchend', later);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mouseup', later);
      document.removeEventListener('touchend', later);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // khớp cả dạng biến đổi: bôi "elevators" vẫn nhận ra từ đã lưu "elevator"
  const savedOf = (text: string) => {
    const t = text.toLowerCase();
    const forms = t.includes(' ') ? [t] : lemmasOf(t);
    return saved?.find((w) => forms.includes(w.word.toLowerCase()));
  };

  return (
    <div ref={ref} className={className}>
      {bar && <VocabHint count={saved?.length} className={cn('mb-4', barClassName)} />}
      {children}
      {pick && (
        <MeaningPopover
          key={`${pick.text}-${pick.x}-${pick.top}`}
          pick={pick}
          saved={savedOf(pick.text)}
          onClose={() => {
            setPick(null);
            window.getSelection()?.removeAllRanges();
          }}
          onChanged={() => {
            invalidate();
            setPick(null);
            window.getSelection()?.removeAllRanges();
          }}
        />
      )}
    </div>
  );
};
