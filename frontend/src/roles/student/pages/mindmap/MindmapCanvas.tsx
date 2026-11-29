/**
 * Sơ đồ tư duy (mind map) dạng cây ngang hai phía:
 *   - Chủ đề ở giữa; nhánh lớn chia đều sang phải / trái; ý con xếp dọc theo từng tầng, đường nối cong (bezier) theo màu nhánh.
 *   - Bấm vào ý có nhánh con để mở / thu gọn (huy hiệu +N cho biết số ý đang ẩn); nút loa đọc ý tiếng Anh.
 *   - Kéo nền để di chuyển; phóng to / thu nhỏ bằng nút hoặc Ctrl + cuộn chuột; "Vừa khung" căn toàn sơ đồ; xem toàn màn hình.
 *   - Chế độ luyện nhớ: ý tầng sâu bị che, bấm để lật xem (tự nhớ trước rồi kiểm tra). Nút đánh dấu lưu cụm từ vào "Từ cần nhớ".
 * Bố cục tính trước (ước lượng chiều cao ô theo độ dài chữ), toạ độ lấy chủ đề làm gốc (0,0) nên mở / đóng nhánh không làm sơ đồ nhảy.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, HelpCircle, Maximize2, Minimize2, Minus, Plus, Scan, Volume2 } from 'lucide-react';
import type { MindmapNode } from '@/shared/api/vstepPractice';
import { cn } from '@/shared/utils';

export type MindmapLang = 'both' | 'en' | 'vi';
const COLORS = ['#6366f1', '#f43f5e', '#10b981', '#f59e0b', '#0ea5e9', '#a855f7'];
const GAP_X = 56;
const GAP_Y = 12;
const widthOf = (depth: number) => (depth === 0 ? 210 : depth === 1 ? 190 : 210);
/** Ước lượng số dòng chữ trong ô rộng w (px) với cỡ chữ trung bình mỗi ký tự cw */
const lines = (text: string, w: number, cw: number) => Math.max(1, Math.ceil((text.length * cw) / (w - 28)));
function heightOf(n: MindmapNode, depth: number, lang: MindmapLang) {
  const w = widthOf(depth);
  const big = depth <= 1;
  const en = lang === 'vi' ? 0 : lines(n.en, w, big ? 8.4 : 7.3) * (big ? 20 : 18);
  const vi = lang === 'en' ? 0 : lines(n.vi, w, lang === 'vi' ? (big ? 8.2 : 7.2) : 6.6) * (lang === 'vi' ? (big ? 20 : 18) : 16);
  return 18 + en + vi + (lang === 'both' ? 2 : 0);
}

const speak = (text: string) => {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* không hỗ trợ */
  }
};

type Placed = { key: string; n: MindmapNode; depth: number; side: 1 | -1; color: string; x: number; y: number; w: number; h: number; hidden: number; open: boolean };
type Edge = { key: string; d: string; color: string; width: number };

const countAll = (n: MindmapNode): number => (n.children ?? []).reduce((a, c) => a + 1 + countAll(c), 0);

/** Tính toạ độ mọi ô + đường nối */
function layout(root: MindmapNode, lang: MindmapLang, collapsed: Set<string>) {
  const nodes: Placed[] = [];
  const edges: Edge[] = [];
  const kids = (n: MindmapNode, key: string) => (collapsed.has(key) ? [] : n.children ?? []);
  const sub = new Map<string, number>();
  const measure = (n: MindmapNode, key: string, depth: number): number => {
    const h = heightOf(n, depth, lang);
    const ch = kids(n, key);
    const block = ch.reduce((a, c, i) => a + measure(c, `${key}.${i}`, depth + 1), 0) + Math.max(0, ch.length - 1) * GAP_Y;
    const v = Math.max(h, block);
    sub.set(key, v);
    return v;
  };
  // x của mép trong ô ở từng tầng (tính từ tâm gốc)
  const xIn = (depth: number) => {
    let x = widthOf(0) / 2;
    for (let d = 1; d < depth; d++) x += GAP_X + widthOf(d);
    return x + GAP_X;
  };
  const place = (n: MindmapNode, key: string, depth: number, side: 1 | -1, top: number, color: string) => {
    const h = heightOf(n, depth, lang);
    const w = widthOf(depth);
    const total = sub.get(key)!;
    const y = top + total / 2 - h / 2;
    const inner = xIn(depth);
    const x = side === 1 ? inner : -inner - w;
    const ch = kids(n, key);
    nodes.push({ key, n, depth, side, color, x, y, w, h, hidden: collapsed.has(key) ? countAll(n) : 0, open: !!n.children?.length && !collapsed.has(key) });
    const block = ch.reduce((a, c, i) => a + sub.get(`${key}.${i}`)!, 0) + Math.max(0, ch.length - 1) * GAP_Y;
    let t = top + (total - block) / 2;
    ch.forEach((c, i) => {
      const ck = `${key}.${i}`;
      const cy = place(c, ck, depth + 1, side, t, color);
      const px = side === 1 ? x + w : x;
      const cx = side === 1 ? xIn(depth + 1) : -xIn(depth + 1);
      const mx = (px + cx) / 2;
      edges.push({ key: ck, d: `M${px},${y + h / 2} C${mx},${y + h / 2} ${mx},${cy} ${cx},${cy}`, color, width: depth === 0 ? 3.5 : depth === 1 ? 2.25 : 1.5 });
      t += sub.get(ck)! + GAP_Y;
    });
    return y + h / 2;
  };

  const rh = heightOf(root, 0, lang);
  const rw = widthOf(0);
  nodes.push({ key: 'r', n: root, depth: 0, side: 1, color: '#0f172a', x: -rw / 2, y: -rh / 2, w: rw, h: rh, hidden: 0, open: true });
  const branches = root.children ?? [];
  const half = Math.ceil(branches.length / 2);
  ([1, -1] as const).forEach((side) => {
    const list = branches.map((b, i) => ({ b, i })).filter(({ i }) => (side === 1 ? i < half : i >= half));
    // bên trái đảo thứ tự để đọc theo chiều kim đồng hồ
    if (side === -1) list.reverse();
    const hs = list.map(({ b, i }) => measure(b, String(i), 1));
    const H = hs.reduce((a, b) => a + b, 0) + Math.max(0, hs.length - 1) * GAP_Y * 2;
    let top = -H / 2;
    list.forEach(({ b, i }, j) => {
      const color = COLORS[i % COLORS.length];
      const cy = place(b, String(i), 1, side, top, color);
      const px = side === 1 ? rw / 2 : -rw / 2;
      const cx = side === 1 ? xIn(1) : -xIn(1);
      const mx = (px + cx) / 2;
      edges.push({ key: String(i), d: `M${px},0 C${mx},0 ${mx},${cy} ${cx},${cy}`, color, width: 3.5 });
      top += hs[j] + GAP_Y * 2;
    });
  });
  const minX = Math.min(...nodes.map((n) => n.x)) - 24;
  const maxX = Math.max(...nodes.map((n) => n.x + n.w)) + 24;
  const minY = Math.min(...nodes.map((n) => n.y)) - 24;
  const maxY = Math.max(...nodes.map((n) => n.y + n.h)) + 24;
  return { nodes, edges, box: { minX, minY, w: maxX - minX, h: maxY - minY } };
}

/** Khoá của mọi ô từ tầng `from` trở xuống (chế độ luyện nhớ che các ô này) */
export function nodeKeys(root: MindmapNode, from = 2) {
  const out: string[] = [];
  const walk = (n: MindmapNode, key: string, depth: number) => {
    if (depth >= from) out.push(key);
    n.children?.forEach((c, i) => walk(c, depth === 0 ? String(i) : `${key}.${i}`, depth + 1));
  };
  walk(root, 'r', 0);
  return out;
}
/** Cụm từ đủ ngắn để lưu vào sổ từ (tối đa 6 từ) */
export const savable = (en: string) => en.trim().split(/\s+/).length <= 6;

/** Các khoá ô có nhánh con, từ tầng `from` trở xuống (để thu gọn mặc định / mở hết) */
export function branchKeys(root: MindmapNode, from = 1) {
  const out: string[] = [];
  const walk = (n: MindmapNode, key: string, depth: number) => {
    if (n.children?.length && depth >= from) out.push(key);
    n.children?.forEach((c, i) => walk(c, depth === 0 ? String(i) : `${key}.${i}`, depth + 1));
  };
  walk(root, 'r', 0);
  return out;
}

export const MindmapCanvas: React.FC<{
  root: MindmapNode;
  lang: MindmapLang;
  collapsed: Set<string>;
  onToggle: (key: string) => void;
  /** chế độ luyện nhớ: ô đang bị che + lật xem */
  hidden?: Set<string>;
  onReveal?: (key: string) => void;
  /** lưu cụm từ của ô vào "Từ cần nhớ" */
  onSave?: (n: MindmapNode) => void;
  isSaved?: (en: string) => boolean;
}> = ({ root, lang, collapsed, onToggle, hidden, onReveal, onSave, isSaved }) => {
  const { nodes, edges, box } = useMemo(() => layout(root, lang, collapsed), [root, lang, collapsed]);
  const wrap = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, s: 1 });
  const [full, setFull] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  /** Căn cả sơ đồ vừa khung */
  const fit = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const s = Math.min(1.1, Math.max(0.3, Math.min(width / box.w, height / box.h)));
    setView({ s, x: width / 2 - (box.minX + box.w / 2) * s, y: height / 2 - (box.minY + box.h / 2) * s });
  }, [box]);
  const fitted = useRef(false);
  useLayoutEffect(() => {
    if (!fitted.current) {
      fitted.current = true;
      fit();
    }
  }, [fit]);
  useEffect(() => {
    const onFs = () => {
      setFull(!!document.fullscreenElement);
      setTimeout(fit, 60);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, [fit]);

  const zoomAt = (factor: number, cx?: number, cy?: number) =>
    setView((v) => {
      const el = wrap.current!.getBoundingClientRect();
      const px = cx ?? el.width / 2;
      const py = cy ?? el.height / 2;
      const s = Math.min(2.2, Math.max(0.25, v.s * factor));
      return { s, x: px - ((px - v.x) * s) / v.s, y: py - ((py - v.y) * s) / v.s };
    });
  // Ctrl + cuộn = phóng to / thu nhỏ quanh con trỏ (cuộn thường vẫn cuộn trang)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const btn = 'flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-slate-900';
  return (
    <div
      ref={wrap}
      className={cn('relative select-none overflow-hidden rounded-2xl border border-slate-200 bg-slate-500/[0.03] [background-image:radial-gradient(rgba(100,116,139,0.18)_1px,transparent_1px)] [background-size:22px_22px]', full ? 'h-screen' : 'h-[72vh] min-h-[460px]')}
      style={{ cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none' }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
        <svg className="pointer-events-none absolute overflow-visible" style={{ left: box.minX, top: box.minY }} width={box.w} height={box.h} viewBox={`${box.minX} ${box.minY} ${box.w} ${box.h}`}>
          {edges.map((e) => (
            <path key={e.key} d={e.d} fill="none" stroke={e.color} strokeWidth={e.width} strokeLinecap="round" opacity={0.75} />
          ))}
        </svg>
        {nodes.map((p) => {
          const root0 = p.depth === 0;
          const has = !!p.n.children?.length && !root0;
          if (hidden?.has(p.key))
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => onReveal?.(p.key)}
                className="absolute flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed bg-white/70 px-3 py-2 text-[12px] font-semibold text-slate-500 transition-[left,top] duration-300 hover:bg-white hover:text-slate-800"
                style={{ left: p.x, top: p.y, width: p.w, minHeight: p.h, borderColor: `${p.color}88` }}
                title="Tự nhớ ý này trước, rồi bấm để xem"
              >
                <HelpCircle className="h-4 w-4" style={{ color: p.color }} /> Bấm để xem ý
              </button>
            );
          const saved = !root0 && !!isSaved?.(p.n.en);
          return (
            <div
              key={p.key}
              className={cn(
                'absolute flex flex-col justify-center rounded-xl px-3 py-2 transition-[left,top] duration-300',
                root0 ? 'rounded-2xl bg-slate-900 text-center text-white shadow-lg dark:bg-indigo-600' : p.depth === 1 ? 'border-2 shadow-sm' : 'border bg-white shadow-sm',
                has && 'cursor-pointer'
              )}
              style={{
                left: p.x,
                top: p.y,
                width: p.w,
                minHeight: p.h,
                borderColor: root0 ? undefined : p.depth === 1 ? p.color : `${p.color}66`,
                background: p.depth === 1 ? `${p.color}1f` : undefined,
              }}
              onClick={() => has && onToggle(p.key)}
              title={has ? (p.open ? 'Bấm để thu gọn nhánh' : 'Bấm để mở nhánh') : undefined}
            >
              {lang !== 'vi' && (
                <span className={cn('leading-snug', root0 ? 'font-display text-[16px] font-bold' : p.depth === 1 ? 'text-[15px] font-bold text-slate-900' : 'text-[13px] font-semibold text-slate-900')}>
                  {p.n.en}
                  {!root0 && (
                    <button type="button" onClick={(e) => (e.stopPropagation(), speak(p.n.en))} className="ml-1 inline-flex align-[-2px] text-slate-400 hover:text-indigo-600" aria-label={`Nghe: ${p.n.en}`}>
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {!root0 && onSave && savable(p.n.en) && (
                    <button
                      type="button"
                      onClick={(e) => (e.stopPropagation(), onSave(p.n))}
                      className={cn('ml-1 inline-flex align-[-2px]', saved ? 'text-emerald-600' : 'text-slate-400 hover:text-emerald-600')}
                      aria-label={saved ? `Bỏ lưu: ${p.n.en}` : `Lưu vào Từ cần nhớ: ${p.n.en}`}
                      title={saved ? 'Đã lưu trong Từ cần nhớ — bấm để bỏ' : 'Lưu vào Từ cần nhớ'}
                    >
                      {saved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </span>
              )}
              {lang !== 'en' && (
                <span className={cn('leading-snug', lang === 'vi' ? (root0 ? 'font-display text-[16px] font-bold' : p.depth === 1 ? 'text-[15px] font-bold text-slate-900' : 'text-[13px] font-semibold text-slate-900') : root0 ? 'text-[12px] text-slate-300' : 'mt-0.5 text-[12px] text-slate-500')}>
                  {p.n.vi}
                </span>
              )}
              {has && (
                <span
                  className="absolute top-1/2 flex h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-white px-1 text-[10px] font-bold tabular-nums"
                  style={{ borderColor: p.color, color: p.color, [p.side === 1 ? 'right' : 'left']: -11 }}
                >
                  {p.open ? '−' : `+${p.hidden}`}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Điều khiển */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
        <button type="button" className={btn} onClick={() => zoomAt(1 / 1.2)} aria-label="Thu nhỏ" title="Thu nhỏ">
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-12 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-semibold tabular-nums text-slate-600">{Math.round(view.s * 100)}%</span>
        <button type="button" className={btn} onClick={() => zoomAt(1.2)} aria-label="Phóng to" title="Phóng to">
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" className={btn} onClick={fit} aria-label="Vừa khung" title="Vừa khung">
          <Scan className="h-4 w-4" />
        </button>
        <button type="button" className={btn} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : wrap.current?.requestFullscreen())} aria-label="Toàn màn hình" title="Toàn màn hình">
          {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-3 left-3 hidden rounded-lg bg-white/80 px-2.5 py-1 text-[11px] text-slate-500 sm:block">{hidden?.size ? 'Tự nhớ ý con trước, rồi bấm ô để lật xem · Kéo để di chuyển' : 'Kéo để di chuyển · Ctrl + cuộn để phóng to · Bấm vào ý để mở / thu gọn nhánh'}</p>
    </div>
  );
};
