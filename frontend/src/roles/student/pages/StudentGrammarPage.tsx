import React, { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { GRAMMAR_ALIASES } from '@toeic-vstep/shared';
import { GraduationCap, ChevronLeft, ChevronRight, Lightbulb, AlertTriangle, Target, CheckCircle2, BookOpen } from 'lucide-react';
import { grammarPractice, useGrammarTopics } from '@/shared/api/learner';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import type { GrammarTopic } from '@/shared/types';
import { cn } from '@/shared/utils';
import { useDocumentTitle } from '@/shared/hooks';
import { Badge, Button, Card, Chip, PageHeader, ProgressBar, SearchInput, EmptyState, Breadcrumb, RingProgress } from '@/shared/components/ui';
import { Img, PHOTOS } from '@/shared/components/media/Img';
import { fuzzySearch } from '@toeic-vstep/shared';

const CAT_PHOTO: Record<string, string> = { 'Thì động từ': PHOTOS.notes, 'Từ loại': PHOTOS.books, 'Giới từ': PHOTOS.writing, 'Mệnh đề': PHOTOS.library, 'Liên từ': PHOTOS.desk, 'Cấu trúc câu': PHOTOS.flatlay, 'Nâng cao': PHOTOS.library, 'Viết thư & bài luận': PHOTOS.writing, 'Nói': PHOTOS.desk };

const TopicDetail: React.FC<{ topic: GrammarTopic; GRAMMAR_TOPICS: GrammarTopic[] }> = ({ topic, GRAMMAR_TOPICS }) => {
  const idx = GRAMMAR_TOPICS.findIndex((t) => t.id === topic.id);
  const prev = GRAMMAR_TOPICS[idx - 1];
  const next = GRAMMAR_TOPICS[idx + 1];
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  // luyện đúng chủ điểm (câu gắn tag của chủ điểm) — tiến độ chủ điểm tăng theo bài làm
  const practice = async () => {
    setBusy(true);
    try {
      const r = await grammarPractice(topic.slug);
      navigate('/app/practice/session/similar', { state: { questionIds: r.questionIds, title: `Ngữ pháp · ${r.title}` } });
    } catch (e) {
      toast.error('Chưa mở được bài luyện', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Luyện bổ trợ', to: '/app/toeic-extras' }, { label: 'Ngữ pháp', to: '/app/grammar' }, { label: topic.category }, { label: topic.title }]} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6">
        <div className="space-y-5">
          <Card hard tone="ink" className="animate-fade-up relative overflow-hidden">
            <div aria-hidden className="absolute inset-0 bg-dots opacity-10" />
            <div className="relative">
              <div className="flex items-center gap-2 mb-4">
                <span className="sticker tilt-1 !bg-amber-300">{topic.category}</span>
                <Badge tone="slate" solid>
                  {topic.level}
                </Badge>
              </div>
              <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white">{topic.title}</h1>
              <p className="text-slate-300 leading-relaxed mt-3">{topic.summary}</p>
            </div>
          </Card>
          {topic.rules.map((r, i) => (
            <Card key={r.title} hard className="animate-fade-up" style={{ animationDelay: `${(i + 1) * 80}ms` }}>
              <div className="flex items-start gap-4">
                <span className="w-10 h-10 rounded-xl bg-indigo-600 border-2 border-slate-900 text-white font-display font-extrabold text-base flex items-center justify-center shrink-0 shadow-hard-sm">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display font-bold text-slate-900 text-lg">{r.title}</h3>
                  <RuleDetail text={r.detail} />
                  {/* Chỉ hiện khối Ví dụ khi quy tắc có ví dụ (tránh khối "Ví dụ:" trống) */}
                  {r.example?.trim() && (
                    <div className="mt-3 rounded-xl bg-amber-100 border-2 border-slate-900 p-3 text-sm text-slate-900 flex items-start gap-2 shadow-hard-sm">
                      <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>
                        <b>Ví dụ:</b> <i>{r.example}</i>
                      </span>
                    </div>
                  )}
                  {Array.isArray(r.commonErrors) && r.commonErrors.length > 0 && (
                    <div className="mt-3 text-sm">
                      <p className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                        <AlertTriangle className="w-4 h-4" /> Lỗi hay gặp
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-6 text-slate-700 [overflow-wrap:anywhere]">
                        {r.commonErrors.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
          <div className="flex items-center justify-between gap-3">
            {prev ? (
              <Button to={`/app/grammar/${prev.slug}`} variant="outline" size="sm" leftIcon={<ChevronLeft className="w-4 h-4" />}>
                <span className="hidden sm:inline">{prev.title}</span>
                <span className="sm:hidden">Trước</span>
              </Button>
            ) : (
              <span />
            )}
            {next && (
              <Button to={`/app/grammar/${next.slug}`} variant="outline" size="sm" rightIcon={<ChevronRight className="w-4 h-4" />}>
                <span className="hidden sm:inline">{next.title}</span>
                <span className="sm:hidden">Tiếp</span>
              </Button>
            )}
          </div>
        </div>
        <aside className="space-y-4">
          <Card hard className="text-center animate-slide-in-right">
            <RingProgress value={topic.progress} size={110} tone={topic.progress === 100 ? 'emerald' : 'indigo'} />
            <p className="font-display text-sm font-bold text-slate-900 mt-3">Tiến độ chủ điểm</p>
            <p className="text-xs text-slate-500">{topic.questionsCount} câu luyện tập</p>
            <Button fullWidth className="mt-4" variant="gradient" leftIcon={<Target className="w-4 h-4" />} loading={busy} disabled={!topic.questionsCount} onClick={() => void practice()}>
              {topic.questionsCount ? `Luyện ${Math.min(10, topic.questionsCount)} câu` : 'Chưa có câu luyện'}
            </Button>
          </Card>
          <Card hard padding="sm" tone="cream" className="animate-slide-in-right" style={{ animationDelay: '100ms' }}>
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">Cùng nhóm</p>
            <ul className="space-y-1">
              {GRAMMAR_TOPICS.filter((t) => t.category === topic.category).map((t) => (
                <li key={t.id}>
                  <Link to={`/app/grammar/${t.slug}`} className={cn('flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition', t.id === topic.id ? 'bg-slate-900 text-amber-300 font-bold' : 'text-slate-700 hover:bg-white')}>
                    {t.progress === 100 ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <BookOpen className="w-4 h-4 opacity-60" />}
                    <span className="truncate">{t.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
};

/** `công thức` → khối công thức · **đậm** */
const inline = (t: string) =>
  t.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, k) =>
    part.startsWith('`') && part.endsWith('`') ? (
      <code key={k} className="mx-0.5 rounded-md break-words md:whitespace-nowrap bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[13px] font-semibold text-slate-900">
        {/* máy tính: công thức nằm trọn 1 dòng; điện thoại: chỉ xuống dòng ở dấu cách, không ngắt giữa "V-ing" / "V3/ed" */}
        {part
          .slice(1, -1)
          .split(' ')
          .map((w, j) => (
            <React.Fragment key={j}>
              {j > 0 && ' '}
              <span className="whitespace-nowrap">{w}</span>
            </React.Fragment>
          ))}
      </code>
    ) : part.startsWith('**') && part.endsWith('**') ? (
      <b key={k} className="font-bold text-slate-900">
        {part.slice(2, -2)}
      </b>
    ) : (
      <React.Fragment key={k}>{part}</React.Fragment>
    )
  );

/** Nội dung quy tắc: đoạn văn, danh sách "- …" và bảng markdown "| a | b |" */
const RuleDetail: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');
  const blocks: ({ t: 'p'; v: string } | { t: 'ul'; v: string[] } | { t: 'table'; v: string[][] })[] = [];
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    const last = blocks[blocks.length - 1];
    if (l.startsWith('|')) {
      if (/^\|[\s:|-]+\|$/.test(l)) continue; // dòng kẻ |---|
      const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (last?.t === 'table') last.v.push(cells);
      else blocks.push({ t: 'table', v: [cells] });
    } else if (/^[-•]\s+/.test(l)) {
      const item = l.replace(/^[-•]\s+/, '');
      if (last?.t === 'ul') last.v.push(item);
      else blocks.push({ t: 'ul', v: [item] });
    } else blocks.push({ t: 'p', v: l });
  }
  return (
    <div className="mt-1 space-y-2 text-sm leading-relaxed text-slate-700">
      {blocks.map((b, i) =>
        b.t === 'p' ? (
          <p key={i}>{inline(b.v)}</p>
        ) : b.t === 'ul' ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.v.map((x, k) => (
              <li key={k}>{inline(x)}</li>
            ))}
          </ul>
        ) : (
          <React.Fragment key={i}>
            {/* Điện thoại: mỗi dòng bảng thành một khối dọc (bảng nhiều cột bị bóp hẹp, phải kéo ngang) */}
            <div className="space-y-2 md:hidden">
              {b.v.slice(1).map((row, r) =>
                row.length <= 2 ? (
                  <div key={r} className="flex gap-3 rounded-xl border border-slate-200 bg-slate-500/[0.04] px-3 py-2">
                    <span className="shrink-0 font-semibold text-slate-900">{inline(row[0])}</span>
                    <span className="min-w-0 break-words">{inline(row[1] ?? '')}</span>
                  </div>
                ) : (
                  <div key={r} className="rounded-xl border border-slate-200 bg-slate-500/[0.04] px-3 py-2">
                    <p className="font-bold text-slate-900">{inline(row[0])}</p>
                    <dl className="mt-1 space-y-1">
                      {row.slice(1).map((c, k) => (
                        <div key={k}>
                          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{b.v[0][k + 1]}</dt>
                          <dd className="break-words">{inline(c)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )
              )}
            </div>
          <div className="hidden overflow-x-auto rounded-xl border-2 border-slate-900 md:block">
            <table className="w-full min-w-[520px] border-collapse text-left text-[13px] [&_code]:mx-0 [&_code]:px-1 [&_code]:text-[12px]">
              <thead>
                <tr className="bg-slate-900 text-white">
                  {b.v[0].map((c, k) => (
                    <th key={k} className="px-2.5 py-2 font-bold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.v.slice(1).map((row, r) => (
                  <tr key={r} className={cn('align-top', r % 2 ? 'bg-slate-500/[0.04]' : 'bg-white')}>
                    {row.map((c, k) => (
                      <td key={k} className={cn('border-t border-slate-200 px-2.5 py-2', k === 0 && 'font-semibold text-slate-900', k === 0 && c.length <= 14 && 'md:whitespace-nowrap')}>
                        {inline(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </React.Fragment>
        )
      )}
    </div>
  );
};

export const StudentGrammarPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: GRAMMAR_TOPICS = [], isLoading } = useGrammarTopics();
  const topic = slug ? GRAMMAR_TOPICS.find((t) => t.slug === slug) : undefined;
  // Bộ lọc trình độ lấy từ dữ liệu thật
  const LEVELS = useMemo(() => ['Tất cả', ...[...new Set(GRAMMAR_TOPICS.map((t) => t.level).filter(Boolean))].sort()], [GRAMMAR_TOPICS]);
  useDocumentTitle(topic ? topic.title : 'Chủ điểm ngữ pháp');
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('Tất cả');

  const [cat, setCat] = useState('Tất cả');
  // Nhóm chủ điểm (tab trên thanh lọc) kèm số lượng
  const CATS = useMemo(() => {
    const m = new Map<string, number>();
    GRAMMAR_TOPICS.forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + 1));
    return [...m.entries()];
  }, [GRAMMAR_TOPICS]);

  const { grouped, fuzzy } = useMemo(() => {
    const r = fuzzySearch(GRAMMAR_TOPICS.filter((t) => (cat === 'Tất cả' || t.category === cat) && (level === 'Tất cả' || t.level === level)), search, (t) => `${t.title}\n${t.summary}`);
    const grouped = r.items.reduce<Record<string, GrammarTopic[]>>((acc, t) => {
      (acc[t.category] ??= []).push(t);
      return acc;
    }, {});
    return { grouped, fuzzy: r.fuzzy };
  }, [search, level, cat, GRAMMAR_TOPICS]);

  if (topic) return <TopicDetail topic={topic} GRAMMAR_TOPICS={GRAMMAR_TOPICS} />;
  // chủ điểm cũ đã gộp → mở chủ điểm thay thế
  if (slug && GRAMMAR_ALIASES[slug]) return <Navigate to={`/app/grammar/${GRAMMAR_ALIASES[slug]}`} replace />;
  if (slug && isLoading) return <p className="text-sm text-slate-500">Đang tải chủ điểm…</p>;

  const done = GRAMMAR_TOPICS.filter((t) => t.progress === 100).length;
  const started = GRAMMAR_TOPICS.filter((t) => t.progress > 0 && t.progress < 100).length;
  const cats = Object.keys(grouped);
  const shown = cats.reduce((n, c) => n + grouped[c].length, 0);
  const firstTodo = GRAMMAR_TOPICS.find((t) => t.progress < 100);

  return (
    <div className="space-y-6">
      <PageHeader
        crumbs={[{ label: 'Luyện bổ trợ', to: '/app/toeic-extras' }, { label: 'Luyện ngữ pháp' }]}
        title={
          <>
            Chủ điểm <span className="mark-teal mark">ngữ pháp</span>
          </>
        }
        icon={<GraduationCap />}
        description="Ngữ pháp cốt lõi cho TOEIC & VSTEP. Đọc tóm tắt, xem lỗi thường gặp rồi luyện câu có giải thích."
        actions={
          <>
            {/* Nền trong suốt nhẹ, dùng được cả sáng lẫn tối (bg-white/70 cũ thành mảng xám sáng chói ở nền tối) */}
            <div className="flex divide-x divide-slate-500/20 rounded-2xl border border-slate-500/20 bg-slate-500/10 px-1 py-2 mr-1">
              {[
                { v: `${done}/${GRAMMAR_TOPICS.length}`, l: 'Hoàn thành' },
                { v: started, l: 'Đang học' },
              ].map((x) => (
                <div key={x.l} className="px-4">
                  <p className="font-display text-xl font-extrabold text-slate-900 leading-none tabular-nums">{x.v}</p>
                  <p className="text-[11px] text-slate-500 mt-1">{x.l}</p>
                </div>
              ))}
            </div>
            {firstTodo && (
              <Button to={`/app/grammar/${firstTodo.slug}`} variant="gradient" rightIcon={<ChevronRight className="w-4 h-4" />}>
                Học tiếp
              </Button>
            )}
          </>
        }
      />

      {/* Thanh lọc một khối: tab nhóm chủ điểm → tìm kiếm + trình độ */}
      <Card padding="sm" className="animate-fade-down space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {[['Tất cả', GRAMMAR_TOPICS.length] as const, ...CATS].map(([c, n]) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)} className="shrink-0">
              {c} <span className="opacity-60 ml-1">({n})</span>
            </Chip>
          ))}
        </div>
        <div className="flex flex-col md:flex-row md:items-center gap-3 border-t border-slate-900/5 pt-3">
          <div className="md:w-80">
            <SearchInput inputSize="sm" placeholder="Tìm chủ điểm, ví dụ: hiện tại đơn" value={search} onChange={(e) => setSearch(e.target.value)} fuzzy={fuzzy} />
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <span className="text-xs font-semibold text-slate-500 mr-1">Trình độ:</span>
            {LEVELS.map((l) => (
              <Chip key={l} active={level === l} onClick={() => setLevel(l)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
      </Card>

      <p className="text-sm text-slate-500">
        <b className="text-slate-900">{isLoading ? '…' : shown}</b> chủ điểm
      </p>

      {cats.length === 0 ? (
        <Card hard>
          <EmptyState icon={<GraduationCap />} title="Không có chủ điểm phù hợp" description="Thử từ khoá khác hoặc bỏ lọc trình độ." />
        </Card>
      ) : (
        cats.map((c, ci) => (
          <section key={c} className="space-y-3">
            <div className="flex items-center gap-3 border-b border-slate-900/10 pb-2">
              <span className="w-9 h-9 rounded-xl overflow-hidden shrink-0">
                <Img src={CAT_PHOTO[c] ?? PHOTOS.books} alt="" wrapperClass="h-full" fallbackClass="bg-indigo-200" />
              </span>
              <h2 className="font-display text-lg font-extrabold text-slate-900">{c}</h2>
              <span className="text-xs font-semibold text-slate-500">{grouped[c].length} chủ điểm</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {grouped[c].map((t, i) => (
                <Link key={t.id} to={`/app/grammar/${t.slug}`} className="block animate-fade-up" style={{ animationDelay: `${Math.min(ci * 60 + i * 40, 400)}ms` }}>
                  <Card hard hover className="h-full flex flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display font-bold text-slate-900 min-w-0">{t.title}</h3>
                      {t.progress === 100 ? (
                        <span className="w-7 h-7 rounded-full bg-emerald-400 border-2 border-slate-900 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                        </span>
                      ) : (
                        <Badge tone="slate" size="xs">
                          {t.level}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed flex-1">{t.summary}</p>
                    <div className="flex items-center gap-3 mt-4">
                      <ProgressBar value={t.progress} size="sm" tone={t.progress === 100 ? 'emerald' : t.progress > 0 ? 'indigo' : 'slate'} className="flex-1" />
                      <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap text-right">{t.questionsCount ? `${t.questionsCount} câu` : 'Chưa có câu luyện'}</span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
};
