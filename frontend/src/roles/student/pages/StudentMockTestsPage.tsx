import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Clock, Users, Lock, ArrowRight, History, Trophy, ChevronDown, CalendarDays, Layers, ClipboardCheck, Flame, Route, BookOpenText } from 'lucide-react';
import { useDocumentTitle, useParamState } from '@/shared/hooks';
import { Badge, Button, Card, CardHeader, Chip, Column, DataTable, PageHeader } from '@/shared/components/ui';
import { TestCover } from '@/shared/components/media/TestCover';
import { Img } from '@/shared/components/media/Img';
import { useAttempts, useTests } from '@/shared/api/learner';
import type { AttemptSummary } from '@/shared/types';
import { cn, formatDate, formatDuration, formatNumber } from '@/shared/utils';
import { VipBadge, useVipFor } from '@/shared/components/vip/VipBadge';
import { ShowMore, VstepTestFilterBar, schoolName, schoolOfTest, skillOfTest, useVstepTestFilter } from '@/shared/components/exam/VstepTestFilter';

type Filter = 'ALL' | 'FULL' | 'MINI' | 'FREE';
type TestItem = NonNullable<ReturnType<typeof useTests>['data']>[number];

/** Tag chung (không phải tên bộ đề) — bỏ qua khi lấy tên bộ từ tags */
const GENERIC_TAGS = /^(full test|mini|easy|medium|hard|có audio|luyện theo part|examenglish|zenlish)$/i;
/** Tên bộ đề: tag đầu tiên mang tên bộ, không có thì lấy phần trước " — Test n" của tiêu đề */
const seriesOf = (t: Pick<TestItem, 'title' | 'tags'>) =>
  (t.tags ?? []).find((g) => !GENERIC_TAGS.test(g.trim())) ?? t.title.split(/\s+[—–-]\s+/)[0] ?? t.title;

interface SeriesGroup { name: string; tests: TestItem[] }
interface YearGroup {
  key: string;
  year: number | null;
  /** tên nhóm không theo năm (vd. "TEST ĐẦU VÀO") */
  label?: string;
  /** nhóm chỉ 1 bộ → hiện thẳng các đề, không cần tầng bộ đề */
  flat?: boolean;
  icon?: 'year' | 'entry' | 'hacker' | 'path' | 'practice';
  /** thứ tự nhóm không theo năm (nhỏ → trước), các năm luôn đứng đầu */
  order?: number;
  series: SeriesGroup[];
  count: number;
}

/** Nhóm theo bộ đề (không theo năm), giống Zenlish: tag đầu của đề → nhóm; series = thứ tự bộ trong nhóm */
const SECTIONS: { key: string; label: string; icon: YearGroup['icon']; flat?: boolean; series: string[]; names?: Record<string, string> }[] = [
  { key: 'entry', label: 'TEST ĐẦU VÀO', icon: 'entry', flat: true, series: ['TEST ĐẦU VÀO'] },
  { key: 'hacker', label: 'HACKER TOEIC & Sub', icon: 'hacker', series: ['HACKER TOEIC 2', 'HACKER TOEIC 3', 'Sub'] },
  { key: 'path', label: 'Lộ trình Beginner · Foundation · Camp', icon: 'path', series: ['Beginner', 'Foundation', 'Camp'] },
  {
    key: 'practice',
    label: 'Luyện theo Part & Đọc hiểu',
    icon: 'practice',
    // examenglish (tag đầu là nguồn) + Đọc hiểu EnglishTestStore, xếp từ dễ → khó
    series: ['examenglish', 'Đọc hiểu Lớp 6', 'Đọc hiểu Lớp 6 (Đúng / Sai)', 'Đọc hiểu Elementary', 'Đọc hiểu Lớp 9', 'Đọc hiểu Pre-Intermediate', 'Đọc hiểu Lớp 10', 'Đọc hiểu Intermediate', 'Đọc hiểu Lớp 12', 'Đọc hiểu Advanced'],
    names: { examenglish: 'Luyện TOEIC theo Part (có audio)' },
  },
];
/** Năm của đề: tag dạng năm ("2018", đề Zenlish) ưu tiên hơn cột year (API tự điền năm tạo đề khi trống) */
const YEAR_TAG = /^(19|20)\d{2}$/;
const yearOf = (t: TestItem) => {
  const tag = (t.tags ?? []).find((g) => YEAR_TAG.test(g.trim()));
  return tag ? Number(tag) : t.year ?? null;
};
const sectionOf = (tag?: string) => (tag ? SECTIONS.findIndex((x) => x.series.includes(tag)) : -1);

/** Chia đề theo năm (mới → cũ) rồi các nhóm bộ đề (TEST ĐẦU VÀO, HACKER, Lộ trình), đề không ghi năm xuống cuối; "Test 2" đứng trước "Test 10" */
function groupTestsByYear(list: TestItem[]): YearGroup[] {
  const years = new Map<string, YearGroup>();
  for (const t of list) {
    const si = sectionOf(t.tags?.[0]);
    const sec = si >= 0 ? SECTIONS[si] : undefined;
    const yr = yearOf(t);
    const key = sec ? sec.key : yr ? String(yr) : 'other';
    let y = years.get(key);
    if (!y) years.set(key, (y = sec ? { key, year: null, label: sec.label, flat: sec.flat, icon: sec.icon, order: si, series: [], count: 0 } : { key, year: yr, icon: 'year', order: yr ? undefined : 99, series: [], count: 0 }));
    const own = seriesOf(t);
    const name = sec ? sec.names?.[t.tags![0]] ?? t.tags![0] : YEAR_TAG.test(own) ? `Đề thi ${own}` : own;
    let s = y.series.find((x) => x.name === name);
    if (!s) y.series.push((s = { name, tests: [] }));
    s.tests.push(t);
    y.count++;
  }
  const byNum = (a: TestItem, b: TestItem) => a.title.localeCompare(b.title, 'vi', { numeric: true });
  const out = [...years.values()].sort((a, b) => (a.year && b.year ? b.year - a.year : a.year ? -1 : b.year ? 1 : (a.order ?? 0) - (b.order ?? 0)));
  for (const y of out) {
    y.series.forEach((s) => s.tests.sort(byNum));
    // bộ Full Test lên trước, bộ luyện theo Part / mini xuống cuối
    const mini = (g: SeriesGroup) => (g.tests.every((t) => t.kind === 'MINI' || (t.totalQuestions < 150 && t.parts.length < 4)) ? 1 : 0);
    const sec = SECTIONS.find((x) => x.key === y.key);
    const rank = (n: string) => sec!.series.findIndex((x) => x === n || sec!.names?.[x] === n);
    y.series.sort((a, b) => (sec ? rank(a.name) - rank(b.name) : mini(a) - mini(b) || a.name.localeCompare(b.name, 'vi', { numeric: true })));
  }
  return out;
}

export const StudentMockTestsPage: React.FC = () => {
  const vipFor = useVipFor();
  const navigate = useNavigate();
  // kỳ thi chọn từ menu TOEIC / VSTEP → trang chỉ hiện đề và lịch sử của kỳ thi đó
  const [tab] = useParamState('exam', ['TOEIC', 'VSTEP'], 'TOEIC');
  useDocumentTitle(`Đề thi thử ${tab}`);
  const [filter, setFilter] = useState<Filter>('ALL');
  React.useEffect(() => setFilter('ALL'), [tab]);
  const { data: testList = [], isLoading } = useTests();
  const { data: history } = useAttempts();
  // chỉ lượt làm đề (luyện theo Part / Reading không thuộc đề nào → không có trang kết quả đề)
  const attemptList = (history?.items ?? []).filter((a) => a.examType === tab && a.testId);
  const best = attemptList.filter((a) => a.maxScore >= 900).reduce((m, a) => Math.max(m, a.score), 0);

  const tests = useMemo(
    () =>
      testList.filter((t) => t.examType === tab).filter((t) => {
        if (filter === 'FULL') return t.totalQuestions >= 150 || t.parts.length >= 4;
        if (filter === 'MINI') return t.totalQuestions < 150 && t.parts.length < 4;
        if (filter === 'FREE') return t.isFree;
        return true;
      }),
    [tab, filter, testList]
  );

  // VSTEP: lọc theo kỹ năng / trường / tìm kiếm thay cho nhóm chip loại đề
  const vstepAll = useMemo(() => testList.filter((t) => t.examType === 'VSTEP'), [testList]);
  const vf = useVstepTestFilter(vstepAll);
  const shown = tab === 'VSTEP' ? vf.shown : tests;

  const renderCard = (t: TestItem, i: number) => (
          <Link key={t.id} to={`/app/mock-tests/${t.id}`} className="group block animate-fade-up" style={{ animationDelay: `${i * 50}ms` }}>
            <Card hard hover padding="none" className="h-full flex flex-col overflow-hidden">
              <div className="relative">
                <Img src={t.coverUrl} ratio="video" alt={t.title} fallbackClass="bg-slate-900" className="group-hover:scale-105 transition-transform duration-700" fallback={<TestCover examType={t.examType} title={t.title} totalQuestions={t.totalQuestions} durationMinutes={t.durationMinutes} year={yearOf(t) ?? t.year} className="transition-transform duration-700 group-hover:scale-[1.03]" />} />
                <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
                  <Badge tone={t.examType === 'TOEIC' ? 'indigo' : 'emerald'} solid size="xs">
                    {t.examType}
                  </Badge>
                  {(t.examType === 'VSTEP' ? [schoolName(schoolOfTest(t)), skillOfTest(t)] : (t.tags ?? []).slice(0, 2)).map((tag) => (
                    <Badge key={tag} tone="slate" solid size="xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
                {!t.isFree && <VipBadge locked={!vipFor(t.examType)} className="absolute top-3 right-3 shadow-sm" />}
              </div>
              <div className="p-4 flex flex-col flex-1">
                <p className="font-display font-extrabold text-slate-900 leading-snug group-hover:text-indigo-700 transition">{t.title}</p>
                <p className="text-xs text-slate-500 font-semibold mt-1">
                  {t.level} · {t.parts.join(', ')}
                </p>
                <div className="mt-auto pt-3 flex items-center justify-between text-[11px] text-slate-600 font-bold">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {t.durationMinutes}'
                  </span>
                  <span>{t.totalQuestions} câu</span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {formatNumber(t.attempts)}
                  </span>
                </div>
                <Button size="sm" variant={t.isFree || vipFor(t.examType) ? 'primary' : 'outline'} fullWidth className="mt-3" leftIcon={!t.isFree && !vipFor(t.examType) ? <Lock className="w-3.5 h-3.5" /> : undefined} rightIcon={<ArrowRight className="w-4 h-4" />}>
                  {t.isFree || vipFor(t.examType) ? 'Xem chi tiết' : 'Xem đề VIP'}
                </Button>
              </div>
            </Card>
          </Link>
  );

  // TOEIC: chia đề theo năm → bộ đề (accordion). Năm mới nhất mở sẵn; bộ đầu tiên của năm mở sẵn
  const yearGroups = useMemo(() => (tab === 'TOEIC' ? groupTestsByYear(tests) : []), [tab, tests]);
  const [openKeys, setOpenKeys] = useState<Set<string> | null>(null);
  const isOpen = (k: string) => (openKeys ? openKeys.has(k) : yearGroups[0] && (k === yearGroups[0].key || k === `${yearGroups[0].key}/${yearGroups[0].series[0]?.name}`));
  const toggle = (k: string) =>
    setOpenKeys((prev) => {
      const base = prev ?? new Set(yearGroups[0] ? [yearGroups[0].key, `${yearGroups[0].key}/${yearGroups[0].series[0]?.name}`] : []);
      const next = new Set(base);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  const newestYear = yearGroups.find((y) => y.year)?.year;

  const columns: Column<AttemptSummary>[] = [
    { key: 'testTitle', header: 'Đề thi', render: (r) => <span className="font-bold text-slate-900">{r.testTitle}</span> },
    { key: 'examType', header: 'Loại', render: (r) => <Badge tone={r.examType === 'TOEIC' ? 'indigo' : 'emerald'} size="xs">{r.examType}</Badge> },
    {
      key: 'score',
      header: 'Điểm',
      align: 'center',
      render: (r) => (
        <span className={cn('font-display font-extrabold', r.score / r.maxScore >= 0.7 ? 'text-emerald-700' : 'text-amber-700')}>
          {r.score}
          <span className="text-slate-400 font-semibold">/{r.maxScore}</span>
        </span>
      ),
    },
    { key: 'correct', header: 'Đúng', align: 'center', render: (r) => `${r.correct}/${r.total}` },
    { key: 'durationSec', header: 'Thời gian', align: 'center', render: (r) => formatDuration(r.durationSec) },
    { key: 'date', header: 'Ngày', render: (r) => <span className="text-slate-500">{formatDate(r.date)}</span> },
    { key: 'act', header: '', align: 'right', render: (r) => <Link to={`/app/mock-tests/${r.testId}/result?attempt=${r.id}`} className="text-xs font-extrabold text-indigo-700 hover:underline" onClick={(e) => e.stopPropagation()}>Xem kết quả</Link> },
  ];

  return (
    <div>
      <PageHeader
        icon={<FileText />}
        title={
          <>
            Đề thi thử <span className="mark">{tab}</span>
          </>
        }
        description={tab === 'TOEIC' ? 'Đề chuẩn format ETS: full 200 câu hoặc luyện theo Part, bấm giờ thật, audio phát một lần. Nộp bài là có điểm quy đổi và câu sai tự vào sổ tay.' : 'Đề theo định dạng Bộ GD&ĐT đủ 4 kỹ năng. Nghe, Đọc chấm ngay khi nộp; Viết, Nói do giáo viên chấm.'}
      />

      {tab === 'VSTEP' ? (
        <div data-tour="mock-filter" className="mb-5 animate-fade-down">
          <VstepTestFilterBar f={vf} total={vstepAll.length} />
          <p className="mt-3 text-[13px] text-slate-500">Hiển thị {vf.shown.length}/{vf.filtered.length} đề · đề đủ 4 kỹ năng trước, đề mới trước</p>
        </div>
      ) : (
      <div data-tour="mock-filter" className="flex gap-2 flex-wrap mb-5 animate-fade-down">
        {(
          [
            ['ALL', 'Tất cả'],
            ['FULL', 'Full Test'],
            ['MINI', 'Mini / Part'],
            ['FREE', 'Miễn phí'],
          ] as [Filter, string][]
        ).map(([k, l]) => (
          <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>
            {l}
          </Chip>
        ))}
      </div>
      )}

      {isLoading && <p className="text-sm text-slate-500 mb-6">Đang tải đề thi…</p>}
      {tab === 'TOEIC' ? (
        <div data-tour="mock-list" className="mb-4 space-y-3">
          {!isLoading && yearGroups.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500">Không có đề phù hợp bộ lọc.</p>}
          {yearGroups.map((y) => {
            const open = !!isOpen(y.key);
            return (
              <section key={y.key} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <button type="button" onClick={() => toggle(y.key)} aria-expanded={open} className={cn('flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50', open && 'border-b border-slate-200 bg-slate-50/60')}>
                  <span className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', y.icon === 'entry' ? 'bg-emerald-50 text-emerald-700' : y.icon === 'hacker' ? 'bg-rose-50 text-rose-600' : y.icon === 'path' ? 'bg-amber-50 text-amber-700' : y.icon === 'practice' ? 'bg-sky-50 text-sky-700' : 'bg-indigo-50 text-indigo-700')}>
                    {y.icon === 'entry' ? <ClipboardCheck className="h-[18px] w-[18px]" /> : y.icon === 'hacker' ? <Flame className="h-[18px] w-[18px]" /> : y.icon === 'path' ? <Route className="h-[18px] w-[18px]" /> : y.icon === 'practice' ? <BookOpenText className="h-[18px] w-[18px]" /> : <CalendarDays className="h-[18px] w-[18px]" />}
                  </span>
                  <span className="font-display text-lg font-extrabold text-slate-900">{y.label ?? y.year ?? 'Luyện tập khác'}</span>
                  {y.year && y.year === newestYear && <Badge tone="rose" solid size="xs">MỚI</Badge>}
                  <span className="text-xs font-semibold text-slate-500">
                    {y.flat || y.series.length === 1 ? `${y.count} đề` : `${y.count} đề · ${y.series.length} bộ`}
                  </span>
                  <ChevronDown className={cn('ml-auto h-5 w-5 text-slate-400 transition-transform', open && 'rotate-180')} />
                </button>
                {open && (y.flat || y.series.length === 1) ? (
                  <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 xl:grid-cols-3">{y.series.flatMap((sr) => sr.tests).map((t, i) => renderCard(t, i))}</div>
                ) : open && (
                  <div className="divide-y divide-slate-100">
                    {y.series.map((sr) => {
                      const k = `${y.key}/${sr.name}`;
                      const so = !!isOpen(k);
                      return (
                        <div key={k}>
                          <button type="button" onClick={() => toggle(k)} aria-expanded={so} className="flex w-full items-center gap-2.5 px-5 py-3 text-left hover:bg-slate-50">
                            <Layers className="h-4 w-4 text-slate-400" />
                            <span className="font-bold text-slate-800">{sr.name}</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{`${sr.tests.length} đề`}</span>
                            <ChevronDown className={cn('ml-auto h-4 w-4 text-slate-400 transition-transform', so && 'rotate-180')} />
                          </button>
                          {so && <div className="grid grid-cols-1 gap-5 px-5 pb-5 pt-1 md:grid-cols-2 xl:grid-cols-3">{sr.tests.map((t, i) => renderCard(t, i))}</div>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div key={`${tab}-${filter}-${vf.school}-${vf.skill}`} data-tour="mock-list" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-4">
          {shown.map((t, i) => renderCard(t, i))}
        </div>
      )}
      {tab === 'VSTEP' && vf.filtered.length === 0 && <p className="mb-6 rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500">Không có đề phù hợp bộ lọc.</p>}
      {tab === 'VSTEP' && <ShowMore more={vf.more} onClick={vf.showMore} />}
      <div className="mb-10" />

      <Card hard className="animate-fade-up">
        <CardHeader title="Lịch sử làm bài" subtitle={`${attemptList.length} lượt thi gần nhất`} icon={<History />} action={best > 0 ? <Badge tone="emerald" solid icon={<Trophy className="w-3 h-3" />}>Cao nhất: {best}</Badge> : undefined} />
        <DataTable columns={columns} rows={attemptList} emptyTitle="Chưa có lượt thi nào" emptyDescription="Chọn một đề ở trên để bắt đầu." onRowClick={(r) => navigate(`/app/mock-tests/${r.testId}/result?attempt=${r.id}`)} dense />
      </Card>
    </div>
  );
};
