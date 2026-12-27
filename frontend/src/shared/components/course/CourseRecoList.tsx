import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, Sparkles } from 'lucide-react';
import { courseHref } from '@/shared/api/catalog';
import type { RecoItem } from '@/shared/api/courseReco';
import { Img } from '@/shared/components/media/Img';
import { CourseCover } from '@/shared/components/media/CourseCover';
import { TRACK_LABEL } from '@/shared/types';
import { cn } from '@/shared/utils';

/** Thẻ khoá học gợi ý: bìa, tên, số bài, lý do gợi ý chính; khoá chưa ở lớp → nhãn "Cần mã lớp" */
export const CourseRecoCard: React.FC<{ item: RecoItem; className?: string }> = ({ item, className }) => {
  const c = item.course;
  const meta = [`${c.lessonsCount} bài`, c.durationHours ? `${c.durationHours} giờ` : null, c.level].filter(Boolean).join(' · ');
  return (
    <Link
      to={courseHref(c)}
      className={cn('group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-slate-400', className)}
    >
      <Img
        src={c.coverUrl}
        alt={c.title}
        ratio="video"
        fallbackClass="bg-slate-200"
        fallback={<CourseCover course={c} className="!p-4 [&_.course-cover__icon]:h-24 [&_.course-cover__icon]:w-24 [&_.course-cover__title]:text-lg" />}
        className="transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{[c.track && TRACK_LABEL[c.track], c.trackGroup].filter(Boolean).join(' · ') || 'Khoá học'}</p>
        <h3 className="mt-1 line-clamp-2 font-display text-[15px] font-bold leading-snug text-slate-900 group-hover:text-indigo-700">{c.title}</h3>
        <p className="mt-1 text-[12px] tabular-nums text-slate-500">{meta}</p>
        {item.reasons[0] && (
          <p className="mt-3 flex items-start gap-1.5 border-t border-slate-200 pt-3 text-[12.5px] leading-snug text-slate-600" title={item.reasons.join(' · ')}>
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden />
            <span className="line-clamp-2">{item.reasons[0]}</span>
          </p>
        )}
        {!item.accessible && (
          <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
            <Lock className="h-3 w-3" aria-hidden /> Cần mã lớp để học
          </span>
        )}
      </div>
    </Link>
  );
};

/**
 * Hàng khoá học gợi ý: điện thoại cuộn ngang (snap), màn rộng chia lưới.
 * Dùng cho "Gợi ý cho bạn" (trang Khoá học, Tổng quan) và "Khoá học liên quan" (trang chi tiết khoá).
 */
export const CourseRecoList: React.FC<{
  eyebrow?: string;
  title: string;
  lead?: React.ReactNode;
  items: RecoItem[];
  loading?: boolean;
  /** số cột trên màn rộng */
  cols?: 3 | 4;
  /** liên kết góc phải tiêu đề (vd "Tất cả khoá học") */
  action?: React.ReactNode;
  className?: string;
}> = ({ eyebrow, title, lead, items, loading, cols = 4, action, className }) => {
  if (!loading && !items.length) return null;
  return (
    <section aria-label={title} className={cn('min-w-0', className)}>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-indigo-700">{eyebrow}</p>}
          <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-slate-900 md:text-2xl">{title}</h2>
          {lead && <p className="mt-1 text-[13px] text-slate-500">{lead}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn('mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:grid sm:snap-none sm:overflow-visible sm:pb-0', 'sm:grid-cols-2', cols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {loading
          ? Array.from({ length: cols }, (_, i) => <div key={i} className="h-64 w-[72%] shrink-0 animate-pulse rounded-2xl border border-slate-200 bg-white sm:w-auto" />)
          : items.map((it) => <CourseRecoCard key={it.course.id} item={it} className="w-[72%] shrink-0 snap-start sm:w-auto" />)}
      </div>
    </section>
  );
};
