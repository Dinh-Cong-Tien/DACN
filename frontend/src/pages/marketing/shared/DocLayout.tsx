import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home, Info, Lightbulb, AlertTriangle, ListTree, ChevronDown } from 'lucide-react';
import { cn } from '@/shared/utils';
import './doc-callout.css';
import { SKILL_GUIDES } from './skillGuides';

/**
 * Bố cục trang tài liệu (kiểu docs): sidebar mục bên trái · bài viết ở giữa · "Mục lục" bên phải có đánh dấu mục đang đọc.
 * Dùng cho trang giới thiệu kỳ thi TOEIC / VSTEP.
 */

/** Mục trong sidebar: là liên kết (to) hoặc mục lớn có mục con (children) — mục lớn bấm để mở/thu gọn */
export interface DocNavItem {
  label: string;
  to?: string;
  children?: DocNavItem[];
}
export interface DocTocItem {
  id: string;
  label: string;
  /** 2 = mục chính, 3 = mục con */
  level: 2 | 3;
}

/** Theo dõi mục đang hiện trên màn hình để tô sáng trong mục lục */
const useActiveHeading = (ids: string[]) => {
  const [active, setActive] = useState(ids[0] ?? '');
  useEffect(() => {
    if (!ids.length) return;
    const onScroll = () => {
      let cur = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) cur = id;
      }
      setActive(cur);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ids.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  return active;
};

const scrollToId = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  const el = document.getElementById(id);
  if (!el) return;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: 'smooth' });
  history.replaceState(null, '', `#${id}`);
};

const containsPath = (it: DocNavItem, here: string): boolean => it.to === here || !!it.children?.some((c) => containsPath(c, here));

/** Một mục sidebar: liên kết, hoặc mục lớn có mũi tên mở/thu gọn danh sách mục con */
const NavNode: React.FC<{ item: DocNavItem; here: string; depth?: number }> = ({ item, here, depth = 0 }) => {
  const hasActive = containsPath(item, here);
  const [open, setOpen] = useState(hasActive);
  useEffect(() => {
    if (hasActive) setOpen(true);
  }, [hasActive]);

  if (item.children?.length) {
    return (
      <li>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={cn(
            'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[14px] leading-snug transition-colors hover:bg-slate-500/10',
            hasActive ? 'font-semibold text-slate-900' : 'text-slate-700'
          )}
        >
          {item.label}
          <ChevronRight className={cn('h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200', open && 'rotate-90')} />
        </button>
        {open && (
          <ul className="mb-1 ml-4 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
            {item.children.map((c) => (
              <NavNode key={c.label} item={c} here={here} depth={depth + 1} />
            ))}
          </ul>
        )}
      </li>
    );
  }
  const on = item.to === here;
  return (
    <li>
      <Link
        to={item.to ?? '#'}
        aria-current={on ? 'page' : undefined}
        className={cn(
          'block rounded-lg px-3 py-1.5 leading-snug transition-colors',
          depth ? 'text-[13.5px]' : 'py-2 text-[14px]',
          on ? 'bg-indigo-500/10 font-semibold text-indigo-700 dark:text-indigo-300' : 'text-slate-600 hover:bg-slate-500/10 hover:text-slate-900'
        )}
      >
        {item.label}
      </Link>
    </li>
  );
};

const TocList: React.FC<{ toc: DocTocItem[]; active: string }> = ({ toc, active }) => (
  <ul className="space-y-0.5 border-l border-slate-200">
    {toc.map((t) => (
      <li key={t.id}>
        <a
          href={`#${t.id}`}
          onClick={scrollToId(t.id)}
          className={cn(
            '-ml-px block border-l-2 py-1 text-[13px] leading-snug transition-colors',
            t.level === 3 ? 'pl-6' : 'pl-3',
            active === t.id ? 'border-indigo-600 font-semibold text-indigo-700 dark:border-indigo-400 dark:text-indigo-300' : 'border-transparent text-slate-500 hover:text-slate-900'
          )}
        >
          {t.label}
        </a>
      </li>
    ))}
  </ul>
);

export const DocLayout: React.FC<{
  crumbs: { label: string; to?: string }[];
  title: React.ReactNode;
  lead: React.ReactNode;
  nav: DocNavItem[];
  toc: DocTocItem[];
  /** Hàng nút hành động ngay dưới phần mở đầu */
  actions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ crumbs, title, lead, nav, toc, actions, children }) => {
  const { pathname, search } = useLocation();
  const here = pathname + search;
  const active = useActiveHeading(toc.map((t) => t.id));
  const [tocOpen, setTocOpen] = useState(false);

  return (
    <div className="bg-page">
      <div className="mx-auto grid max-w-[90rem] gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:px-8 xl:grid-cols-[15rem_minmax(0,1fr)_14rem]">
        {/* Sidebar trái */}
        <aside className="hidden lg:block">
          <nav className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-8 pr-2" aria-label="Mục tài liệu">
            <ul className="space-y-0.5">
              {nav.map((it) => (
                <NavNode key={it.label} item={it} here={here} />
              ))}
            </ul>
          </nav>
        </aside>

        {/* Bài viết */}
        <article className="min-w-0 max-w-3xl">
          <nav className="flex flex-wrap items-center gap-1.5 text-[13px]" aria-label="Breadcrumb">
            <Link to="/" className="text-slate-500 hover:text-slate-900" aria-label="Trang chủ">
              <Home className="h-4 w-4" />
            </Link>
            {crumbs.map((c) => (
              <React.Fragment key={c.label}>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                {c.to ? (
                  <Link to={c.to} className="text-slate-500 hover:text-slate-900">
                    {c.label}
                  </Link>
                ) : (
                  <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">{c.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
          <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">{title}</h1>
          <div className="mt-4 border-l-4 border-slate-200 pl-4 text-[15px] leading-relaxed text-slate-600">{lead}</div>
          {actions && <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>}

          {/* Mục lục gọn cho màn hình nhỏ */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-white xl:hidden">
            <button type="button" onClick={() => setTocOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-slate-800">
              <span className="flex items-center gap-2">
                <ListTree className="h-4 w-4" /> Mục lục
              </span>
              <ChevronDown className={cn('h-4 w-4 transition-transform', tocOpen && 'rotate-180')} />
            </button>
            {tocOpen && (
              <div className="border-t border-slate-200 px-4 py-3">
                <TocList toc={toc} active={active} />
              </div>
            )}
          </div>

          <div className="doc-body mt-10 space-y-14">{children}</div>
        </article>

        {/* Mục lục bên phải */}
        <aside className="hidden xl:block">
          <div className="sticky top-24">
            <p className="mb-3 text-[13px] font-semibold text-slate-900">Mục lục</p>
            <TocList toc={toc} active={active} />
          </div>
        </aside>
      </div>
    </div>
  );
};

/** Mục chính (h2) */
export const DocSection: React.FC<{ id: string; title: React.ReactNode; children: React.ReactNode }> = ({ id, title, children }) => (
  <section id={id} className="scroll-mt-24">
    <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
    <div className="mt-4 space-y-5 text-[15px] leading-relaxed text-slate-700">{children}</div>
  </section>
);

/** Mục con (h3) */
export const DocSub: React.FC<{ id?: string; title: React.ReactNode; children: React.ReactNode }> = ({ id, title, children }) => (
  <div id={id} className="scroll-mt-24 pt-2">
    <h3 className="text-lg font-bold text-slate-900">{title}</h3>
    <div className="mt-3 space-y-3">{children}</div>
  </div>
);

const CALLOUT = { info: Info, tip: Lightbulb, warn: AlertTriangle };

/** Hộp ghi chú: XEM NHANH / LƯU Ý / MẸO — nền nhạt, vạch màu mảnh (style ở doc-callout.css) */
export const Callout: React.FC<{ tone?: keyof typeof CALLOUT; title: string; children: React.ReactNode }> = ({ tone = 'info', title, children }) => {
  const Icon = CALLOUT[tone];
  return (
    <div className={`doc-callout doc-callout--${tone}`}>
      <p className="doc-callout__title">
        <Icon className="h-4 w-4" /> {title}
      </p>
      {children}
    </div>
  );
};

/** Danh sách gạch đầu dòng */
export const DocList: React.FC<{ items: React.ReactNode[]; ordered?: boolean }> = ({ items, ordered }) => {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={cn('space-y-1.5 pl-5', ordered ? 'list-decimal marker:font-semibold marker:text-indigo-600' : 'list-disc marker:text-slate-400')}>
      {items.map((it, i) => (
        <li key={i} className="pl-1">
          {it}
        </li>
      ))}
    </Tag>
  );
};

/** Bảng dữ liệu gọn trong bài */
export const DocTable: React.FC<{ head: string[]; rows: React.ReactNode[][]; minWidth?: number }> = ({ head, rows, minWidth = 560 }) => (
  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
    <table className="w-full text-sm" style={{ minWidth }}>
      <thead className="bg-slate-50 text-left text-[13px] text-slate-500">
        <tr>
          {head.map((h) => (
            <th key={h} className="whitespace-nowrap px-4 py-2.5 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200">
        {rows.map((r, i) => (
          <tr key={i} className="align-top">
            {r.map((c, j) => (
              <td key={j} className={cn('px-4 py-3', j === 0 ? 'whitespace-nowrap font-semibold text-slate-900' : 'text-slate-700')}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** Liên kết trong bài (chữ xanh, có gạch chân khi rê chuột) */
export const DocLink: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className="font-semibold text-indigo-700 underline-offset-4 hover:underline">
    {children}
  </Link>
);

/** Tên ngắn cho bài trong sidebar: "TOEIC là gì? Phân biệt…" → "TOEIC là gì?", "Đăng ký thi TOEIC: địa điểm…" → "Đăng ký thi TOEIC" */
export const shortTitle = (t: string) => {
  const q = t.indexOf('?');
  const c = t.indexOf(':');
  if (q > 0 && (c < 0 || q < c)) return t.slice(0, q + 1);
  if (c > 0) return t.slice(0, c);
  return t;
};

/** Gom 8 bài tìm hiểu kỳ thi (đã xếp theo thứ tự đọc) thành các mục lớn */
const GUIDE_GROUPS: { label: string; take: number }[] = [
  { label: 'Tổng quan kỳ thi', take: 3 },
  { label: 'Đăng ký & ngày thi', take: 2 },
  { label: 'Chứng chỉ & mức điểm', take: 2 },
  { label: 'Ôn thi', take: 99 },
];

/** Sidebar trang giới thiệu: Giới thiệu chung · các mục lớn chứa bài tìm hiểu · Hướng dẫn ôn thi theo kỹ năng (tất cả mở ngay trong trang qua ?bai=) */
export const examDocNav = (exam: 'TOEIC' | 'VSTEP', guides: { slug: string; title: string }[]): DocNavItem[] => {
  const base = exam === 'TOEIC' ? '/toeic' : '/vstep';
  const groups: DocNavItem[] = [];
  let k = 0;
  for (const g of GUIDE_GROUPS) {
    const part = guides.slice(k, k + g.take);
    k += g.take;
    if (!part.length) continue;
    const children = part.map((p) => ({ label: shortTitle(p.title), to: `${base}?bai=${p.slug}` }));
    groups.push(children.length === 1 ? children[0] : { label: g.label, children });
  }
  return [
    { label: 'Giới thiệu chung', to: base },
    ...groups,
    { label: 'Hướng dẫn ôn thi', children: SKILL_GUIDES[exam].map((g) => ({ label: g.label, to: `${base}?bai=${g.slug}` })) },
  ];
};
