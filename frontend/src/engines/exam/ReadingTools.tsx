/**
 * Công cụ học trên đoạn đọc / câu hỏi / đáp án khi XEM LẠI bài (sau khi đã chọn đáp án) — dùng chung công tắc với script nghe:
 *   Dịch tiếng Việt — rê chuột vào một câu → khung nổi hiện bản dịch (dịch cả đoạn 1 lần, cache DB dùng chung)
 *   Phân tích câu   — rê và giữ ~0.5s → cấu trúc câu, thì, điểm ngữ pháp
 *   Tra từ          — rê vào một từ → nghĩa, lưu sổ từ
 *   Đọc             — bấm vào câu để nghe phát âm (giọng Anh-Mỹ của trình duyệt)
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/shared/api/client';
import { cn } from '@/shared/utils';
import { AnalysisCard, useScriptTools } from './ScriptTools';

// ---------------------------------------------------------------- tách câu
const ABBR = /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Mt|Ave|Blvd|Rd|Inc|Ltd|Co|Corp|Dept|No|Nos|vs|etc|approx|ext|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun)|\b[A-Z]|\b(?:a\.m|p\.m|e\.g|i\.e|U\.S|U\.K))\.$/;
/** Tách một dòng thành các câu; ghép lại các phần tử sẽ ra đúng dòng gốc (khoảng trắng dính cuối câu) */
export function splitSentences(line: string): string[] {
  const out: string[] = [];
  const re = /[.!?]+["”')\]]*\s+/g;
  let start = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const end = m.index + m[0].length;
    const head = line.slice(start, m.index + m[0].trimEnd().length);
    const next = line.slice(end);
    // không cắt sau chữ viết tắt (Mr. / a.m. / U.S.) hoặc khi câu sau bắt đầu bằng chữ thường / số tiền
    if (ABBR.test(head.replace(/["”')\]]+$/, '')) || /^[a-z]/.test(next)) continue;
    out.push(line.slice(start, end));
    start = end;
  }
  if (start < line.length) out.push(line.slice(start));
  return out;
}

/** Chỗ trống Part 6 trong dữ liệu: "-- (131) --" hoặc "------- (131)" */
export const BLANK = /-- \((\d+)\) --|-{3,}\s*\((\d+)\)/g;
export const BLANK_SPLIT = /(-- \(\d+\) --|-{3,}\s*\(\d+\))/;
export const blankNo = (part: string) => /\((\d+)\)/.exec(part)?.[1];
/** Câu để dịch: chỗ trống Part 6 → đáp án đúng (khi xem lại) hoặc ___ */
const forTranslate = (s: string, fills?: Record<string, string>) => s.replace(BLANK, (_, a?: string, b?: string) => fills?.[a ?? b ?? ''] ?? '___').replace(/\s+/g, ' ').trim();
const hasWords = (s: string) => /[a-z]{2}/i.test(s);
/** Câu tiếng Việt (đề tự sinh: "Chọn đáp án đúng cho chỗ trống…") → không dịch / tra từ / phân tích */
export const isVietnamese = (s: string) => /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(s);

// ---------------------------------------------------------------- bản dịch theo lô
/** Dịch nhiều câu một lần (cache DB phía máy chủ) → Map câu → bản dịch */
export function useBatchTranslation(sentences: string[], enabled: boolean, title?: string) {
  const list = useMemo(() => [...new Set(sentences.filter(hasWords))], [sentences]);
  return useQuery({
    queryKey: ['translate-batch', title ?? '', list],
    enabled: enabled && list.length > 0,
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: 1,
    queryFn: async () => {
      const map = new Map<string, string>();
      for (let i = 0; i < list.length; i += 150) {
        const chunk = list.slice(i, i + 150);
        const r = await api.post<{ vi: (string | null)[] }>('/learner/translate-batch', { sentences: chunk, title });
        chunk.forEach((s, k) => r.vi[k] && map.set(s, r.vi[k]!));
      }
      return map;
    },
  });
}

// ---------------------------------------------------------------- đọc to
export const speakSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
export function speak(text: string, onEnd?: () => void) {
  if (!speakSupported()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(BLANK, ' ').replace(/\s+/g, ' ').trim());
  u.lang = 'en-US';
  u.rate = 0.95;
  const v = window.speechSynthesis.getVoices().find((x) => /^en[-_]US/i.test(x.lang)) ?? window.speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
  if (v) u.voice = v;
  if (onEnd) {
    u.onend = onEnd;
    u.onerror = onEnd;
  }
  window.speechSynthesis.speak(u);
}

// ---------------------------------------------------------------- khung nổi
type Anchor = { left: number; top: number; bottom: number };
/** above: ưu tiên đặt trên câu (khi bật Tra từ, khung nghĩa của từ mở bên dưới → không chồng nhau) */
/**
 * Khung nổi cạnh câu. Đo chiều cao thật rồi đặt bên còn đủ chỗ (dưới / trên); nội dung dài hơn chỗ trống
 * (vd. phân tích câu dài) → giới hạn chiều cao trong màn hình và cuộn bên trong khung.
 * Rê chuột từ câu sang khung không bị đóng (onEnter / onLeave) để cuộn đọc phần dưới.
 */
const Popover: React.FC<{ at: Anchor; above?: boolean; children: React.ReactNode; boxRef?: React.RefObject<HTMLDivElement>; onEnter?: () => void; onLeave?: () => void }> = ({ at, above, children, boxRef, onEnter, onLeave }) => {
  const own = useRef<HTMLDivElement>(null);
  const ref = boxRef ?? own;
  const [h, setH] = useState(0);
  const w = Math.min(600, window.innerWidth - 16);
  const left = Math.max(8, Math.min(at.left, window.innerWidth - w - 8));
  const M = 8;
  const spaceBelow = window.innerHeight - at.bottom - M * 2;
  const spaceAbove = at.top - M * 2;
  // đo lại mỗi khi nội dung đổi (bản dịch / phân tích tải xong)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setH(el.scrollHeight);
    measure();
    const ro = new ResizeObserver(measure);
    Array.from(el.children).forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  });
  // Tra từ bật → ưu tiên đặt trên (khung tra từ hiện dưới từ); không thì ưu tiên dưới
  const fitsBelow = h <= spaceBelow;
  const fitsAbove = h <= spaceAbove;
  const below = above ? !fitsAbove && (fitsBelow || spaceBelow > spaceAbove) : fitsBelow || (!fitsAbove && spaceBelow >= spaceAbove);
  const maxHeight = Math.max(160, below ? spaceBelow : spaceAbove);
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      // portal vẫn nổi bọt sự kiện lên câu gốc trong cây React → bấm trong khung không được kích hoạt "Đọc" của câu
      onClick={(e) => e.stopPropagation()}
      className="fixed z-[130] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[15px] leading-relaxed text-slate-700 shadow-xl"
      style={{ width: w, left, maxHeight, ...(below ? { top: at.bottom + M } : { bottom: window.innerHeight - at.top + M }) }}
    >
      {children}
    </div>,
    document.body
  );
};

/** Bản dịch 1 câu lẻ (câu không nằm trong lô, vd. câu hỏi chưa có bản dịch sẵn) */
const LoneTranslation: React.FC<{ en: string }> = ({ en }) => {
  const q = useBatchTranslation([en], true);
  const vi = q.data?.get(en);
  return <>{vi ?? (q.isLoading ? 'Đang dịch…' : 'Chưa dịch được câu này.')}</>;
};

// ---------------------------------------------------------------- một câu
type WordPick = (word: string, sentence: string, rect: DOMRect) => void;

/**
 * Một câu (hoặc câu hỏi / phương án) có công cụ học theo công tắc đang bật.
 * vi: bản dịch có sẵn (string) · null = đang tải trong lô · undefined = tự dịch riêng khi rê vào.
 */
export const HoverText: React.FC<{ text: string; vi?: string | null; loading?: boolean; plain?: string; onWord?: WordPick; render?: (t: string) => React.ReactNode; className?: string }> = ({ text, vi, loading, plain, onWord, render, className }) => {
  const t = useScriptTools();
  const [at, setAt] = useState<Anchor | null>(null);
  const [dwell, setDwell] = useState(false);
  const timer = useRef<number>();
  const wordTimer = useRef<number>();
  const closeTimer = useRef<number>();
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => () => (window.clearTimeout(timer.current), window.clearTimeout(wordTimer.current), window.clearTimeout(closeTimer.current)), []);
  const sentence = plain ?? text.replace(/\s+/g, ' ').trim();
  const vn = isVietnamese(sentence);
  const active = (t.translate || t.analyze) && hasWords(sentence) && !vn;
  const enter = (e: React.MouseEvent<HTMLSpanElement>) => {
    if (!active) return;
    window.clearTimeout(closeTimer.current);
    const rects = e.currentTarget.getClientRects();
    const first = rects[0] ?? e.currentTarget.getBoundingClientRect();
    const last = rects[rects.length - 1] ?? first;
    setAt({ left: first.left, top: first.top, bottom: last.bottom });
    timer.current = window.setTimeout(() => setDwell(true), 500);
  };
  const close = () => {
    window.clearTimeout(timer.current);
    window.clearTimeout(wordTimer.current);
    window.clearTimeout(closeTimer.current);
    setAt(null);
    setDwell(false);
  };
  // rời câu → chờ chút: chuột đang đi sang khung nổi thì giữ khung (để cuộn đọc phần dưới)
  const leave = () => {
    window.clearTimeout(wordTimer.current);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(close, 220);
  };
  const keep = () => window.clearTimeout(closeTimer.current);
  // cuộn trang → khung nổi lệch chỗ → đóng (cuộn bên trong khung thì không)
  useEffect(() => {
    if (!at) return;
    const off = (e: Event) => {
      if (boxRef.current && e.target instanceof Node && boxRef.current.contains(e.target)) return;
      close();
    };
    window.addEventListener('scroll', off, true);
    return () => window.removeEventListener('scroll', off, true);
  }, [at]);

  const body = (seg: string): React.ReactNode =>
    t.lookup && onWord && !vn
      ? seg.split(/(\s+)/).map((tok, i) => {
          const w = tok.toLowerCase().replace(/[^a-z'-]/g, '').replace(/^'+|'+$/g, '');
          if (!w || w.length < 2) return <React.Fragment key={i}>{render ? render(tok) : tok}</React.Fragment>;
          return (
            <span
              key={i}
              className="cursor-help rounded-sm decoration-indigo-400 decoration-dotted underline-offset-4 hover:bg-amber-200 hover:underline"
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                window.clearTimeout(wordTimer.current);
                wordTimer.current = window.setTimeout(() => onWord(w, sentence, rect), 300);
              }}
              onMouseLeave={() => window.clearTimeout(wordTimer.current)}
            >
              {tok}
            </span>
          );
        })
      : render
        ? render(seg)
        : seg;

  return (
    <span
      className={cn('rounded transition-colors', active && at && 'bg-indigo-500/10', t.speak && hasWords(sentence) && !vn && 'cursor-pointer', className)}
      onMouseEnter={enter}
      onMouseLeave={leave}
      onClick={t.speak && hasWords(sentence) && !vn ? (e) => (e.stopPropagation(), speak(sentence)) : undefined}
    >
      {body(text)}
      {at && active && (
        <Popover at={at} above={t.lookup && !!onWord} boxRef={boxRef} onEnter={keep} onLeave={leave}>
          {t.translate && (
            <span className="block text-[16px] font-medium leading-relaxed text-slate-900">
              {vi ? vi : vi === null || loading ? 'Đang dịch…' : vi === undefined ? <LoneTranslation en={sentence} /> : 'Chưa dịch được câu này.'}
            </span>
          )}
          {t.analyze && (dwell ? <AnalysisCard text={sentence} /> : !t.translate && <span className="text-xs text-slate-500">Giữ chuột để phân tích câu…</span>)}
        </Popover>
      )}
    </span>
  );
};

// ---------------------------------------------------------------- cả đoạn văn
/**
 * Đoạn văn (đã tách văn bản kép/ba) theo câu: dịch cả đoạn 1 lần, mỗi câu rê chuột xem bản dịch / phân tích.
 * fills: chỗ trống Part 6 → đáp án đúng (hiện trong ô trống + dùng khi dịch câu).
 */
export const ReadingText: React.FC<{ body: string; title?: string; fills?: Record<string, string>; onWord?: WordPick; className?: string }> = ({ body, title, fills, onWord, className }) => {
  const t = useScriptTools();
  const lines = useMemo(() => body.split('\n').map((l) => splitSentences(l)), [body]);
  const all = useMemo(() => lines.flat().map((s) => forTranslate(s, fills)), [lines, fills]);
  const tr = useBatchTranslation(all, t.translate, title ?? undefined);
  const renderBlanks = (seg: string) =>
    seg.split(BLANK_SPLIT).map((part, i) => {
      const n = i % 2 === 1 ? blankNo(part) : undefined;
      if (!n) return <React.Fragment key={i}>{part}</React.Fragment>;
      const fill = fills?.[n];
      return (
        <span key={i} className={cn('mx-0.5 inline-flex min-w-[2.5rem] items-center justify-center gap-1 rounded-md border border-dashed px-1.5 text-xs font-bold', fill ? 'qr-ok qr-tint border-solid' : 'border-indigo-500/60 bg-indigo-500/10 text-indigo-700')}>
          ({n}){fill && <span className="qr-ink font-semibold">{fill}</span>}
        </span>
      );
    });
  return (
    <div className={cn('whitespace-pre-line', className)}>
      {lines.map((sents, li) => (
        <React.Fragment key={li}>
          {li > 0 && '\n'}
          {sents.map((s, si) => {
            const plain = forTranslate(s, fills);
            return <HoverText key={si} text={s} plain={plain} vi={tr.data?.get(plain) ?? (tr.isFetching ? null : tr.data || tr.isError ? '' : null)} loading={tr.isFetching} onWord={onWord} render={renderBlanks} />;
          })}
        </React.Fragment>
      ))}
    </div>
  );
};

/** Bản dịch có sẵn của câu hỏi ("câu hỏi\n\nA. …\n\nB. …") → { stem, options } */
export function parseQuestionTranslation(tr?: string | null, keys: string[] = []) {
  const out: { stem?: string; options: Record<string, string> } = { options: {} };
  if (!tr?.trim()) return out;
  const parts = tr.trim().split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const stem: string[] = [];
  for (const p of parts) {
    const m = /^\(?([A-H])[.)]\s*(.+)$/.exec(p);
    if (m && keys.includes(m[1])) out.options[m[1]] = m[2];
    else if (!Object.keys(out.options).length) stem.push(p);
  }
  if (stem.length) out.stem = stem.join(' ');
  return out;
}
