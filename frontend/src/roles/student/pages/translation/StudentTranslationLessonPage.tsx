/**
 * Một bài luyện dịch — /app/translation/:id
 * Dịch từng câu tiếng Việt sang tiếng Anh → so khớp từ với câu mẫu (điểm 0–100, đạt ≥ 70), tô từ còn thiếu / thừa.
 * Gợi ý: cấu trúc cần dùng (bài ngữ pháp) hoặc vài từ đầu câu mẫu. Xem đáp án trước khi đạt → câu ghi "đã xem đáp án".
 * Thư / bài luận: có đề bài gốc và phần ghép "Bài dịch của bạn" cạnh bài mẫu khi đã dịch các câu.
 * Phím tắt: Ctrl + Enter kiểm tra · Enter (sau khi kiểm tra) sang câu tiếp.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Eye, Lightbulb, RotateCcw, Volume2 } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Breadcrumb, Button, EmptyState, Skeleton } from '@/shared/components/ui';
import { errorMessage } from '@/shared/api/client';
import { TRANSLATION_PASS, useSaveTranslationSentence, useTranslationLesson, type TranslationGroup } from '@/shared/api/vstepPractice';
import type { SentenceMatch } from '@/shared/utils/textMatch';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';

const GROUP_LABEL: Record<TranslationGroup, string> = { GRAMMAR: 'Cấu trúc ngữ pháp', LETTER: 'Dịch thư', ESSAY: 'Dịch bài luận' };
const tone = (score?: number) => (score === undefined ? 'slate' : score >= TRANSLATION_PASS ? 'emerald' : score >= 40 ? 'amber' : 'rose');
const DOT: Record<string, string> = { slate: 'border-slate-200 text-slate-500', emerald: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700', amber: 'border-amber-500/50 bg-amber-500/15 text-amber-700', rose: 'border-rose-500/50 bg-rose-500/10 text-rose-700' };

const speak = (text: string) => {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* trình duyệt không hỗ trợ */
  }
};

export const StudentTranslationLessonPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data: l, isLoading, error } = useTranslationLesson(id);
  const save = useSaveTranslationSentence(id);
  useDocumentTitle(l ? `Luyện dịch · ${l.title}` : 'Luyện dịch');

  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<SentenceMatch | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [promptOpen, setPromptOpen] = useState(true);
  /** câu đã gõ trong lần học này (ghép bài dịch) */
  const [typed, setTyped] = useState<Record<number, string>>({});
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Vào bài → câu đầu tiên chưa đạt
  const started = useRef<string | null>(null);
  useEffect(() => {
    if (!l || started.current === l.id) return;
    started.current = l.id;
    const first = l.sentences.findIndex((s) => (l.scores[String(s.id)] ?? 0) < TRANSLATION_PASS);
    setIdx(first < 0 ? 0 : first);
    setTyped({});
  }, [l]);
  const s = l?.sentences[idx];
  useEffect(() => {
    setInput(s ? (typed[s.id] ?? '') : '');
    setResult(null);
    setShowHint(false);
    setRevealed(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [idx, s?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const best = s && l ? l.scores[String(s.id)] : undefined;
  const hint = s?.hint ?? '';

  // kết quả trả về muộn khi học viên đã chuyển sang câu khác → bỏ (không hiện điểm / câu mẫu của câu cũ lên câu mới)
  const curId = useRef<number | undefined>(undefined);
  curId.current = s?.id;
  const check = () => {
    if (!s || !input.trim()) return toast.warning('Hãy gõ câu dịch của bạn');
    setTyped((t) => ({ ...t, [s.id]: input.trim() }));
    // máy chủ chấm (cùng công thức) — chưa đạt thì câu mẫu được che, sửa rồi kiểm tra lại
    save.mutate({ sentenceId: s.id, text: input }, { onSuccess: (r, v) => v.sentenceId === curId.current && setResult(r.match), onError: (e) => toast.error('Chưa chấm được câu này', errorMessage(e)) });
  };
  const reveal = () => {
    if (!s) return;
    // xem đáp án khi chưa đạt → ghi nhận đã xem (câu này không tính vào bài giáo viên giao)
    save.mutate({ sentenceId: s.id, revealed: true }, { onSuccess: (_r, v) => { if (v.sentenceId === curId.current) (setResult(null), setRevealed(true)); }, onError: (e) => toast.error('Chưa mở được đáp án', errorMessage(e)) });
  };
  const go = (d: 1 | -1) => l && setIdx((i) => Math.min(l.sentences.length - 1, Math.max(0, i + d)));

  const paragraph = useMemo(() => (l ? l.sentences.map((x) => typed[x.id]).filter(Boolean).join(' ') : ''), [l, typed]);
  const typedCount = l ? l.sentences.filter((x) => typed[x.id]).length : 0;

  if (isLoading) return <Skeleton className="h-96" />;
  if (error || !l || !s) return <EmptyState title="Không mở được bài dịch" description={errorMessage(error)} action={<Button to="/app/translation">Về danh sách</Button>} />;

  const pct = Math.round((l.progress.done / Math.max(1, l.progress.total)) * 100);
  const isLast = idx === l.sentences.length - 1;

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: 'Luyện dịch', to: '/app/translation' }, { label: GROUP_LABEL[l.group], to: `/app/translation?nhom=${l.group}` }, { label: l.title }]} />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold">
            <span className="rounded bg-slate-500/10 px-1.5 py-0.5 text-slate-600">{GROUP_LABEL[l.group]}</span>
            {l.level && <span className="rounded bg-indigo-500/10 px-1.5 py-0.5 text-indigo-700">{l.level}</span>}
            {l.type && <span className="rounded bg-slate-500/10 px-1.5 py-0.5 text-slate-600">{l.type}</span>}
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900">{l.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{l.description}</p>
        </div>
        <div className="w-full max-w-xs">
          <p className="flex justify-between text-xs text-slate-500">
            <span>Câu đạt (≥ {TRANSLATION_PASS} điểm)</span>
            <span className="font-semibold tabular-nums text-slate-900">
              {l.progress.done}/{l.progress.total}
            </span>
          </p>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-500/15">
            <div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </header>

      {l.prompt && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <button type="button" onClick={() => setPromptOpen((o) => !o)} className="flex w-full items-center justify-between px-5 py-3 text-left font-semibold text-slate-900">
            Đề bài gốc
            <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', promptOpen && 'rotate-180')} />
          </button>
          {promptOpen && (
            <div className="space-y-1.5 border-t border-slate-200 px-5 py-3 text-[14px] leading-relaxed text-slate-700">
              <p className="font-semibold text-slate-900">{l.prompt.title}</p>
              <p className="whitespace-pre-line">{l.prompt.content}</p>
            </div>
          )}
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
        {/* Câu đang dịch */}
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">
              Câu {idx + 1}/{l.sentences.length}
            </span>
            {best !== undefined && <span className={cn('rounded-full border px-2 py-0.5 font-semibold tabular-nums', DOT[tone(best)])}>Điểm cao nhất: {best}</span>}
          </div>
          <p className="mt-3 text-lg font-semibold leading-relaxed text-slate-900">{s.vi}</p>

          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (result) setResult(null);
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                check();
              } else if (e.key === 'Enter' && !e.shiftKey && result) {
                e.preventDefault();
                if (!isLast) go(1);
              }
            }}
            rows={3}
            spellCheck={false}
            placeholder="Gõ câu tiếng Anh của bạn…"
            className="mt-4 w-full resize-y rounded-xl border border-slate-300 bg-white p-3 text-[15px] leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Ctrl + Enter để kiểm tra · Enter sang câu tiếp sau khi kiểm tra</p>

          {showHint && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-[13px] text-slate-700">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> {hint}
            </p>
          )}

          {result && (
            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  {result.score >= TRANSLATION_PASS ? 'Đạt — câu dịch sát câu mẫu' : result.score >= 40 ? 'Gần đúng — so với câu mẫu bên dưới' : 'Chưa sát — xem câu mẫu và thử lại'}
                </p>
                <span className={cn('rounded-full border px-2.5 py-0.5 text-sm font-bold tabular-nums', DOT[tone(result.score)])}>{result.score} điểm</span>
              </div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-500">
                Câu mẫu:
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500/30" /> thiếu / khác</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500/40" /> sai dạng từ (nửa điểm)</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/30" /> bạn dùng từ đồng nghĩa (đủ điểm)</span>
              </p>
              <p className="flex flex-wrap gap-x-1 gap-y-0.5 text-[15px] leading-relaxed">
                {result.reference.map((w, i) => (
                  <span
                    key={i}
                    title={w.yours ? `Bạn viết: ${w.yours}` : undefined}
                    className={cn(
                      w.mark === 'ok' && 'text-slate-900',
                      w.mark === 'missing' && 'rounded bg-rose-500/15 px-0.5 text-rose-600',
                      w.mark === 'form' && 'rounded bg-amber-500/20 px-0.5 text-amber-800',
                      w.mark === 'synonym' && 'rounded bg-emerald-500/15 px-0.5 text-emerald-800'
                    )}
                  >
                    {w.word}
                    {w.yours && <sub className="ml-0.5 text-[10px] font-semibold opacity-80">({w.yours})</sub>}
                  </span>
                ))}
                {s.en && <button type="button" onClick={() => speak(s.en)} className="ml-1 rounded p-0.5 text-slate-400 hover:text-indigo-600" aria-label="Nghe câu mẫu">
                  <Volume2 className="h-4 w-4" />
                </button>}
              </p>
              {result.extra.length > 0 && <p className="text-[13px] text-slate-500">Từ không có trong câu mẫu: {result.extra.slice(0, 12).join(', ')}</p>}
              <p className="text-[12px] text-slate-400">Hệ thống đã chấp nhận từ đồng nghĩa thông dụng, chính tả Anh – Mỹ và dạng viết tắt. Câu mẫu chỉ là một cách dịch — cách diễn đạt khác đúng ngữ pháp vẫn đúng dù điểm thấp hơn.</p>
            </div>
          )}

          {revealed && !result && (
            <div className="mt-4 rounded-xl border border-slate-200 p-4">
              <p className="text-[13px] text-slate-500">Câu mẫu:</p>
              <p className="mt-1 text-[15px] text-slate-900">
                {s.en}
                <button type="button" onClick={() => speak(s.en)} className="ml-1 align-middle text-slate-400 hover:text-indigo-600" aria-label="Nghe câu mẫu">
                  <Volume2 className="inline h-4 w-4" />
                </button>
              </p>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" leftIcon={<Lightbulb className="h-4 w-4" />} onClick={() => setShowHint(true)} disabled={showHint}>
                Gợi ý
              </Button>
              <Button variant="ghost" size="sm" leftIcon={<Eye className="h-4 w-4" />} onClick={reveal} disabled={revealed || (!!result && result.score >= TRANSLATION_PASS)} loading={save.isPending && !result}>
                Xem đáp án
              </Button>
              {result && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="h-4 w-4" />}
                  onClick={() => {
                    setResult(null);
                    inputRef.current?.focus();
                  }}
                >
                  Sửa lại
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={() => go(-1)} disabled={idx === 0}>
                Câu trước
              </Button>
              {result || revealed ? (
                <Button size="sm" rightIcon={<ArrowRight className="h-4 w-4" />} onClick={() => go(1)} disabled={isLast}>
                  Câu tiếp
                </Button>
              ) : (
                <Button size="sm" leftIcon={<Check className="h-4 w-4" />} onClick={check} loading={save.isPending}>
                  Kiểm tra
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Danh sách câu */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="font-semibold text-slate-900">Các câu trong bài</p>
            <div className="mt-3 grid grid-cols-6 gap-1.5">
              {l.sentences.map((x, i) => {
                const sc = l.scores[String(x.id)];
                const seen = l.revealed.includes(x.id) && (sc ?? 0) < TRANSLATION_PASS;
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setIdx(i)}
                    title={sc !== undefined ? `${sc} điểm${seen ? ' · đã xem đáp án' : ''}` : 'Chưa làm'}
                    className={cn('h-9 rounded-lg border text-xs font-bold tabular-nums', DOT[seen ? 'slate' : tone(sc)], i === idx && 'ring-2 ring-indigo-500 ring-offset-1', seen && 'border-dashed')}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-emerald-500/40" /> Đạt
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-amber-500/40" /> Gần đúng
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded bg-rose-500/30" /> Chưa sát
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded border border-dashed border-slate-400" /> Đã xem đáp án
              </span>
            </p>
          </section>
          <div className="flex gap-2">
            {l.prev && (
              <Button variant="outline" size="sm" fullWidth to={`/app/translation/${l.prev.id}`} leftIcon={<ArrowLeft className="h-4 w-4" />} title={l.prev.title}>
                Bài trước
              </Button>
            )}
            {l.next && (
              <Button variant="outline" size="sm" fullWidth to={`/app/translation/${l.next.id}`} rightIcon={<ArrowRight className="h-4 w-4" />} title={l.next.title}>
                Bài sau
              </Button>
            )}
          </div>
        </aside>
      </div>

      {/* Thư / bài luận: ghép bài dịch của bạn cạnh bài mẫu */}
      {l.group !== 'GRAMMAR' && typedCount >= 3 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="font-semibold text-slate-900">
            Bài dịch của bạn <span className="font-normal text-slate-500">· {typedCount}/{l.sentences.length} câu đã dịch trong lần học này</span>
          </p>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-1 text-xs font-semibold text-slate-500">Của bạn</p>
              <p className="whitespace-pre-line rounded-xl bg-slate-500/[0.05] p-3 text-[14px] leading-relaxed text-slate-800">{paragraph}</p>
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold text-slate-500">Bài mẫu</p>
              <p className="rounded-xl bg-emerald-500/[0.06] p-3 text-[14px] leading-relaxed text-slate-800">
                {l.sentences.map((x) => x.en || '[…]').join(' ')}
              </p>
              {l.sentences.some((x) => x.locked) && <p className="mt-1 text-[12px] text-slate-500">[…] = câu chưa đạt — làm đạt hoặc bấm Xem đáp án để mở câu mẫu.</p>}
            </div>
          </div>
        </section>
      )}

      <p className="text-center text-[12px] text-slate-400">
        <Link to="/app/translation" className="hover:underline">
          ← Về danh sách bài luyện dịch
        </Link>
      </p>
    </div>
  );
};
