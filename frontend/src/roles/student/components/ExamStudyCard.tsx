/**
 * Từ vựng & ngữ pháp lấy từ chính đề đã làm, theo từng Part (trang kết quả bài thi). Không xếp mức độ khó.
 *  - Từ nhiều nghĩa: mỗi nghĩa trong từ điển kèm các câu trong đề dùng đúng nghĩa đó (dịch câu để chọn nghĩa) —
 *    học một từ qua nhiều ngữ cảnh, nhớ lâu hơn.
 *  - Từ mới: từ một nghĩa mức B2 trở lên, cụm động từ — bỏ các từ cũ, đơn giản.
 *  - Ngữ pháp: chủ điểm câu Part 5 + cấu trúc nhận diện trong văn bản đề.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookmarkPlus, Check, Languages, ListTree, Shapes, Sparkles } from 'lucide-react';
import { Card, CardHeader, Tabs, EmptyState, Button } from '@/shared/components/ui';
import { cn } from '@/shared/utils';
import '@/engines/exam/QuestionRenderer.css';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { saveWord, translateSentence, useExamStudy, useInvalidateSavedWords, useSavedWords, type StudyGrammar, type StudySense, type StudyWord } from '@/shared/api/vocabNotes';

const PAGE = 12;
type View = 'multi' | 'new' | 'grammar';

/** Bôi đậm phần khớp trong câu ví dụ */
const Mark: React.FC<{ text: string; match?: string }> = ({ text, match }) => {
  const i = match ? text.toLowerCase().indexOf(match.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <b className="font-semibold text-slate-900">{text.slice(i, i + match!.length)}</b>
      {text.slice(i + match!.length)}
    </>
  );
};

const POS_VI: Record<string, string> = { n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'trạng từ', phr: 'cụm từ', 'phr.v': 'cụm động từ', 'v.phr': 'cụm động từ', prep: 'giới từ' };
const posLabel = (p: string) => p.split('/').map((x) => POS_VI[x] ?? x).filter((x, i, a) => a.indexOf(x) === i).join(' / ');

const useSentenceVi = (text: string, enabled = true) => {
  const [vi, setVi] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    translateSentence(text).then((v) => alive && setVi(v));
    return () => {
      alive = false;
    };
  }, [text, enabled]);
  return vi;
};

const VI_STOP = new Set('sự việc người cái làm được có của cho một các những bị vào ra lại nhau'.split(' '));
/** Nghĩa nào khớp với bản dịch câu: trùng cả cụm nghĩa (2 điểm) hoặc trùng chữ chính (1 điểm); hoà → theo từ loại đoán được */
const pickSense = (senses: StudySense[], vi: string | null | undefined, pos?: string): number => {
  const low = (vi ?? '').toLowerCase();
  const score = senses.map((s) => {
    let best = 0;
    for (const m of s.meaningVi.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;/]/)) {
      const t = m.trim();
      if (!t) continue;
      if (low && low.includes(t)) best = Math.max(best, 2);
      else if (low && t.split(/\s+/).some((w) => w.length > 1 && !VI_STOP.has(w) && low.includes(w))) best = Math.max(best, 1);
    }
    if (pos && s.pos.split('/').some((p) => p === pos || (pos === 'v' && p.startsWith('v')))) best += 0.5;
    return best;
  });
  const top = Math.max(...score);
  return top > 0.5 || (top === 0.5 && score.filter((x) => x === 0.5).length === 1) ? score.indexOf(top) : -1;
};

const SaveButton: React.FC<{ w: StudyWord; saved: boolean; meaning?: string; sentence?: string; onSaved: () => void }> = ({ w, saved, meaning, sentence, onSaved }) => {
  const [busy, setBusy] = useState(false);
  if (saved)
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-md qr-warn qr-tint qr-ink border px-2 py-1 text-[11px] font-semibold">
        <Check className="h-3.5 w-3.5" /> Đã lưu
      </span>
    );
  return (
    <Button
      size="xs"
      variant="outline"
      className="shrink-0"
      leftIcon={<BookmarkPlus className="h-3.5 w-3.5" />}
      loading={busy}
      onClick={() => {
        setBusy(true);
        saveWord({ word: w.word, sentence, meaning })
          .then(() => {
            toast.success(`Đã lưu "${w.word}"`, meaning ? `Nghĩa: ${meaning}` : 'Từ được tô sáng trong bài và có trong lịch ôn.');
            onSaved();
          })
          .catch((e) => toast.error('Chưa lưu được', errorMessage(e)))
          .finally(() => setBusy(false));
      }}
    >
      Lưu
    </Button>
  );
};

/** Bản dịch của nhiều câu (undefined = đang dịch) — lưu theo nội dung câu, đổi Part không lẫn trạng thái cũ */
const useSentencesVi = (texts: string[]) => {
  const [vi, setVi] = useState<Record<string, string | null>>({});
  const key = texts.join('|');
  useEffect(() => {
    let alive = true;
    texts.forEach((t) => translateSentence(t).then((v) => alive && setVi((m) => ({ ...m, [t]: v }))));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return texts.map((t) => (t in vi ? vi[t] : undefined));
};

const MultiWord: React.FC<{ w: StudyWord; saved: boolean; onSaved: () => void }> = ({ w, saved, onSaved }) => {
  // nghĩa của từng câu: undefined = đang dịch, -1 = chưa xác định
  const vi = useSentencesVi(w.contexts.map((c) => c.text));
  const picked = w.contexts.map((c, i) => (vi[i] === undefined ? undefined : pickSense(w.senses, vi[i], c.pos)));
  const done = picked.every((p) => p !== undefined);
  const used = new Set(picked.filter((p): p is number => p !== undefined && p >= 0));
  const mainSense = picked.find((p): p is number => p !== undefined && p >= 0);
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="text-base font-semibold text-slate-900">{w.word}</span>
          {w.ipa && <span className="text-xs text-slate-500">{w.ipa}</span>}
          <span className="text-xs text-slate-500">· {w.senses.length} nghĩa</span>
        </p>
        <SaveButton w={w} saved={saved} meaning={mainSense !== undefined ? w.senses[mainSense].meaningVi : undefined} sentence={w.contexts[0]?.text} onSaved={onSaved} />
      </div>
      <ol className="mt-3 space-y-2">
        {w.senses.map((s, si) => {
          const inExam = used.has(si);
          const ctx = w.contexts.map((c, i) => ({ c, i })).filter(({ i }) => picked[i] === si);
          return (
            <li key={si} className={cn('rounded-lg border px-3 py-2', inExam ? 'qr-ok qr-tint' : 'border-slate-200')}>
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className={cn('font-semibold', inExam ? 'qr-ink' : 'text-slate-800')}>{s.meaningVi}</span>
                <span className="text-xs text-slate-500">{posLabel(s.pos)}</span>
                {inExam ? (
                  <span className="qr-ink ml-auto text-[11px] font-semibold">Nghĩa trong đề</span>
                ) : (
                  done && <span className="ml-auto text-[11px] text-slate-400">Nghĩa khác của từ</span>
                )}
              </p>
              {ctx.map(({ c, i }) => (
                <Sentence key={i} text={c.text} match={c.form} />
              ))}
            </li>
          );
        })}
      </ol>
      {/* câu chưa xác định được nghĩa → vẫn hiện để tự đối chiếu */}
      {w.contexts.map((c, i) =>
        picked[i] === -1 || picked[i] === undefined ? (
          <div key={i} className="mt-2 px-1">
            <p className="text-[11px] font-semibold text-slate-400">{picked[i] === undefined ? 'Đang dịch câu trong đề…' : 'Trong câu này từ mang nghĩa khác — xem bản dịch'}</p>
            <Sentence text={c.text} match={c.form} />
          </div>
        ) : null
      )}
    </li>
  );
};

const Sentence: React.FC<{ text: string; match: string; translate?: boolean }> = ({ text, match, translate = true }) => {
  const vi = useSentenceVi(text, translate);
  return (
    <div className="mt-1.5 border-l-2 border-slate-200 pl-2.5">
      <p className="text-[13px] leading-relaxed text-slate-700">
        <Mark text={text} match={match} />
      </p>
      {translate && vi && <p className="text-[13px] leading-relaxed text-slate-500">{vi}</p>}
    </div>
  );
};

const NewWord: React.FC<{ w: StudyWord; saved: boolean; onSaved: () => void }> = ({ w, saved, onSaved }) => {
  const [showVi, setShowVi] = useState(false);
  const c = w.contexts[0];
  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-base font-semibold text-slate-900">{w.word}</span>
            {w.ipa && <span className="text-xs text-slate-500">{w.ipa}</span>}
            {w.level && <span className="rounded bg-slate-100 px-1.5 py-px text-[10px] font-semibold text-slate-600">{w.level}</span>}
          </p>
          <p className="mt-0.5 text-sm text-slate-800">
            {w.senses[0]?.meaningVi} <span className="text-xs text-slate-500">· {posLabel(w.pos)}</span>
          </p>
        </div>
        <SaveButton w={w} saved={saved} meaning={w.senses[0]?.meaningVi} sentence={c?.text} onSaved={onSaved} />
      </div>
      {c && (
        <>
          <Sentence text={c.text} match={c.form} translate={showVi} />
          {!showVi && (
            <button type="button" onClick={() => setShowVi(true)} className="mt-1.5 self-start text-xs font-semibold text-indigo-700 hover:underline">
              Dịch câu
            </button>
          )}
        </>
      )}
    </li>
  );
};

const GrammarItem: React.FC<{ g: StudyGrammar }> = ({ g }) => (
  <li className="rounded-xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold text-slate-900">{g.name}</p>
      <span className="flex items-center gap-2 text-[11px] text-slate-500">
        <span className={cn('rounded-md px-1.5 py-0.5 font-semibold', g.source === 'question' ? 'bg-indigo-500/10 text-indigo-700' : 'bg-slate-100 text-slate-600')}>{g.source === 'question' ? 'Chủ điểm câu hỏi' : 'Trong văn bản đề'}</span>
        <span className="tabular-nums">{g.count} câu</span>
      </span>
    </div>
    <ul className="mt-2 space-y-1.5">
      {g.examples.map((e, i) => (
        <li key={i} className="border-l-2 border-slate-200 pl-2.5 text-[13px] leading-relaxed text-slate-600">
          <Mark text={e.text} match={e.match} />
        </li>
      ))}
    </ul>
    {g.slug && (
      <Link to={`/app/grammar/${g.slug}`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline">
        Ôn chủ điểm này <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    )}
  </li>
);

export const ExamStudyCard: React.FC<{ attemptId?: string; enabled?: boolean }> = ({ attemptId, enabled = true }) => {
  const { data, isLoading, error } = useExamStudy(attemptId, enabled);
  const { data: saved } = useSavedWords();
  const invalidate = useInvalidateSavedWords();
  const parts = data?.parts ?? [];
  const [part, setPart] = useState<string>('');
  const [view, setView] = useState<View>('multi');
  const [shown, setShown] = useState(PAGE);
  const cur = parts.find((p) => p.part === part) ?? parts[0];
  const savedSet = useMemo(() => new Set((saved ?? []).flatMap((w) => [w.wordId, w.word.toLowerCase()])), [saved]);
  const isSaved = (w: StudyWord) => savedSet.has(w.wordId) || savedSet.has(w.word.toLowerCase());

  if (!enabled) return null;
  const list = cur ? cur.words.filter((w) => w.kind === view) : [];
  const views: { key: View; label: string; icon: React.ReactNode; count: number }[] = cur
    ? [
        { key: 'multi', label: 'Từ nhiều nghĩa', icon: <Shapes className="h-3.5 w-3.5" />, count: cur.multiCount },
        { key: 'new', label: 'Từ mới', icon: <Sparkles className="h-3.5 w-3.5" />, count: cur.newCount },
        { key: 'grammar', label: 'Ngữ pháp', icon: <ListTree className="h-3.5 w-3.5" />, count: cur.grammar.length },
      ]
    : [];
  return (
    <Card className="mb-6" padding="none">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
        <CardHeader title="Từ vựng & ngữ pháp trong đề" subtitle="Từ nhiều nghĩa theo ngữ cảnh, từ mới và cấu trúc ngữ pháp của từng Part bạn vừa làm" icon={<Languages />} className="mb-0" />
        {parts.length > 1 && (
          <div className="-mx-1 overflow-x-auto px-1">
            <Tabs
              variant="pill"
              value={cur?.part ?? ''}
              onChange={(k) => {
                setPart(k);
                setShown(PAGE);
              }}
              items={parts.map((p) => ({ key: p.part, label: p.name.split(' · ')[0] }))}
            />
          </div>
        )}
      </div>
      <div className="space-y-4 p-5">
        {isLoading ? (
          <p className="text-sm text-slate-500">Đang tổng hợp từ vựng và ngữ pháp của đề…</p>
        ) : error ? (
          <EmptyState title="Chưa tổng hợp được" description={errorMessage(error)} compact />
        ) : !cur ? (
          <EmptyState title="Đề không có Part TOEIC để tổng hợp" compact />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-800">{cur.name}</p>
              <div role="tablist" className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
                {views.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    role="tab"
                    aria-selected={view === v.key}
                    onClick={() => {
                      setView(v.key);
                      setShown(PAGE);
                    }}
                    className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5', view === v.key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')}
                  >
                    {v.icon} {v.label} · {v.count}
                  </button>
                ))}
              </div>
            </div>
            {view !== 'grammar' && (
              <p className="text-[13px] text-slate-500">
                {view === 'multi'
                  ? 'Từ có nhiều nghĩa: nghĩa tô xanh là nghĩa của từ trong câu bạn vừa gặp ở đề, bên dưới là các nghĩa khác — học theo ngữ cảnh để nhớ lâu.'
                  : 'Từ và cụm từ mức B2 trở lên xuất hiện trong Part này (đã bỏ các từ thông dụng).'}
              </p>
            )}
            {view === 'grammar' ? (
              cur.grammar.length ? (
                <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {cur.grammar.map((g) => (
                    <GrammarItem key={g.key} g={g} />
                  ))}
                </ul>
              ) : (
                <EmptyState title="Chưa nhận diện được cấu trúc ngữ pháp" compact />
              )
            ) : list.length ? (
              <>
                <ul className={cn('grid grid-cols-1 gap-3', view === 'multi' ? 'lg:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3')}>
                  {list.slice(0, shown).map((w) => (view === 'multi' ? <MultiWord key={`${cur.part}-${w.wordId}`} w={w} saved={isSaved(w)} onSaved={invalidate} /> : <NewWord key={`${cur.part}-${w.wordId}`} w={w} saved={isSaved(w)} onSaved={invalidate} />))}
                </ul>
                {shown < list.length && (
                  <div className="flex justify-center">
                    <Button size="sm" variant="outline" onClick={() => setShown((s) => s + PAGE)}>
                      Xem thêm ({list.length - shown})
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <EmptyState title={view === 'multi' ? 'Không có từ nhiều nghĩa' : 'Không có từ mới'} description="Part này không có từ thuộc nhóm này." compact />
            )}
          </>
        )}
      </div>
    </Card>
  );
};
