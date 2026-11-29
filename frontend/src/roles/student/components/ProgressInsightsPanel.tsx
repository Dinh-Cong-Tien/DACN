/**
 * Đầu trang Tiến độ: điểm dự đoán TOEIC / VSTEP (từng kỹ năng, khoảng dao động, độ tin cậy, so với mục tiêu) + gợi ý tuần này.
 * Số liệu tính ở backend (insights.ts) từ 30 ngày luyện gần nhất và đề full gần nhất.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Clock, FileText, Lightbulb, Rocket, Target } from 'lucide-react';
import type { Confidence, ProgressInsights } from '@/shared/api/learner';
import { vstepBandOf } from '@/shared/utils/questionTypes';
import { cn } from '@/shared/utils';

const CONF: Record<Confidence, { label: string; cls: string }> = {
  LOW: { label: 'Độ tin cậy thấp', cls: 'bg-slate-500/10 text-slate-600' },
  MEDIUM: { label: 'Độ tin cậy vừa', cls: 'bg-amber-500/15 text-amber-700' },
  HIGH: { label: 'Độ tin cậy cao', cls: 'bg-emerald-500/15 text-emerald-700' },
};
const TIP_ICON = { WEAK: Target, REVIEW: CalendarClock, TEST: FileText, TIME: Clock, START: Rocket } as const;

const Skill: React.FC<{ label: string; value: number | null; max: number }> = ({ label, value, max }) => (
  <div>
    <div className="flex items-baseline justify-between text-[12px]">
      <span className="text-slate-500">{label}</span>
      <span className="tabular-nums text-slate-900">{value === null ? <span className="text-slate-400">chưa có</span> : <b>{value}</b>}</span>
    </div>
    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-500/15">
      <span className="block h-full rounded-full bg-indigo-500" style={{ width: `${value === null ? 0 : (value / max) * 100}%` }} />
    </span>
  </div>
);

export const ProgressInsightsPanel: React.FC<{ data?: ProgressInsights }> = ({ data }) => {
  if (!data) return null;
  const { toeic, vstep, tips, target } = data;
  const targetNum = target?.score ? Number(target.score) : NaN;
  return (
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900">Điểm dự đoán nếu thi hôm nay</h2>
          <span className="text-[12px] text-slate-500">Từ 30 ngày luyện gần nhất + đề full gần nhất</span>
        </div>
        {!toeic && !vstep && <p className="mt-4 text-sm text-slate-500">Chưa đủ dữ liệu. Làm ít nhất 10 câu Nghe hoặc Đọc (hoặc 1 đề thi thử) để có điểm dự đoán.</p>}
        <div className={cn('mt-4 grid gap-4', toeic && vstep && 'md:grid-cols-2')}>
          {toeic && (
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">TOEIC</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', CONF[toeic.confidence].cls)}>{CONF[toeic.confidence].label}</span>
              </div>
              <p className="mt-1 font-display text-4xl font-extrabold tabular-nums text-slate-900">
                {toeic.total ?? '—'}
                <span className="ml-1 text-base font-semibold text-slate-400">/ 990</span>
              </p>
              {toeic.total !== null && (
                <p className="text-[12px] text-slate-500">
                  khoảng {Math.max(10, toeic.total - toeic.range)}–{Math.min(990, toeic.total + toeic.range)}
                  {target?.examType === 'TOEIC' && targetNum ? ` · mục tiêu ${targetNum} (${toeic.total >= targetNum ? 'đã đạt' : `còn ${targetNum - toeic.total}`})` : ''}
                </p>
              )}
              <div className="mt-3 space-y-2">
                <Skill label="Listening" value={toeic.listening} max={495} />
                <Skill label="Reading" value={toeic.reading} max={495} />
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                Dựa trên {toeic.basis.questions.toLocaleString('vi-VN')} câu{toeic.basis.fullTest ? ' + đề full gần nhất' : ''}
              </p>
            </div>
          )}
          {vstep && (
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">VSTEP</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', CONF[vstep.confidence].cls)}>{CONF[vstep.confidence].label}</span>
              </div>
              <p className="mt-1 font-display text-4xl font-extrabold tabular-nums text-slate-900">
                {vstep.total ?? '—'}
                <span className="ml-1 text-base font-semibold text-slate-400">/ 10</span>
                {vstep.total !== null && <span className="ml-2 align-middle rounded-full bg-indigo-500/10 px-2 py-0.5 text-sm font-semibold text-indigo-700">{vstepBandOf(vstep.total).label}</span>}
              </p>
              <p className="text-[12px] text-slate-500">
                {vstep.complete ? `khoảng ±${vstep.range} điểm` : 'Chưa đủ 4 kỹ năng — điểm tổng tính trên các kỹ năng đã có'}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                <Skill label="Nghe" value={vstep.listening} max={10} />
                <Skill label="Đọc" value={vstep.reading} max={10} />
                <Skill label="Viết" value={vstep.writing} max={10} />
                <Skill label="Nói" value={vstep.speaking} max={10} />
              </div>
              <p className="mt-2 text-[11px] text-slate-400">Viết, Nói: điểm giáo viên chấm gần nhất trong đề full</p>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
          <Lightbulb className="h-5 w-5 text-amber-500" /> Tuần này nên luyện gì
        </h2>
        {tips.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Bạn đang đi đúng nhịp — tiếp tục lộ trình và làm đề thi thử định kỳ.</p>
        ) : (
          <ol className="mt-3 space-y-2.5">
            {tips.map((t, i) => {
              const Icon = TIP_ICON[t.kind];
              return (
                <li key={i}>
                  <Link to={t.to} className="group flex gap-3 rounded-xl border border-slate-200 p-3 transition-colors hover:border-slate-400">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900 group-hover:text-indigo-700">{t.title}</span>
                      <span className="block text-[12px] leading-snug text-slate-500">{t.detail}</span>
                    </span>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 group-hover:text-slate-900" />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
};
