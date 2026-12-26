/**
 * Bộ lọc đề VSTEP (dùng ở trang Đề thi thử công khai và trong khu học viên):
 * tìm theo tên / số đề, lọc theo kỹ năng có trong đề (4 kỹ năng · Đọc–Viết–Nói · Viết–Nói · Nghe) và theo trường ra đề review.
 * Trường + kỹ năng lấy từ tags của đề (tags[0] = mã trường, tags[1] = nhãn kỹ năng — xem seed vstep-full-tests.ts).
 */
import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { MockTestSummary } from '@/shared/types';
import { cn } from '@/shared/utils';
import { fuzzySearch } from '@toeic-vstep/shared';
import { FuzzyMark } from '@/shared/components/ui';

/** Mã trường → tên đầy đủ */
export const VSTEP_SCHOOLS: Record<string, string> = {
  VLU: 'ĐH Văn Lang',
  HANU: 'ĐH Hà Nội',
  HUST: 'ĐH Bách khoa Hà Nội',
  HCMUE: 'ĐH Sư phạm TP.HCM',
  SGU: 'ĐH Sài Gòn',
  UEH: 'ĐH Kinh tế TP.HCM',
  UEF: 'ĐH Kinh tế – Tài chính TP.HCM',
  HUB: 'ĐH Ngân hàng TP.HCM',
  AJC: 'Học viện Báo chí và Tuyên truyền',
  Phenikaa: 'ĐH Phenikaa',
};
const OTHER = 'Tổng hợp';
const SKILLS = ['4 kỹ năng', 'Đọc · Viết · Nói', 'Viết · Nói', 'Nghe'] as const;
type Skill = (typeof SKILLS)[number];

export const schoolOfTest = (t: MockTestSummary) => (t.tags?.[0] && VSTEP_SCHOOLS[t.tags[0]] ? t.tags[0] : OTHER);
export const schoolName = (code: string) => VSTEP_SCHOOLS[code] ?? 'Đề tổng hợp';
export const skillOfTest = (t: MockTestSummary): Skill => {
  const tag = t.tags?.find((x) => (SKILLS as readonly string[]).includes(x)) as Skill | undefined;
  if (tag) return tag;
  const p = t.partIds ?? [];
  if (p.length === 1 && p[0] === 'VSTEP_LISTENING') return 'Nghe'; // đề luyện Nghe riêng (seed vstep-listening-sets.ts)
  return p.length >= 4 ? '4 kỹ năng' : p.includes('VSTEP_READING') ? 'Đọc · Viết · Nói' : 'Viết · Nói';
};
/** Số đề trong tên ("VSTEP — Đề VLU 100" → 100) để sắp đề mới trước */
const numOf = (t: MockTestSummary) => Number(t.title.match(/(\d+)\s*$/)?.[1] ?? 0);

/** State + danh sách đã lọc; giao diện bộ lọc ở <VstepTestFilterBar /> */
export function useVstepTestFilter(tests: MockTestSummary[]) {
  const [q, setQ] = useState('');
  const [skill, setSkill] = useState<Skill | 'ALL'>('ALL');
  const [school, setSchool] = useState<string>('ALL');
  const [limit, setLimit] = useState(12);
  const schools = useMemo(() => {
    const m = new Map<string, number>();
    tests.forEach((t) => m.set(schoolOfTest(t), (m.get(schoolOfTest(t)) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => (a[0] === OTHER ? -1 : b[0] === OTHER ? 1 : b[1] - a[1]));
  }, [tests]);
  const skillCount = (s: Skill) => tests.filter((t) => skillOfTest(t) === s && (school === 'ALL' || schoolOfTest(t) === school)).length;
  const { items: filtered, fuzzy } = useMemo(() => {
    const r = fuzzySearch(tests.filter((t) => (skill === 'ALL' || skillOfTest(t) === skill) && (school === 'ALL' || schoolOfTest(t) === school)), q, (t) => `${t.title}\n${schoolName(schoolOfTest(t))}`);
    return r.fuzzy ? r : { items: r.items.sort((a, b) => skillOrder(a) - skillOrder(b) || numOf(b) - numOf(a)), fuzzy: false };
  }, [tests, q, skill, school]);
  const reset = (fn: () => void) => () => {
    fn();
    setLimit(12);
  };
  return { q, setQ: (v: string) => reset(() => setQ(v))(), skill, setSkill: (v: Skill | 'ALL') => reset(() => setSkill(v))(), school, setSchool: (v: string) => reset(() => setSchool(v))(), schools, skillCount, filtered, fuzzy, shown: filtered.slice(0, limit), more: Math.max(0, filtered.length - limit), showMore: () => setLimit((l) => l + 12) };
}
/** Đề đủ 4 kỹ năng lên trước, rồi Đọc–Viết–Nói, rồi Viết–Nói */
const skillOrder = (t: MockTestSummary) => SKILLS.indexOf(skillOfTest(t));

export const VstepTestFilterBar: React.FC<{ f: ReturnType<typeof useVstepTestFilter>; total: number }> = ({ f, total }) => (
  <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <label className="relative md:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input value={f.q} onChange={(e) => f.setQ(e.target.value)} placeholder="Tìm đề, vd: VLU 100, Hà Nội…" className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 outline-none focus:border-indigo-500" />
        <FuzzyMark show={f.fuzzy} />
      </label>
      <div role="radiogroup" aria-label="Kỹ năng trong đề" className="inline-flex flex-wrap self-start rounded-lg border border-slate-300 p-0.5">
        {(['ALL', ...SKILLS] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={f.skill === s}
            onClick={() => f.setSkill(s)}
            className={cn('rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors', f.skill === s ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}
          >
            {s === 'ALL' ? 'Tất cả' : s}
            {s !== 'ALL' && <span className="ml-1 tabular-nums opacity-60">{f.skillCount(s)}</span>}
          </button>
        ))}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs font-semibold text-slate-500">Trường:</span>
      {[['ALL', total] as const, ...f.schools].map(([code, n]) => (
        <button
          key={code}
          type="button"
          onClick={() => f.setSchool(code)}
          title={code === 'ALL' ? 'Tất cả trường' : schoolName(code)}
          className={cn('rounded-full border px-3 py-1 text-xs font-semibold', f.school === code ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-400')}
        >
          {code === 'ALL' ? 'Tất cả' : code === OTHER ? 'Đề tổng hợp' : code} <span className="tabular-nums opacity-60">{n}</span>
        </button>
      ))}
    </div>
    {f.school !== 'ALL' && f.school !== OTHER && <p className="text-[12px] text-slate-500">Đề review do thí sinh thi tại {schoolName(f.school)} tổng hợp lại sau kỳ thi.</p>}
  </div>
);

export const ShowMore: React.FC<{ more: number; onClick: () => void }> = ({ more, onClick }) =>
  more > 0 ? (
    <div className="mt-5 text-center">
      <button type="button" onClick={onClick} className="inline-flex h-10 items-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:border-slate-500">
        Xem thêm {Math.min(12, more)} đề · còn {more}
      </button>
    </div>
  ) : null;
