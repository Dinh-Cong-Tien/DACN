/**
 * Xem lại bài làm sau khi nộp (trang kết quả):
 *  - Bảng câu hỏi (cột phải, dính khi cuộn; điện thoại: nút nổi mở bảng) — mỗi số câu tô theo Đúng / Sai / Chưa trả lời,
 *    bấm để nhảy thẳng tới câu đó (vd. câu 100), hoặc gõ số câu.
 *  - Lọc: Tất cả / Sai / Chưa trả lời / Đánh dấu.
 *  - Câu chung đoạn (Part 3/4/6/7) gom một khung: đoạn văn / ảnh hiện một lần, các câu bên dưới — không lồng nhiều tầng khung.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { IMockTestSection, IQuestion } from '@toeic-vstep/shared';
import { BookmarkPlus, Flag, Grid3x3, Headphones, X } from 'lucide-react';
import { AnswerStatus, PassageBlock, QuestionRenderer } from '@/engines';
import { Button, EmptyState, Tabs } from '@/shared/components/ui';
import { cn, getCorrectKey } from '@/shared/utils';

type Filter = 'all' | 'wrong' | 'blank' | 'flag';
type Status = 'ok' | 'bad' | 'blank';

interface Props {
  sections: Pick<IMockTestSection, 'id' | 'name' | 'questions'>[];
  answers: Record<string, string>;
  flagged: string[];
  onOpenMistakes?: () => void;
}

const CELL: Record<Status, string> = {
  ok: 'qr-ok qr-tint qr-ink border',
  bad: 'qr-bad qr-tint qr-ink border',
  blank: 'border border-dashed border-slate-300 text-slate-500',
};

export const ExamReview: React.FC<Props> = ({ sections, answers, flagged, onOpenMistakes }) => {
  const questions = useMemo(() => sections.flatMap((s) => s.questions), [sections]);
  const numberOf = useMemo(() => new Map(questions.map((q, i) => [q.id, i + 1])), [questions]);
  const sectionOf = useMemo(() => new Map(sections.flatMap((s) => s.questions.map((q) => [q.id, s.name] as const))), [sections]);
  const flagSet = useMemo(() => new Set(flagged), [flagged]);
  const statusOf = (q: IQuestion): Status => (!answers[q.id] ? 'blank' : answers[q.id] === getCorrectKey(q) ? 'ok' : 'bad');
  const counts = useMemo(() => {
    const c = { ok: 0, bad: 0, blank: 0 };
    questions.forEach((q) => c[statusOf(q)]++);
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, answers]);

  const [filter, setFilter] = useState<Filter>(() => (counts.bad > 0 ? 'wrong' : 'all'));
  const [allScripts, setAllScripts] = useState(false);
  const [active, setActive] = useState<string>();
  const [jump, setJump] = useState<string>();
  const [sheet, setSheet] = useState(false);
  const [goto, setGoto] = useState('');

  const inFilter = (q: IQuestion) => (filter === 'all' ? true : filter === 'wrong' ? statusOf(q) === 'bad' : filter === 'blank' ? statusOf(q) === 'blank' : flagSet.has(q.id));
  const list = questions.filter(inFilter);
  const hasScript = list.some((q) => q.script?.lines?.length);

  // câu chung đoạn liên tiếp → một khung
  const groups = useMemo(() => {
    const out: { key: string; section: string; passage?: IQuestion['passage']; items: IQuestion[] }[] = [];
    for (const q of list) {
      const last = out[out.length - 1];
      if (q.passage?.id && last?.passage?.id === q.passage.id) last.items.push(q);
      else out.push({ key: q.id, section: sectionOf.get(q.id) ?? '', passage: q.passage, items: [q] });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.map((q) => q.id).join(',')]);

  /** Nhảy tới câu: câu đang bị lọc ẩn → chuyển sang Tất cả rồi cuộn tới */
  const goTo = (id: string) => {
    const q = questions.find((x) => x.id === id);
    if (!q) return;
    if (!inFilter(q)) setFilter('all');
    setJump(id);
    setSheet(false);
  };
  useEffect(() => {
    if (!jump) return;
    const t = setTimeout(() => {
      const el = document.getElementById(`rq-${jump}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActive(jump);
      }
      setJump(undefined);
    }, 30);
    return () => clearTimeout(t);
  }, [jump, filter]);

  // câu đang xem (tô viền trong bảng câu hỏi) theo vị trí cuộn
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = listRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id.slice(3));
      },
      { rootMargin: '-96px 0px -60% 0px' }
    );
    root.querySelectorAll('[data-rq]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [groups]);

  const submitGoto = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(goto);
    if (n >= 1 && n <= questions.length) {
      goTo(questions[n - 1].id);
      setGoto('');
    }
  };

  const palette = (
    <div className="space-y-4">
      <form onSubmit={submitGoto} className="flex items-center gap-2">
        <label htmlFor="rq-goto" className="text-xs font-medium text-slate-600">
          Đến câu
        </label>
        <input
          id="rq-goto"
          inputMode="numeric"
          value={goto}
          onChange={(e) => setGoto(e.target.value.replace(/\D/g, '').slice(0, 3))}
          placeholder={`1–${questions.length}`}
          className="h-8 w-20 rounded-md border border-slate-200 bg-white px-2 text-sm tabular-nums text-slate-900 outline-none focus:border-slate-500"
        />
        <Button type="submit" size="xs" variant="outline" disabled={!goto}>
          Đi
        </Button>
      </form>
      {sections.map((s) => (
        <div key={s.id}>
          <p className="mb-1.5 truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500" title={s.name}>
            {s.name}
          </p>
          <div className="grid grid-cols-8 gap-1 lg:grid-cols-7 xl:grid-cols-8">
            {s.questions.map((q) => {
              const st = statusOf(q);
              const dim = !inFilter(q);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goTo(q.id)}
                  title={`Câu ${numberOf.get(q.id)} · ${st === 'ok' ? 'Đúng' : st === 'bad' ? `Sai, chọn ${answers[q.id]}` : 'Chưa trả lời'}${flagSet.has(q.id) ? ' · Đã đánh dấu' : ''}`}
                  className={cn(
                    'relative flex h-7 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums transition-[opacity,box-shadow]',
                    CELL[st],
                    dim && 'opacity-40',
                    active === q.id && 'ring-2 ring-slate-900 ring-offset-1 ring-offset-white'
                  )}
                >
                  {numberOf.get(q.id)}
                  {flagSet.has(q.id) && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
        <li className="flex items-center gap-1.5">
          <span className={cn('h-3 w-3 rounded', CELL.ok)} /> Đúng {counts.ok}
        </li>
        <li className="flex items-center gap-1.5">
          <span className={cn('h-3 w-3 rounded', CELL.bad)} /> Sai {counts.bad}
        </li>
        <li className="flex items-center gap-1.5">
          <span className={cn('h-3 w-3 rounded', CELL.blank)} /> Chưa trả lời {counts.blank}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" /> Đánh dấu
        </li>
      </ul>
    </div>
  );

  let lastSection = '';
  return (
    <section aria-labelledby="review-title">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 id="review-title" className="text-lg font-semibold text-slate-900">
            Xem lại bài làm
          </h2>
          <p className="text-sm text-slate-500">Bấm số câu ở Bảng câu hỏi để chuyển nhanh tới câu cần xem.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            variant="pill"
            value={filter}
            onChange={(k) => setFilter(k as Filter)}
            items={[
              { key: 'all', label: 'Tất cả', count: questions.length },
              { key: 'wrong', label: 'Sai', count: counts.bad },
              { key: 'blank', label: 'Chưa trả lời', count: counts.blank },
              { key: 'flag', label: 'Đánh dấu', icon: <Flag />, count: flagged.length },
            ]}
          />
          {hasScript && (
            <Button size="sm" variant={allScripts ? 'primary' : 'outline'} leftIcon={<Headphones className="h-4 w-4" />} onClick={() => setAllScripts((v) => !v)} aria-pressed={allScripts}>
              {allScripts ? 'Ẩn tất cả script' : 'Hiện tất cả script'}
            </Button>
          )}
          {onOpenMistakes && (
            <Button size="sm" variant="soft" leftIcon={<BookmarkPlus className="h-4 w-4" />} onClick={onOpenMistakes}>
              Sổ lỗi sai
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div ref={listRef} className="min-w-0 space-y-5">
          {list.length === 0 ? (
            <EmptyState
              title="Không có câu nào"
              description={filter === 'wrong' ? 'Bạn không chọn sai câu nào.' : filter === 'blank' ? 'Bạn đã trả lời tất cả các câu.' : 'Bạn chưa đánh dấu câu nào trong bài thi.'}
              compact
            />
          ) : (
            groups.map((g) => {
              const head = g.section !== lastSection ? g.section : '';
              lastSection = g.section;
              const showPassage = !!g.passage && (g.passage.imageUrl || g.passage.content || g.passage.title);
              return (
                <React.Fragment key={g.key}>
                  {head && <h3 className="pt-2 text-sm font-semibold text-slate-700">{head}</h3>}
                  <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {showPassage && (
                      <div className="border-b border-slate-200 p-4 md:p-5">
                        <PassageBlock passage={g.passage!} hideAudio bare />
                      </div>
                    )}
                    {g.items.map((q) => (
                      <div key={q.id} id={`rq-${q.id}`} data-rq className="scroll-mt-24 p-4 md:p-5 [&+&]:border-t [&+&]:border-slate-200">
                        <QuestionRenderer
                          question={q}
                          index={(numberOf.get(q.id) ?? 1) - 1}
                          selectedAnswer={answers[q.id]}
                          onSelectAnswer={() => undefined}
                          showExplanation
                          isReadOnly
                          hideAudio
                          hidePassage
                          variant="bare"
                          scriptOpen={allScripts}
                          status={
                            <span className="flex flex-col items-end gap-1">
                              <AnswerStatus selected={answers[q.id]} correctKey={getCorrectKey(q)} />
                              {flagSet.has(q.id) && (
                                <span className="qr-warn qr-ink inline-flex items-center gap-1 text-[11px] font-semibold">
                                  <Flag className="h-3 w-3" /> Đã đánh dấu
                                </span>
                              )}
                            </span>
                          }
                        />
                      </div>
                    ))}
                  </article>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Bảng câu hỏi: cột phải dính khi cuộn (màn rộng) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
            <p className="mb-3 text-sm font-semibold text-slate-900">Bảng câu hỏi</p>
            {palette}
          </div>
        </aside>
      </div>

      {/* Điện thoại / máy tính bảng: nút nổi (góc trái, tránh nút chat) mở bảng câu hỏi — portal ra body vì khung trang có transform */}
      {createPortal(
        <>
      <button
        type="button"
        onClick={() => setSheet(true)}
        className="fixed bottom-20 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg lg:hidden"
      >
        <Grid3x3 className="h-4 w-4" /> Bảng câu hỏi
      </button>
      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-label="Bảng câu hỏi">
          <button type="button" aria-label="Đóng" className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[75vh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-8">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900">Bảng câu hỏi</p>
              <button type="button" onClick={() => setSheet(false)} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Đóng">
                <X className="h-4 w-4" />
              </button>
            </div>
            {palette}
          </div>
        </div>
      )}
        </>,
        document.body
      )}
    </section>
  );
};
