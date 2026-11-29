/**
 * Kết quả chấm sơ bộ của AI: điểm tổng + 4 tiêu chí (kèm nhận xét), điểm mạnh / cần cải thiện, lỗi cần sửa (trích nguyên văn → cách sửa),
 * câu viết lại hay hơn. Dùng chung cho trang Luyện Viết, Luyện Nói và màn chấm bài của giáo viên (compact).
 */
import React, { useState } from 'react';
import { ArrowRight, Bot, ChevronDown, Sparkles, ThumbsUp, TrendingUp } from 'lucide-react';
import type { AiFeedback } from '@/shared/api/aiGrading';
import { cn } from '@/shared/utils';

const ERR: Record<string, { label: string; cls: string }> = {
  GRAMMAR: { label: 'Ngữ pháp', cls: 'bg-rose-500/10 text-rose-700' },
  VOCABULARY: { label: 'Từ vựng', cls: 'bg-amber-500/15 text-amber-800' },
  SPELLING: { label: 'Chính tả', cls: 'bg-sky-500/10 text-sky-700' },
  COHESION: { label: 'Liên kết', cls: 'bg-violet-500/10 text-violet-700' },
  TASK: { label: 'Yêu cầu đề', cls: 'bg-slate-500/10 text-slate-700' },
};
const tone = (s: number) => (s >= 8.5 ? 'bg-emerald-500' : s >= 6 ? 'bg-indigo-500' : s >= 4 ? 'bg-amber-500' : 'bg-rose-500');
const band = (s: number) => (s >= 8.5 ? 'C1' : s >= 6 ? 'B2' : s >= 4 ? 'B1' : 'Dưới B1');

export const AiFeedbackPanel: React.FC<{ data: AiFeedback; compact?: boolean; title?: string }> = ({ data, compact, title }) => {
  const [open, setOpen] = useState(!compact);
  return (
    <section className="overflow-hidden rounded-2xl border border-indigo-500/30 bg-white">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-indigo-500/[0.05] px-5 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <Bot className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{title ?? 'AI chấm sơ bộ'}</p>
          <p className="text-[12px] text-slate-500">
            Điểm tham khảo theo rubric VSTEP · {data.wordCount} từ{data.minWords ? ` / tối thiểu ${data.minWords}` : ''} · giáo viên sẽ chấm chính thức
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
            {data.total}
            <span className="text-base font-semibold text-slate-400">/10</span>
          </p>
          <p className="text-[11px] font-semibold text-indigo-700">≈ {band(data.total)}</p>
        </div>
      </header>

      <div className="space-y-4 p-5">
        {/* 4 tiêu chí */}
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.criteria.map((c) => (
            <li key={c.key}>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="font-semibold text-slate-800">{c.label}</span>
                <span className="font-bold tabular-nums text-slate-900">{c.score}</span>
              </div>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-500/15">
                <span className={cn('block h-full rounded-full', tone(c.score))} style={{ width: `${c.score * 10}%` }} />
              </span>
              {!compact && c.comment && <p className="mt-1 text-[12px] leading-snug text-slate-500">{c.comment}</p>}
            </li>
          ))}
        </ul>
        {data.pronunciationEstimated && <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-[12px] text-amber-800">Bài Nói được chấm trên bản chép lời tự động — điểm Phát âm chỉ là ước lượng; giáo viên nghe file ghi âm để chấm chính xác.</p>}
        {data.overall && <p className="text-[14px] leading-relaxed text-slate-700">{data.overall}</p>}

        {compact && (
          <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 text-[13px] font-semibold text-indigo-700">
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} /> {open ? 'Thu gọn' : `Xem chi tiết · ${data.errors.length} lỗi`}
          </button>
        )}

        {open && (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700">
                  <ThumbsUp className="h-3.5 w-3.5" /> Điểm mạnh
                </p>
                <ul className="list-disc space-y-1 pl-5 text-[13px] text-slate-700">
                  {data.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700">
                  <TrendingUp className="h-3.5 w-3.5" /> Cần cải thiện
                </p>
                <ul className="list-disc space-y-1 pl-5 text-[13px] text-slate-700">
                  {data.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            {data.errors.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Lỗi cần sửa ({data.errors.length})</p>
                <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {data.errors.map((e, i) => (
                    <li key={i} className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-[14px]">
                        <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-semibold', ERR[e.type]?.cls ?? ERR.TASK.cls)}>{ERR[e.type]?.label ?? e.type}</span>
                        <span className="text-rose-600 line-through decoration-rose-400">{e.quote}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <span className="font-semibold text-emerald-700">{e.correction}</span>
                      </div>
                      <p className="mt-0.5 text-[12px] text-slate-500">{e.explanation}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.suggestions.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-700">
                  <Sparkles className="h-3.5 w-3.5" /> Viết lại hay hơn
                </p>
                <ul className="space-y-2">
                  {data.suggestions.map((s, i) => (
                    <li key={i} className="rounded-xl bg-indigo-500/[0.05] px-4 py-3 text-[14px]">
                      <p className="text-slate-500">{s.original}</p>
                      <p className="mt-1 font-semibold text-slate-900">→ {s.improved}</p>
                      <p className="mt-1 text-[12px] text-slate-500">{s.why}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.transcript && (
              <details className="text-[13px] text-slate-600">
                <summary className="cursor-pointer font-semibold text-slate-700">Bản chép lời đã chấm</summary>
                <p className="mt-2 whitespace-pre-line rounded-lg bg-slate-500/[0.05] p-3">{data.transcript}</p>
              </details>
            )}
          </>
        )}
        <p className="text-[11px] text-slate-400">Chấm bởi {data.model} · có thể sai, chỉ để tham khảo.</p>
      </div>
    </section>
  );
};
