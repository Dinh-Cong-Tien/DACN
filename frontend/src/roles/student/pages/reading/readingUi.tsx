/** Thành phần dùng chung cho các trang Luyện Reading (thanh độ chính xác, chip nhịp giây / câu, nhãn thời gian) */
import React from 'react';
import { Timer } from 'lucide-react';
import { cn } from '@/shared/utils';

/** Màu theo độ chính xác: ≥ 80 xanh, ≥ 60 vàng, còn lại đỏ */
export const accTone = (acc: number | null) => (acc === null ? 'slate' : acc >= 80 ? 'emerald' : acc >= 60 ? 'amber' : 'rose');
const BAR: Record<string, string> = { emerald: 'bg-emerald-500', amber: 'bg-amber-500', rose: 'bg-rose-500', slate: 'bg-slate-300' };
const TEXT: Record<string, string> = { emerald: 'text-emerald-700', amber: 'text-amber-700', rose: 'text-rose-700', slate: 'text-slate-500' };

export const AccuracyBar: React.FC<{ value: number | null; className?: string; label?: boolean }> = ({ value, className, label = true }) => {
  const tone = accTone(value);
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/[0.07]">
        <div className={cn('h-full rounded-full', BAR[tone])} style={{ width: `${value ?? 0}%` }} />
      </div>
      {label && <span className={cn('w-10 shrink-0 text-right text-xs font-semibold tabular-nums', TEXT[tone])}>{value === null ? '—' : `${value}%`}</span>}
    </div>
  );
};

/** Nhịp làm bài so với chuẩn: nhanh hơn / trong chuẩn = xanh, chậm ≤ 1,5 lần = vàng, chậm hơn nữa = đỏ */
export const PaceTag: React.FC<{ avgSec: number | null; targetSec: number; className?: string }> = ({ avgSec, targetSec, className }) => {
  if (avgSec === null) return <span className={cn('text-xs text-slate-400', className)}>Chưa đo</span>;
  const tone = avgSec <= targetSec ? 'emerald' : avgSec <= targetSec * 1.5 ? 'amber' : 'rose';
  const cls = { emerald: 'bg-emerald-500/10 text-emerald-700', amber: 'bg-amber-500/10 text-amber-700', rose: 'bg-rose-500/10 text-rose-700' }[tone];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums', cls, className)} title={`Nhịp chuẩn ${targetSec} giây / câu`}>
      <Timer className="h-3.5 w-3.5" /> {avgSec}s <span className="font-normal opacity-70">/ {targetSec}s</span>
    </span>
  );
};

export const fmtDuration = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)} phút ${sec % 60 ? `${sec % 60} giây` : ''}`.trim() : `${sec} giây`);
export const fmtDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : '');
