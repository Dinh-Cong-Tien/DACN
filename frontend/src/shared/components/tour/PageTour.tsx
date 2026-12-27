/**
 * Hướng dẫn theo trang (coach marks) cho học viên mới.
 *   - Tự chạy lần đầu mở mỗi trang có TourDef (tài khoản tạo ≤ 30 ngày), mỗi trang một lần — lưu theo user ở localStorage.
 *   - Bước "welcome": màn chào có lưới lối tắt. Các bước sau: làm tối nền, khoanh sáng phần tử `data-tour`, bong bóng chú thích.
 *   - Xem lại bất cứ lúc nào: startPageTour() (menu tài khoản → "Xem hướng dẫn trang này").
 *   Phím: → / Enter tiếp, ← lùi, Esc để sau.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useAuthStore } from '@/shared/stores/authStore';
import { cn } from '@/shared/utils';
import { OwlMascotIcon } from '@/shared/components/media/EdmicroIcons';
import { tourFor } from './tours';
import type { TourDef, TourStep } from './types';

const EVENT = 'orbi:tour';
const NEW_ACCOUNT_DAYS = 30;
const storeKey = (uid: string) => `orbi.tour.v1.${uid}`;
const seenOf = (uid: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(storeKey(uid)) ?? '[]');
  } catch {
    return [];
  }
};
const markSeen = (uid: string, key: string) => {
  const s = new Set(seenOf(uid));
  s.add(key);
  localStorage.setItem(storeKey(uid), JSON.stringify([...s]));
};

/** Mở lại hướng dẫn của trang hiện tại */
export const startPageTour = () => window.dispatchEvent(new Event(EVENT));
/** Trang hiện tại có hướng dẫn không (để hiện mục menu) */
export const hasPageTour = (pathname: string) => !!tourFor(pathname);

/** Phần tử đích đang hiển thị (cùng target có thể có nhiều bản cho desktop / mobile) */
const findTarget = (target: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`)].find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });

type Item = { kind: 'welcome' } | { kind: 'step'; step: TourStep };

export const PageTourHost: React.FC = () => {
  const { pathname } = useLocation();
  const user = useAuthStore((s) => s.user);
  const [tour, setTour] = useState<TourDef | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);

  const begin = useCallback((t: TourDef) => {
    // chỉ giữ bước có phần tử đang hiển thị
    const list: Item[] = [...(t.welcome ? [{ kind: 'welcome' as const }] : []), ...t.steps.filter((s) => findTarget(s.target)).map((step) => ({ kind: 'step' as const, step }))];
    if (!list.length) return false;
    setTour(t);
    setItems(list);
    setIdx(0);
    return true;
  }, []);

  // tự chạy cho tài khoản mới, đợi trang tải dữ liệu xong
  useEffect(() => {
    setTour(null);
    if (!user || user.role !== 'STUDENT') return;
    const t = tourFor(pathname);
    if (!t || seenOf(user.id).includes(t.key)) return;
    const isNew = !user.joinedAt || Date.now() - Date.parse(user.joinedAt) < NEW_ACCOUNT_DAYS * 86400_000;
    if (!isNew) return;
    const timer = setTimeout(() => begin(t), 1400);
    return () => clearTimeout(timer);
  }, [pathname, user, begin]);

  // xem lại theo yêu cầu
  useEffect(() => {
    const onStart = () => {
      const t = tourFor(window.location.pathname);
      if (t) begin(t);
    };
    window.addEventListener(EVENT, onStart);
    return () => window.removeEventListener(EVENT, onStart);
  }, [begin]);

  const close = useCallback(() => {
    if (tour && user) markSeen(user.id, tour.key);
    setTour(null);
  }, [tour, user]);

  if (!tour || !items[idx]) return null;
  const item = items[idx];
  const nav = { idx, total: items.length, next: () => (idx + 1 < items.length ? setIdx(idx + 1) : close()), prev: () => setIdx(Math.max(0, idx - 1)), close };
  return createPortal(item.kind === 'welcome' ? <Welcome tour={tour} {...nav} /> : <Spotlight step={item.step} {...nav} />, document.body);
};

type NavProps = { idx: number; total: number; next: () => void; prev: () => void; close: () => void };

const useKeys = ({ next, prev, close }: Pick<NavProps, 'next' | 'prev' | 'close'>) =>
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, close]);

const Dots: React.FC<{ idx: number; total: number }> = ({ idx, total }) =>
  total > 1 ? (
    <span className="flex items-center gap-1.5" aria-label={`Bước ${idx + 1}/${total}`}>
      {Array.from({ length: Math.min(total, 12) }, (_, i) => (
        <span key={i} className={cn('h-1.5 rounded-full transition-all', i === Math.min(idx, 11) ? 'w-5 bg-indigo-600' : 'w-1.5 bg-slate-300')} />
      ))}
    </span>
  ) : null;

const Welcome: React.FC<NavProps & { tour: TourDef }> = ({ tour, ...nav }) => {
  const navigate = useNavigate();
  useKeys(nav);
  const w = tour.welcome!;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px] animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="relative w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl animate-scale-in sm:p-7">
        <button type="button" onClick={nav.close} className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Đóng hướng dẫn">
          <X className="h-5 w-5" />
        </button>
        <div className="flex h-32 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 via-amber-50 to-rose-50">
          <OwlMascotIcon size={96} className="animate-float" />
        </div>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-700">{w.eyebrow}</p>
        <h2 id="tour-title" className="mt-1 font-display text-2xl font-extrabold text-slate-900">
          {w.title}
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{w.body}</p>
        {!!w.tiles?.length && (
          <div className="mt-5 grid grid-cols-4 gap-2">
            {w.tiles.map((t) => (
              <button
                key={t.to}
                type="button"
                onClick={() => {
                  nav.close();
                  navigate(t.to);
                }}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-1 py-3 text-[12px] font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:text-indigo-700"
              >
                <t.icon className="h-5 w-5 text-indigo-600" />
                {t.label}
              </button>
            ))}
          </div>
        )}
        <div className="mt-6 flex items-center justify-between gap-3">
          <button type="button" onClick={nav.close} className="text-sm font-medium text-slate-500 hover:text-slate-800">
            Để sau
          </button>
          <Dots idx={nav.idx} total={nav.total} />
          <button type="button" onClick={nav.next} autoFocus className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">
            {nav.total > 1 ? 'Xem hướng dẫn' : 'Bắt đầu'} <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

const PAD = 8;
const CARD_W = 340;

const Spotlight: React.FC<NavProps & { step: TourStep }> = ({ step, ...nav }) => {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(180);
  useKeys(nav);

  // cuộn tới phần tử rồi đo; đo lại khi cuộn / đổi kích thước
  useEffect(() => {
    const el = findTarget(step.target);
    if (!el) return void nav.next();
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setRect(el.getBoundingClientRect()));
    };
    const t = setTimeout(measure, 380);
    measure();
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.target]);
  useLayoutEffect(() => {
    if (card.current) setCardH(card.current.offsetHeight);
  }, [step, rect]);

  const pos = useMemo(() => {
    if (!rect) return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(CARD_W, vw - 24);
    const below = rect.bottom + PAD + 12;
    const above = rect.top - PAD - 12 - cardH;
    const fitsBelow = below + cardH < vh - 12;
    const top = step.placement === 'top' && above > 12 ? above : fitsBelow ? below : above > 12 ? above : Math.max(12, vh - cardH - 12);
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - w / 2), vw - w - 12);
    const arrowLeft = Math.min(Math.max(20, rect.left + rect.width / 2 - left), w - 20);
    return { top, left, w, arrowLeft, arrowUp: top >= rect.bottom };
  }, [rect, cardH, step.placement]);

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-labelledby="tour-step-title">
      {/* lớp chặn bấm vào trang khi đang hướng dẫn */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {rect && (
        <div
          className="pointer-events-none absolute rounded-2xl ring-2 ring-indigo-400 transition-all duration-300 ease-out"
          style={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2, boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.62)' }}
        />
      )}
      {pos && (
        <div ref={card} className="absolute rounded-2xl bg-white p-4 shadow-2xl transition-all duration-300 ease-out animate-fade-up" style={{ top: pos.top, left: pos.left, width: pos.w }}>
          <span aria-hidden className={cn('absolute h-3 w-3 rotate-45 bg-white', pos.arrowUp ? '-top-1.5' : '-bottom-1.5')} style={{ left: pos.arrowLeft - 6 }} />
          <div className="flex items-start gap-3">
            <OwlMascotIcon size={36} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-indigo-700">
                Hướng dẫn · {nav.idx + 1}/{nav.total}
              </p>
              <h3 id="tour-step-title" className="font-display text-base font-bold text-slate-900">
                {step.title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.body}</p>
            </div>
            <button type="button" onClick={nav.close} className="-mr-1 -mt-1 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Đóng hướng dẫn">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            <button type="button" onClick={nav.close} className="text-[13px] font-medium text-slate-500 hover:text-slate-800">
              Bỏ qua
            </button>
            <div className="flex items-center gap-2">
              {nav.idx > 0 && (
                <button type="button" onClick={nav.prev} className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:border-slate-400" aria-label="Bước trước">
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <button type="button" onClick={nav.next} autoFocus className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white hover:bg-indigo-700">
                {nav.idx + 1 < nav.total ? (
                  <>
                    Tiếp theo <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  'Xong'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
