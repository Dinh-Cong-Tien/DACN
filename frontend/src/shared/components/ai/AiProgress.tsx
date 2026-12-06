/**
 * Tiến bộ Viết / Nói theo từng tiêu chí rubric qua các lần chấm (AI nháp + giáo viên chấm chính thức).
 * Mỗi tiêu chí một dòng: đường xu hướng, điểm gần nhất, thay đổi so với lần đầu; tiêu chí yếu nhất được nêu để tập trung.
 * Dữ liệu: GET /learner/ai/history?kind=… (backend ai-grading.ts).
 */
import React from 'react';
import { ArrowDownRight, ArrowUpRight, LineChart, Minus } from 'lucide-react';
import { useAiHistory } from '@/shared/api/aiGrading';
import { Sparkline } from '@/shared/components/ui';
import { cn } from '@/shared/utils';

const fmt = (x: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: 1 });

export const AiProgress: React.FC<{ kind: 'WRITING' | 'SPEAKING' }> = ({ kind }) => {
  const { data } = useAiHistory(kind);
  if (!data || data.points.length < 2) return null;
  const rows = [
    { key: '__total', label: 'Điểm tổng', values: data.points.map((p) => p.total) },
    ...data.criteria.map((c) => ({ key: c.key, label: c.label, values: data.points.map((p) => p.criteria[c.key]).filter((v): v is number => typeof v === 'number') })),
  ].filter((r) => r.values.length >= 2);
  const crit = rows.slice(1);
  const weakest = crit.length ? [...crit].sort((a, b) => a.values.at(-1)! - b.values.at(-1)!)[0] : null;
  const teacher = data.points.filter((p) => p.source === 'TEACHER').length;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
          <LineChart className="h-5 w-5 text-indigo-600" /> Tiến bộ theo tiêu chí
        </h2>
        <span className="text-[12px] text-slate-500">
          {data.points.length} lần chấm · {teacher} giáo viên, {data.points.length - teacher} AI
        </span>
      </div>
      <ul className="mt-4 divide-y divide-slate-200">
        {rows.map((r) => {
          const first = r.values[0];
          const last = r.values.at(-1)!;
          const d = Math.round((last - first) * 10) / 10;
          const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
          return (
            <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_96px_auto] items-center gap-3 py-2.5 sm:grid-cols-[minmax(0,200px)_1fr_auto]">
              <span className={cn('truncate text-[13px]', r.key === '__total' ? 'font-semibold text-slate-900' : 'text-slate-700')} title={r.label}>
                {r.label}
              </span>
              <Sparkline data={r.values} width={240} height={28} tone="indigo" className="w-full [&>svg]:w-full" />
              <span className="text-right text-[13px] tabular-nums">
                <b className="text-slate-900">{fmt(last)}</b>
                <span className={cn('ml-2 inline-flex items-center gap-0.5 text-[12px] font-semibold', d > 0 ? 'text-emerald-700' : d < 0 ? 'text-rose-600' : 'text-slate-400')}>
                  <Icon className="h-3.5 w-3.5" />
                  {d > 0 ? '+' : ''}
                  {fmt(d)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {weakest && (
        <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-[13px] text-amber-800">
          Tiêu chí thấp nhất lần gần đây: <b>{weakest.label}</b> ({fmt(weakest.values.at(-1)!)}). Đọc lại nhận xét của tiêu chí này và học bài mẫu nâng bậc ở lần chấm gần nhất.
        </p>
      )}
      <p className="mt-2 text-[11px] text-slate-400">So với lần chấm đầu tiên. Điểm AI là tham khảo — điểm giáo viên là chính thức.</p>
    </section>
  );
};
