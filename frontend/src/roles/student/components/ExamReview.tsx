/**
 * Xem lại bài làm sau khi nộp (trang kết quả) — kiểu phòng thi: mỗi lần hiện MỘT câu
 * (câu chung đoạn Part 3/4/6/7 hiện cả nhóm, đoạn văn / ảnh một lần):
 *  - Bảng câu hỏi (cột phải, dính khi cuộn; điện thoại: nút nổi mở bảng): số câu tô Đúng / Sai / Chưa trả lời,
 *    ô đang xem viền đậm; bấm số → chuyển ngay tới câu đó, không phải cuộn tìm. Ô "Đến câu" để gõ số.
 *  - Lọc Tất cả / Sai / Chưa trả lời / Đánh dấu: các ô ngoài bộ lọc mờ đi; nút ‹ › và phím ← → đi qua các câu trong bộ lọc.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { IMockTestSection, IQuestion } from '@toeic-vstep/shared';
import { BookmarkPlus, ChevronLeft, ChevronRight, Flag, Grid3x3, Headphones, X } from 'lucide-react';
import { AnswerStatus, PassageBlock, QuestionRenderer } from '@/engines';
import { Button, EmptyState } from '@/shared/components/ui';
import { cn, getCorrectKey, isAnswerCorrect } from '@/shared/utils';

type Filter = 'all' | 'wrong' | 'blank' | 'flag';
type Status = 'ok' | 'bad' | 'blank';

interface Props {
  sections: Pick<IMockTestSection, 'id' | 'name' | 'questions'>[];
  answers: Record<string, string>;
  flagged: string[];
  onOpenMistakes?: () => void;
  /** câu chấm đúng theo máy chủ (đáp án lúc nộp) — ưu tiên hơn so khớp đáp án hiện tại */
  correctIds?: Set<string>;
  /** câu đã được hiệu đính đáp án sau khi nộp: questionId → đáp án mới */
  revised?: Record<string, string>;
}

const CELL: Record<Status, string> = {
  ok: 'qr-ok qr-tint qr-ink border',
  bad: 'qr-bad qr-tint qr-ink border',
  blank: 'border border-dashed border-slate-300 text-slate-500',
};

interface Group {
  key: string;
  section: string;
  passage?: IQuestion['passage'];
  items: IQuestion[];
}

/** Part 6: chỗ trống "-- (131) --" của đoạn văn → chữ của đáp án đúng câu "blank (131)" (hiện trong ô trống + dịch câu tự nhiên) */
const blankFills = (items: IQuestion[], content?: string | null) => {
  const out: Record<string, string> = {};
  if (!content) return out;
  for (const q of items) {
    const n = /\((\d{1,3})\)/.exec(q.stem)?.[1];
    const opt = n && new RegExp(`-- \\(${n}\\) --|-{3,}\\s*\\(${n}\\)`).test(content) ? q.options.find((o) => o.key === getCorrectKey(q)) : undefined;
    if (n && opt?.text) out[n] = opt.text;
  }
  return out;
};

export const ExamReview: React.FC<Props> = ({ sections, answers, flagged, onOpenMistakes, correctIds, revised }) => {
  const questions = useMemo(() => sections.flatMap((s) => s.questions), [sections]);
  const numberOf = useMemo(() => new Map(questions.map((q, i) => [q.id, i + 1])), [questions]);
  const flagSet = useMemo(() => new Set(flagged), [flagged]);
  const statusOf = (q: IQuestion): Status => (!answers[q.id] ? 'blank' : (correctIds ? correctIds.has(q.id) : isAnswerCorrect(q, answers[q.id])) ? 'ok' : 'bad');
  const counts = useMemo(() => {
    const c = { ok: 0, bad: 0, blank: 0 };
    questions.forEach((q) => c[statusOf(q)]++);
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, answers]);

  // Nhóm câu theo đoạn (cả đề, không phụ thuộc bộ lọc → xem đủ ngữ cảnh của đoạn)
  const groups = useMemo(() => {
    const out: Group[] = [];
    for (const s of sections)
      for (const q of s.questions) {
        const last = out[out.length - 1];
        if (q.passage?.id && last?.passage?.id === q.passage.id && last.section === s.name) last.items.push(q);
        else out.push({ key: q.id, section: s.name, passage: q.passage, items: [q] });
      }
    return out;
  }, [sections]);
  const groupOf = useMemo(() => new Map(groups.flatMap((g, gi) => g.items.map((q) => [q.id, gi] as const))), [groups]);

  const [filter, setFilter] = useState<Filter>(() => (counts.bad > 0 ? 'wrong' : 'all'));
  const inFilter = (q: IQuestion) => (filter === 'all' ? true : filter === 'wrong' ? statusOf(q) === 'bad' : filter === 'blank' ? statusOf(q) === 'blank' : flagSet.has(q.id));
  const filtered = questions.filter(inFilter);

  const [current, setCurrent] = useState<string | undefined>(() => (questions.find(inFilter) ?? questions[0])?.id);
  const [allScripts, setAllScripts] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [goto, setGoto] = useState('');
  const topRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const scrollOnChange = useRef(false);

  const cur = current ? questions.find((q) => q.id === current) : undefined;
  const group = cur ? groups[groupOf.get(cur.id) ?? 0] : undefined;

  /** Chuyển tới câu: hiện nhóm của câu, cuộn lên đầu khung xem (câu sau trong nhóm → cuộn tới đúng câu) */
  const goTo = (id: string) => {
    scrollOnChange.current = true;
    setCurrent(id);
    setSheet(false);
  };
  useEffect(() => {
    if (!scrollOnChange.current || !cur || !group) return;
    scrollOnChange.current = false;
    const first = group.items[0].id === cur.id;
    const el = first ? topRef.current : document.getElementById(`rq-${cur.id}`);
    const y = (el?.getBoundingClientRect().top ?? 0) + window.scrollY - 88;
    if (Math.abs(window.scrollY - y) > 4) window.scrollTo({ top: Math.max(0, y) });
  }, [cur, group]);

  // ô đang xem luôn nằm trong vùng nhìn thấy của bảng câu hỏi (bảng tự cuộn)
  useEffect(() => {
    const box = paletteRef.current;
    const cell = box?.querySelector<HTMLElement>(`[data-q="${current}"]`);
    if (!box || !cell) return;
    const top = cell.offsetTop - box.offsetTop;
    if (top < box.scrollTop + 8 || top > box.scrollTop + box.clientHeight - 40) box.scrollTo({ top: top - box.clientHeight / 2 });
  }, [current]);

  // đổi bộ lọc: câu đang xem không thuộc bộ lọc → sang câu đầu tiên của bộ lọc
  const changeFilter = (f: Filter) => {
    setFilter(f);
    const ok = (q: IQuestion) => (f === 'all' ? true : f === 'wrong' ? statusOf(q) === 'bad' : f === 'blank' ? statusOf(q) === 'blank' : flagSet.has(q.id));
    if (cur && ok(cur)) return;
    const first = questions.find(ok);
    if (first) goTo(first.id);
  };

  // ‹ ›: câu trước / sau trong bộ lọc, bỏ qua câu cùng nhóm đang hiện
  const step = (dir: 1 | -1) => {
    if (!cur) return;
    const gi = groupOf.get(cur.id) ?? 0;
    const idx = questions.indexOf(cur);
    const pool = dir === 1 ? questions.slice(idx + 1) : questions.slice(0, idx).reverse();
    const next = pool.find((q) => inFilter(q) && groupOf.get(q.id) !== gi);
    // lùi về nhóm trước → mở câu đầu tiên (trong bộ lọc) của nhóm đó
    if (next) goTo(dir === -1 ? (groups[groupOf.get(next.id)!].items.find(inFilter) ?? next).id : next.id);
  };
  const hasPrev = !!cur && questions.slice(0, questions.indexOf(cur)).some((q) => inFilter(q) && groupOf.get(q.id) !== groupOf.get(cur.id));
  const hasNext = !!cur && questions.slice(questions.indexOf(cur) + 1).some((q) => inFilter(q) && groupOf.get(q.id) !== groupOf.get(cur.id));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      // không bắt phím khi đang gõ, khi giữ Shift (Shift + mũi tên để bôi đen tra nghĩa), khi đang có vùng bôi đen, hoặc trong nhóm nút lọc
      if (t.closest('input, textarea, select, [contenteditable="true"], [role="radiogroup"]') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (window.getSelection && !window.getSelection()?.isCollapsed) return;
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const submitGoto = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(goto);
    if (n >= 1 && n <= questions.length) {
      goTo(questions[n - 1].id);
      setGoto('');
    }
  };

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'Tất cả', count: questions.length },
    { key: 'wrong', label: 'Sai', count: counts.bad },
    { key: 'blank', label: 'Chưa trả lời', count: counts.blank },
    { key: 'flag', label: 'Đánh dấu', count: flagged.length },
  ];

  const palette = (scrollable: boolean) => (
    <div className="flex min-h-0 flex-col">
      <div className="space-y-3 border-b border-slate-200 pb-3">
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Lọc câu">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={filter === f.key}
              onClick={() => changeFilter(f.key)}
              className={cn(
                'flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                filter === f.key ? 'qr-info qr-tint qr-ink border-2 font-semibold' : 'border-slate-200 text-slate-600 hover:border-slate-400'
              )}
            >
              {f.label}
              <span className="tabular-nums opacity-80">{f.count}</span>
            </button>
          ))}
        </div>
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
            className="h-8 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 text-sm tabular-nums text-slate-900 outline-none focus:border-slate-500"
          />
          <Button type="submit" size="xs" variant="outline" disabled={!goto}>
            Đi
          </Button>
        </form>
      </div>
      <div ref={scrollable ? paletteRef : undefined} className={cn('space-y-3 py-3', scrollable && 'min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:thin]')}>
        {sections.map((s) => (
          <div key={s.id}>
            <p className="mb-1.5 truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500" title={s.name}>
              {s.name}
            </p>
            <div className="grid grid-cols-8 gap-1">
              {s.questions.map((q) => {
                const st = statusOf(q);
                const on = current === q.id;
                const sameGroup = !on && !!cur && groupOf.get(q.id) === groupOf.get(cur.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    data-q={q.id}
                    onClick={() => goTo(q.id)}
                    aria-current={on ? 'true' : undefined}
                    title={`Câu ${numberOf.get(q.id)} · ${st === 'ok' ? 'Đúng' : st === 'bad' ? `Sai, chọn ${answers[q.id]}` : 'Chưa trả lời'}${flagSet.has(q.id) ? ' · Đã đánh dấu' : ''}`}
                    className={cn(
                      'relative flex h-7 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums',
                      CELL[st],
                      !inFilter(q) && !on && 'opacity-35',
                      on && 'outline outline-2 outline-offset-1 outline-indigo-500',
                      sameGroup && 'outline outline-1 outline-offset-1 outline-indigo-400/60'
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
      </div>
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

  const posInFilter = cur ? filtered.indexOf(cur) : -1;
  const range = group ? (group.items.length > 1 ? `Câu ${numberOf.get(group.items[0].id)}–${numberOf.get(group.items[group.items.length - 1].id)}` : `Câu ${numberOf.get(group.items[0].id)}`) : '';
  const showPassage = !!group?.passage && (group.passage.imageUrl || group.passage.content || group.passage.title);

  return (
    <section aria-labelledby="review-title">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 id="review-title" className="text-lg font-semibold text-slate-900">
            Xem lại bài làm
          </h2>
          <p className="text-sm text-slate-500">Chọn số câu ở Bảng câu hỏi để xem · phím ← → chuyển câu</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {questions.some((q) => q.script?.lines?.length) && (
            <Button size="sm" variant={allScripts ? 'primary' : 'outline'} leftIcon={<Headphones className="h-4 w-4" />} onClick={() => setAllScripts((v) => !v)} aria-pressed={allScripts}>
              {allScripts ? 'Ẩn script' : 'Luôn mở script'}
            </Button>
          )}
          {onOpenMistakes && (
            <Button size="sm" variant="soft" leftIcon={<BookmarkPlus className="h-4 w-4" />} onClick={onOpenMistakes}>
              Sổ lỗi sai
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div ref={topRef} className="min-w-0">
          {!group || !cur ? (
            <EmptyState title="Không có câu nào" compact />
          ) : (
            <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              {/* thanh điều hướng của khung xem */}
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {range} <span className="font-normal text-slate-500">· {group.section}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {posInFilter >= 0 ? `${posInFilter + 1}/${filtered.length} câu trong mục "${filters.find((f) => f.key === filter)!.label}"` : `Câu này không thuộc mục "${filters.find((f) => f.key === filter)!.label}"`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="xs" variant="outline" onClick={() => step(-1)} disabled={!hasPrev} aria-label="Câu trước" leftIcon={<ChevronLeft className="h-4 w-4" />}>
                    <span className="max-sm:hidden">Trước</span>
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => step(1)} disabled={!hasNext} aria-label="Câu sau" rightIcon={<ChevronRight className="h-4 w-4" />}>
                    <span className="max-sm:hidden">Sau</span>
                  </Button>
                </div>
              </div>
              {showPassage && (
                <div className="border-b border-slate-200 p-4 md:p-5">
                  <PassageBlock key={group.key} passage={group.passage!} hideAudio bare full tools fills={blankFills(group.items, group.passage!.content)} />
                </div>
              )}
              {group.items.map((q) => (
                <div key={q.id} id={`rq-${q.id}`} className={cn('p-4 md:p-5 [&+&]:border-t [&+&]:border-slate-200', group.items.length > 1 && q.id === cur.id && 'bg-indigo-500/[0.04]')}>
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
                        {revised?.[q.id] && <span className="text-[11px] font-semibold text-amber-700">Đáp án đã hiệu đính sau khi bạn nộp: nay là {revised[q.id]}</span>}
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
          )}
        </div>

        {/* Bảng câu hỏi: dính khi cuộn, phần số câu tự cuộn bên trong */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 flex max-h-[calc(100vh-7.5rem)] flex-col rounded-xl border border-slate-200 bg-white p-4">
            <p className="mb-3 text-sm font-semibold text-slate-900">Bảng câu hỏi</p>
            {palette(true)}
          </div>
        </aside>
      </div>

      {/* Điện thoại / máy tính bảng: nút nổi (góc trái, tránh nút chat) — portal ra body vì khung trang có transform */}
      {createPortal(
        <>
          <button
            type="button"
            onClick={() => setSheet(true)}
            className="fixed bottom-20 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg lg:hidden"
          >
            <Grid3x3 className="h-4 w-4" /> Bảng câu hỏi{cur ? ` · ${numberOf.get(cur.id)}` : ''}
          </button>
          {sheet && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-label="Bảng câu hỏi">
              <button type="button" aria-label="Đóng" className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
              <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-8">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900">Bảng câu hỏi</p>
                  <button type="button" onClick={() => setSheet(false)} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Đóng">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {palette(false)}
              </div>
            </div>
          )}
        </>,
        document.body
      )}
    </section>
  );
};
