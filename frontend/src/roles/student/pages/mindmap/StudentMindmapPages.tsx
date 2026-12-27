/**
 * Mindmap chủ đề Nói / Viết VSTEP
 *   /app/mindmap      — 31 chủ đề: lọc theo khung ý, tìm kiếm; chủ đề hay ra thi lên trước
 *   /app/mindmap/:id  — cây ý song ngữ: mỗi nhánh lớn một màu, mở/đóng từng nhánh, chọn hiển thị Anh / Việt / song ngữ,
 *                       nghe đọc ý tiếng Anh, gợi ý dùng khung ý cho Nói Part 3 và Viết Task 2, luyện từ vựng cùng chủ đề.
 *                       Luyện nhớ: che ý từ tầng 2, tự nhớ rồi bấm lật; lưu cụm từ của ý vào "Từ cần nhớ".
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Brain, ChevronRight, ChevronsDownUp, ChevronsUpDown, Eye, Flame, Mic, Network, PenLine, RotateCcw, Search } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Breadcrumb, Button, EmptyState, PageHeader, Skeleton, FuzzyMark } from '@/shared/components/ui';
import { Img } from '@/shared/components/media/Img';
import { errorMessage } from '@/shared/api/client';
import { useMindmap, useMindmaps } from '@/shared/api/vstepPractice';
import { cn } from '@/shared/utils';
import { MindmapCanvas, branchKeys, nodeKeys, type MindmapLang } from './MindmapCanvas';
import { removeWord, saveWord, useInvalidateSavedWords, useSavedWords } from '@/shared/api/vocabNotes';
import { toast } from '@/shared/stores/uiStore';
import type { MindmapNode } from '@/shared/api/vstepPractice';
import { fuzzySearch } from '@toeic-vstep/shared';

/** Khung ý → tên + cách dùng khi nói / viết */
const FRAME: Record<string, { label: string; use: string }> = {
  'pros-cons': { label: 'Ưu – nhược điểm', use: 'Nói Part 3 / Viết Task 2 dạng Advantages – Disadvantages: chọn 2 ý mỗi bên, mỗi ý thêm 1 ví dụ ở tầng dưới.' },
  'problem-solution': { label: 'Vấn đề – giải pháp', use: 'Dạng Cause/Problem – Solution: nêu nguyên nhân hoặc vấn đề trước, mỗi giải pháp nối với đúng vấn đề nó giải quyết.' },
  'place-thing': { label: 'Miêu tả nơi chốn, sự vật', use: 'Nói Part 1 và mở bài Part 3: miêu tả theo thứ tự vị trí → đặc điểm → cảm nhận của bạn.' },
  personal: { label: 'Trải nghiệm cá nhân', use: 'Nói Part 1 và thư Task 1: kể trải nghiệm theo khi nào – ở đâu – chuyện gì – cảm nghĩ.' },
  habits: { label: 'Thói quen', use: 'Nói Part 1: trả lời bằng tần suất + lý do + ví dụ; đổi thì khi so sánh quá khứ và hiện tại.' },
};
const frameOf = (f: string) => FRAME[f] ?? { label: f, use: '' };
type Lang = MindmapLang;


// ---------------- Danh sách ----------------
export const StudentMindmapListPage: React.FC = () => {
  useDocumentTitle('Mindmap chủ đề VSTEP');
  const { data: list = [], isLoading } = useMindmaps();
  const [frame, setFrame] = useState('ALL');
  const [q, setQ] = useState('');
  const frames = useMemo(() => [...new Set(list.map((m) => m.frame))], [list]);
  const { items: shown, fuzzy } = fuzzySearch(list.filter((m) => frame === 'ALL' || m.frame === frame), q, (m) => `${m.title.en}\n${m.title.vi}`);
  const chip = (on: boolean) => cn('rounded-full border px-3 py-1 text-xs font-semibold', on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-400');

  return (
    <div className="space-y-6">
      <PageHeader crumbs={[{ label: 'Luyện bổ trợ', to: '/app/vstep-extras' }, { label: 'Mindmap chủ đề' }]} title="Mindmap chủ đề Nói & Viết" icon={<Network />} description="Sơ đồ ý song ngữ Anh – Việt theo từng chủ đề hay gặp trong đề VSTEP: khía cạnh, ý chính, lý do và ví dụ — dùng để lên dàn ý Nói Part 3 và Viết Task 2." />
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:flex-row md:items-center md:justify-between">
        <label className="relative md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm chủ đề, vd: city, môi trường…" className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 outline-none focus:border-indigo-500" />
          <FuzzyMark show={fuzzy} />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {['ALL', ...frames].map((f) => (
            <button key={f} type="button" onClick={() => setFrame(f)} className={chip(frame === f)}>
              {f === 'ALL' ? 'Tất cả' : frameOf(f).label} <span className="tabular-nums opacity-60">{f === 'ALL' ? list.length : list.filter((m) => m.frame === f).length}</span>
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((m) => (
            <li key={m.id}>
              <Link to={`/app/mindmap/${m.id}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-slate-400">
                <div className="relative aspect-[16/7] overflow-hidden border-b border-slate-200">
                  <Img src={m.image ?? undefined} alt="" wrapperClass="h-full" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" fallbackClass="bg-indigo-500/10" />
                  {m.isHot && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      <Flame className="h-3 w-3" /> Hay ra thi
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="font-display text-lg font-bold text-slate-900 group-hover:text-indigo-700">{m.title.en}</p>
                  <p className="text-sm text-slate-500">{m.title.vi}</p>
                  <p className="mt-2 line-clamp-2 flex-1 text-[13px] text-slate-600">{m.description.vi}</p>
                  <p className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="rounded bg-slate-500/10 px-1.5 py-0.5 font-semibold text-slate-600">{frameOf(m.frame).label}</span>
                    <span className="tabular-nums">{`${m.nodes} ý tưởng`}</span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ---------------- Chi tiết ----------------
export const StudentMindmapDetailPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data: m, isLoading, error } = useMindmap(id);
  const { data: list = [] } = useMindmaps();
  useDocumentTitle(m ? `Mindmap · ${m.title.en}` : 'Mindmap');
  const [lang, setLang] = useState<Lang>('both');
  // mặc định hiện 3 tầng ý (tầng sâu hơn thu gọn, bấm để mở)
  const [collapsed, setCollapsed] = useState<Set<string> | null>(null);
  const shown = useMemo(() => collapsed ?? (m ? new Set(branchKeys(m.root, 3)) : new Set<string>()), [collapsed, m]);
  const toggle = (k: string) => {
    const s = new Set(shown);
    if (s.has(k)) s.delete(k);
    else s.add(k);
    setCollapsed(s);
  };
  // Luyện nhớ: mở hết nhánh, che mọi ý từ tầng 2 → học viên tự nhớ rồi bấm lật từng ý
  const [recall, setRecall] = useState<Set<string> | null>(null);
  const [recallTotal, setRecallTotal] = useState(0);
  const startRecall = () => {
    if (!m) return;
    const keys = nodeKeys(m.root, 2);
    setCollapsed(new Set());
    setRecall(new Set(keys));
    setRecallTotal(keys.length);
  };
  const reveal = (k: string) =>
    setRecall((r) => {
      if (!r) return r;
      const n = new Set(r);
      n.delete(k);
      return n;
    });
  // đổi chủ đề → thoát luyện nhớ, về mặc định 3 tầng
  useEffect(() => {
    setRecall(null);
    setCollapsed(null);
  }, [m?.id]);
  // Lưu cụm từ của ý vào "Từ cần nhớ" (ôn cùng sổ từ, tô sáng khi gặp lại trong bài đọc)
  const { data: savedWords = [] } = useSavedWords();
  const refreshSaved = useInvalidateSavedWords();
  const findSaved = (en: string) => savedWords.find((w) => w.word.toLowerCase() === en.toLowerCase().trim());
  const toggleSave = (n: MindmapNode) => {
    const s = findSaved(n.en);
    (s ? removeWord(s.wordId) : saveWord({ word: n.en, meaning: n.vi }))
      .then(() => {
        refreshSaved();
        toast.success(s ? 'Đã bỏ khỏi Từ cần nhớ' : 'Đã lưu vào Từ cần nhớ', n.en);
      })
      .catch((e) => toast.error('Chưa lưu được', errorMessage(e)));
  };

  if (isLoading) return <Skeleton className="h-96" />;
  if (error || !m) return <EmptyState title="Không tìm thấy mindmap" description={errorMessage(error)} action={<Button to="/app/mindmap">Về danh sách</Button>} />;
  const f = frameOf(m.frame);
  const idx = list.findIndex((x) => x.id === m.id);
  const next = list[idx + 1];

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: 'Luyện bổ trợ', to: '/app/vstep-extras' }, { label: 'Mindmap chủ đề', to: '/app/mindmap' }, { label: m.title.en }]} />
      <header className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-[220px_1fr]">
        <Img src={m.image ?? undefined} alt="" ratio="video" wrapperClass="rounded-xl" fallbackClass="bg-indigo-500/10" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold">
            <span className="rounded bg-slate-500/10 px-1.5 py-0.5 text-slate-600">{f.label}</span>
            {m.isHot && <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-rose-600">Hay ra thi</span>}
            <span className="text-slate-400">{`${m.nodes} ý tưởng`}</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {m.title.en} <span className="text-lg font-semibold text-slate-500">· {m.title.vi}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">{m.description.vi}</p>
          {f.use && <p className="mt-3 rounded-lg bg-indigo-500/[0.07] px-3 py-2 text-[13px] text-slate-700">{f.use}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {m.vocabTopic && (
              <Button size="sm" variant="outline" to={`/app/vocabulary/flashcards/${m.vocabTopic}`} leftIcon={<BookOpen className="h-4 w-4" />}>
                Từ vựng chủ đề này
              </Button>
            )}
            <Button size="sm" variant="outline" to="/app/speaking" leftIcon={<Mic className="h-4 w-4" />}>
              Luyện Nói
            </Button>
            <Button size="sm" variant="outline" to="/app/writing" leftIcon={<PenLine className="h-4 w-4" />}>
              Luyện Viết
            </Button>
          </div>
        </div>
      </header>

      {/* Thanh điều khiển */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Ngôn ngữ" className="inline-flex rounded-lg border border-slate-300 p-0.5">
          {(
            [
              ['both', 'Song ngữ'],
              ['en', 'English'],
              ['vi', 'Tiếng Việt'],
            ] as [Lang, string][]
          ).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={lang === v} onClick={() => setLang(v)} className={cn('rounded-md px-3 py-1.5 text-[13px] font-semibold', lang === v ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}>
              {l}
            </button>
          ))}
        </div>
        {recall ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-violet-500/10 px-3 py-1 text-[13px] font-semibold tabular-nums text-violet-700">
              {`Luyện nhớ · đã lật ${recallTotal - recall.size}/${recallTotal} ý`}
            </span>
            <Button size="sm" variant="ghost" leftIcon={<Eye className="h-4 w-4" />} onClick={() => setRecall(new Set())}>
              Hiện hết
            </Button>
            <Button size="sm" variant="ghost" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={startRecall}>
              Che lại
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRecall(null)}>
              Thoát luyện nhớ
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" leftIcon={<ChevronsUpDown className="h-4 w-4" />} onClick={() => setCollapsed(new Set())}>
              Mở hết
            </Button>
            <Button size="sm" variant="ghost" leftIcon={<ChevronsDownUp className="h-4 w-4" />} onClick={() => m && setCollapsed(new Set(branchKeys(m.root, 1)))}>
              Chỉ nhánh chính
            </Button>
            <Button size="sm" variant="soft" leftIcon={<Brain className="h-4 w-4" />} onClick={startRecall}>
              Luyện nhớ
            </Button>
          </div>
        )}
      </div>
      {recall && recall.size === 0 && recallTotal > 0 && (
        <p className="rounded-xl bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-700">Đã lật hết {recallTotal} ý. Thử nói lại cả sơ đồ bằng tiếng Anh trong 2 phút, rồi bấm “Che lại” để luyện lượt nữa.</p>
      )}

      {/* Sơ đồ tư duy */}
      <MindmapCanvas key={m.id} root={m.root} lang={lang} collapsed={shown} onToggle={toggle} hidden={recall ?? undefined} onReveal={reveal} onSave={toggleSave} isSaved={(en) => !!findSaved(en)} />

      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="outline" size="sm" to="/app/mindmap" leftIcon={<ArrowLeft className="h-4 w-4" />}>
          Tất cả chủ đề
        </Button>
        {next && (
          <Button size="sm" to={`/app/mindmap/${next.id}`} rightIcon={<ChevronRight className="h-4 w-4" />}>
            {next.title.en}
          </Button>
        )}
      </div>
    </div>
  );
};
