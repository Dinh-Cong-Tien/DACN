/**
 * Part 5 theo chủ điểm — /app/reading/part-5.
 * Chủ điểm ngữ pháp + nhóm từ vựng (gom theo nhóm), số câu trong kho, độ chính xác + nhịp của tôi; chọn số câu rồi luyện.
 * Câu được chọn ưu tiên: chưa làm → đã sai → đã đúng lâu nhất (backend).
 */
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, PageHeader, Skeleton, FuzzyMark } from '@/shared/components/ui';
import { useReadingOverview, type ReadingTopic } from '@/shared/api/reading';
import { cn } from '@/shared/utils';
import { AccuracyBar, PaceTag } from './readingUi';
import { fuzzySearch } from '@toeic-vstep/shared';

type Filter = 'ALL' | 'NEW' | 'WEAK' | 'GOOD';
const FILTERS: { v: Filter; label: string; test: (t: ReadingTopic) => boolean }[] = [
  { v: 'ALL', label: 'Tất cả', test: () => true },
  { v: 'WEAK', label: 'Cần luyện (< 70%)', test: (t) => t.accuracy !== null && t.accuracy < 70 },
  { v: 'NEW', label: 'Chưa luyện', test: (t) => t.answered === 0 },
  { v: 'GOOD', label: 'Đã vững (≥ 85%)', test: (t) => t.accuracy !== null && t.accuracy >= 85 },
];
const SIZES = [10, 15, 20];

export const StudentReadingTopicsPage: React.FC = () => {
  useDocumentTitle('Part 5 theo chủ điểm');
  const { data: o, isLoading } = useReadingOverview();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [q, setQ] = useState('');
  const [size, setSize] = useState(10);

  const topics = o?.topics ?? [];
  const searched = useMemo(() => {
    const f = FILTERS.find((x) => x.v === filter)!;
    return fuzzySearch(topics.filter((t) => f.test(t)), q, (t) => t.title);
  }, [topics, filter, q]);
  const fuzzy = searched.fuzzy;
  const groups = useMemo(() => {
    const list = searched.items;
    const out: { name: string; items: ReadingTopic[] }[] = [];
    for (const t of list) {
      const g = out.find((x) => x.name === t.category) ?? (out.push({ name: t.category, items: [] }), out[out.length - 1]);
      g.items.push(t);
    }
    return out;
  }, [topics, filter, q]);
  const practiced = topics.filter((t) => t.answered > 0);
  const avg = practiced.length ? Math.round(practiced.reduce((s, t) => s + t.correct, 0) / Math.max(1, practiced.reduce((s, t) => s + t.answered, 0)) * 100) : null;
  const pace = o?.pace.PART_5 ?? 20;

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Reading TOEIC', to: '/app/reading' }, { label: 'Part 5 theo chủ điểm' }]} title="Part 5 theo chủ điểm" />
      <p className="-mt-4 mb-6 max-w-2xl text-sm text-slate-500">Mỗi phiên lấy câu chưa làm trước, rồi tới câu từng sai. Trả lời xong xem ngay giải thích; câu sai tự vào Sổ tay lỗi sai.</p>

      {/* Tóm tắt + chọn số câu */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Chủ điểm đã luyện</p>
          <p className="font-display text-xl font-bold tabular-nums text-slate-900">
            {practiced.length}/{topics.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Độ chính xác chung</p>
          <p className="font-display text-xl font-bold tabular-nums text-slate-900">{avg === null ? '—' : `${avg}%`}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Số câu mỗi phiên</p>
          <div className="mt-1 inline-flex rounded-lg border border-slate-900/15 p-0.5" role="radiogroup" aria-label="Số câu mỗi phiên">
            {SIZES.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={size === n} onClick={() => setSize(n)} className={cn('rounded-md px-3 py-1 text-sm font-semibold tabular-nums', size === n ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}>
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button key={f.v} type="button" onClick={() => setFilter(f.v)} className={cn('rounded-full border px-3 py-1 text-xs font-semibold', filter === f.v ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400')}>
              {f.label} <span className="tabular-nums opacity-70">{topics.filter(f.test).length}</span>
            </button>
          ))}
        </div>
        <label className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm chủ điểm…" className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 outline-none focus:border-slate-400" />
          <FuzzyMark show={fuzzy} />
        </label>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : groups.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-500">Không có chủ điểm phù hợp bộ lọc.</p>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.name} className="rounded-2xl border border-slate-200 bg-white">
              <p className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">
                {g.name} <span className="font-normal text-slate-500">· {g.items.length} chủ điểm</span>
              </p>
              <ul className="divide-y divide-slate-200">
                {g.items.map((t) => (
                  <li key={t.tagId} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-3 md:grid-cols-[1fr_180px_110px_auto]">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{t.title}</p>
                      <p className="text-xs text-slate-500">
                        {t.questions} câu trong kho{t.answered ? ` · đã làm ${t.answered}` : ''}
                      </p>
                    </div>
                    <AccuracyBar value={t.accuracy} className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto" />
                    <div className="max-md:hidden">{t.answered ? <PaceTag avgSec={t.avgSec} targetSec={pace} /> : <span className="text-xs text-slate-400">Chưa luyện</span>}</div>
                    <Button size="sm" variant={t.accuracy !== null && t.accuracy < 70 ? 'primary' : 'outline'} onClick={() => navigate(`/app/reading/luyen?kind=P5_TOPIC&tag=${t.tagId}&n=${size}`)}>
                      Luyện {size} câu
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
