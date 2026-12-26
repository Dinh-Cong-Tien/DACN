/**
 * Luyện dịch Việt → Anh — /app/translation?nhom=GRAMMAR|LETTER|ESSAY
 * Ba nhóm: cấu trúc ngữ pháp (câu đơn, có gợi ý) · dịch thư Task 1 · dịch bài luận Task 2 (theo B1–C1 và dạng bài).
 * Lọc theo cấp độ, dạng bài, trạng thái, tìm kiếm; mỗi bài hiện số câu đạt / tổng câu.
 */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Languages, Search } from 'lucide-react';
import { useDocumentTitle, useParamState } from '@/shared/hooks';
import { PageHeader, Skeleton, FuzzyMark } from '@/shared/components/ui';
import { useTranslationLessons, type TranslationGroup, type TranslationLessonSummary } from '@/shared/api/vstepPractice';
import { cn } from '@/shared/utils';
import { fuzzySearch } from '@toeic-vstep/shared';

const GROUPS: { v: TranslationGroup; label: string; desc: string }[] = [
  { v: 'GRAMMAR', label: 'Cấu trúc ngữ pháp', desc: 'Dịch câu đơn để luyện thì, từ loại, mệnh đề, cấu trúc nâng cao. Mỗi câu có gợi ý cấu trúc cần dùng.' },
  { v: 'LETTER', label: 'Dịch thư (Task 1)', desc: 'Dịch trọn một lá thư trang trọng hoặc thân mật theo đề Writing Task 1, từng câu một.' },
  { v: 'ESSAY', label: 'Dịch bài luận (Task 2)', desc: 'Dịch trọn bài luận 250 từ theo 6 dạng đề Writing Task 2 — học cách mở bài, nêu ý, kết bài.' },
];
type Status = 'ALL' | 'NEW' | 'DOING' | 'DONE';
const statusOf = (l: TranslationLessonSummary): Exclude<Status, 'ALL'> => (l.progress.done >= l.progress.total ? 'DONE' : l.progress.tried ? 'DOING' : 'NEW');

const chip = (on: boolean) => cn('rounded-full border px-3 py-1 text-xs font-semibold', on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-400');

export const StudentTranslationPage: React.FC = () => {
  useDocumentTitle('Luyện dịch Việt – Anh');
  const { data: all = [], isLoading } = useTranslationLessons();
  const [group, setGroup] = useParamState<TranslationGroup>('nhom', ['GRAMMAR', 'LETTER', 'ESSAY'], 'GRAMMAR');
  const [level, setLevel] = useState<string>('ALL');
  const [type, setType] = useState<string>('ALL');
  const [status, setStatus] = useState<Status>('ALL');
  const [q, setQ] = useState('');
  React.useEffect(() => {
    setLevel('ALL');
    setType('ALL');
  }, [group]);

  const inGroup = useMemo(() => all.filter((l) => l.group === group), [all, group]);
  const types = useMemo(() => [...new Set(inGroup.map((l) => l.type).filter(Boolean))] as string[], [inGroup]);
  const { items: list, fuzzy } = fuzzySearch(
    inGroup.filter((l) => (level === 'ALL' || l.level === level) && (type === 'ALL' || l.type === type) && (status === 'ALL' || statusOf(l) === status)),
    q,
    (l) => l.title
  );
  const done = all.reduce((a, l) => a + l.progress.done, 0);
  const total = all.reduce((a, l) => a + l.progress.total, 0);
  const resume = [...all].filter((l) => l.progress.updatedAt && statusOf(l) !== 'DONE').sort((a, b) => Date.parse(b.progress.updatedAt!) - Date.parse(a.progress.updatedAt!))[0];
  const g = GROUPS.find((x) => x.v === group)!;

  return (
    <div className="space-y-6">
      <PageHeader crumbs={[{ label: 'Luyện bổ trợ', to: '/app/vstep-extras' }, { label: 'Luyện dịch' }]} title="Luyện dịch Việt → Anh" icon={<Languages />} description="Dịch câu tiếng Việt sang tiếng Anh, hệ thống so với câu mẫu từng từ. Củng cố ngữ pháp, từ vựng và cách diễn đạt cho bài Viết VSTEP." />

      {/* Tổng quan + học tiếp */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_1.4fr]">
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Câu đã dịch đạt (≥ 70 điểm)</p>
          <p className="font-display text-2xl font-bold tabular-nums text-slate-900">
            {done}
            <span className="text-base text-slate-400">/{total}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Bài đã hoàn thành</p>
          <p className="font-display text-2xl font-bold tabular-nums text-slate-900">
            {all.filter((l) => statusOf(l) === 'DONE').length}
            <span className="text-base text-slate-400">/{all.length}</span>
          </p>
        </div>
        {resume ? (
          <Link to={`/app/translation/${resume.id}`} className="group flex min-w-0 items-center gap-3 rounded-2xl border border-indigo-500/40 bg-indigo-500/[0.06] px-5 py-4">
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-slate-500">Học tiếp</span>
              <span className="block truncate font-semibold text-slate-900">{resume.title}</span>
              <span className="text-xs tabular-nums text-slate-500">
                {resume.progress.done}/{resume.progress.total} câu đạt
              </span>
            </span>
            <ArrowRight className="h-5 w-5 text-indigo-600 transition-transform group-hover:translate-x-0.5" />
          </Link>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-4 text-sm text-slate-500">Bắt đầu với nhóm Cấu trúc ngữ pháp nếu bạn mới luyện dịch.</div>
        )}
      </div>

      {/* Nhóm bài */}
      <div className="grid gap-2 sm:grid-cols-3" role="tablist">
        {GROUPS.map((x) => {
          const n = all.filter((l) => l.group === x.v);
          return (
            <button key={x.v} role="tab" aria-selected={group === x.v} type="button" onClick={() => setGroup(x.v)} className={cn('rounded-xl border p-3 text-left transition-colors', group === x.v ? 'border-indigo-500/60 bg-indigo-500/[0.07]' : 'border-slate-200 bg-white hover:bg-slate-500/[0.04]')}>
              <span className="flex items-center justify-between font-semibold text-slate-900">
                {x.label}
                <span className="text-xs font-bold tabular-nums text-slate-500">{n.length} bài</span>
              </span>
              <span className="mt-0.5 block text-[12px] text-slate-500">{n.reduce((a, l) => a + l.progress.total, 0)} câu</span>
            </button>
          );
        })}
      </div>
      <p className="-mt-2 text-sm text-slate-600">{g.desc}</p>

      {/* Bộ lọc */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <label className="relative md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm chủ đề…" className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 outline-none focus:border-indigo-500" />
            <FuzzyMark show={fuzzy} />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['ALL', 'Tất cả'],
                ['NEW', 'Chưa làm'],
                ['DOING', 'Đang làm'],
                ['DONE', 'Hoàn thành'],
              ] as [Status, string][]
            ).map(([v, l]) => (
              <button key={v} type="button" onClick={() => setStatus(v)} className={chip(status === v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {group !== 'GRAMMAR' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500">Cấp độ:</span>
            {['ALL', 'B1', 'B2', 'C1'].map((v) => (
              <button key={v} type="button" onClick={() => setLevel(v)} className={chip(level === v)}>
                {v === 'ALL' ? 'Tất cả' : v} <span className="tabular-nums opacity-60">{v === 'ALL' ? inGroup.length : inGroup.filter((l) => l.level === v).length}</span>
              </button>
            ))}
          </div>
        )}
        {types.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500">Dạng bài:</span>
            {['ALL', ...types].map((v) => (
              <button key={v} type="button" onClick={() => setType(v)} className={chip(type === v)}>
                {v === 'ALL' ? 'Tất cả' : v} <span className="tabular-nums opacity-60">{v === 'ALL' ? inGroup.length : inGroup.filter((l) => l.type === v).length}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500">Không có bài phù hợp bộ lọc.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((l) => {
            const st = statusOf(l);
            const pct = Math.round((l.progress.done / Math.max(1, l.progress.total)) * 100);
            return (
              <li key={l.id}>
                <Link to={`/app/translation/${l.id}`} className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-400">
                  <span className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    {l.level && <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 text-indigo-700">{l.level}</span>}
                    {l.type && <span className="rounded bg-slate-500/10 px-1.5 py-0.5 text-slate-600">{l.type}</span>}
                    <span className={cn('ml-auto rounded-full px-2 py-0.5', st === 'DONE' ? 'bg-emerald-500/15 text-emerald-700' : st === 'DOING' ? 'bg-amber-500/15 text-amber-700' : 'bg-slate-500/10 text-slate-500')}>
                      {st === 'DONE' ? 'Hoàn thành' : st === 'DOING' ? 'Đang làm' : 'Chưa làm'}
                    </span>
                  </span>
                  <span className="mt-2 font-semibold leading-snug text-slate-900 group-hover:text-indigo-700">{l.title}</span>
                  <span className="mt-1 line-clamp-2 flex-1 text-[13px] text-slate-500">{l.description}</span>
                  <span className="mt-3 flex items-center gap-2 text-xs tabular-nums text-slate-500">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-500/15">
                      <span className={cn('block h-full rounded-full', st === 'DONE' ? 'bg-emerald-500' : 'bg-indigo-500')} style={{ width: `${pct}%` }} />
                    </span>
                    {l.progress.done}/{l.progress.total} câu
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
