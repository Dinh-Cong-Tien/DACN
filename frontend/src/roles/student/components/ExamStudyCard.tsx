/**
 * Từ vựng & ngữ pháp lấy từ chính đề đã làm, theo từng Part (trang kết quả bài thi).
 * Không xếp mức độ khó — sắp theo số lần gặp trong đề; bấm Lưu để đưa vào sổ từ (kèm câu trong đề) và tô sáng.
 */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookmarkPlus, BookOpen, Check, Languages, ListTree } from 'lucide-react';
import { Card, CardHeader, Tabs, EmptyState, Button } from '@/shared/components/ui';
import { cn } from '@/shared/utils';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { saveWord, useExamStudy, useInvalidateSavedWords, useSavedWords, type StudyGrammar, type StudyWord } from '@/shared/api/vocabNotes';

const PAGE = 24;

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

const WordItem: React.FC<{ w: StudyWord; saved: boolean; onSaved: () => void }> = ({ w, saved, onSaved }) => {
  const [busy, setBusy] = useState(false);
  const save = () => {
    setBusy(true);
    saveWord({ word: w.word, sentence: w.example })
      .then(() => {
        toast.success(`Đã lưu "${w.word}"`, 'Từ được tô sáng trong bài và có trong lịch ôn.');
        onSaved();
      })
      .catch((e) => toast.error('Chưa lưu được', errorMessage(e)))
      .finally(() => setBusy(false));
  };
  return (
    <li className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold text-slate-900">{w.word}</span>
          <span className="text-xs italic text-slate-400">{w.pos}</span>
          {w.ipa && <span className="text-xs text-slate-400">{w.ipa}</span>}
        </p>
        <p className="mt-0.5 text-sm text-slate-700">{w.meaningVi}</p>
        <p className="mt-1 line-clamp-2 text-xs italic text-slate-500">
          <Mark text={w.example} match={w.word} />
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-2">
        <span className="text-[11px] tabular-nums text-slate-400">{w.count} lần</span>
        {saved ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-800">
            <Check className="h-3.5 w-3.5" /> Đã lưu
          </span>
        ) : (
          <Button size="xs" variant="soft" leftIcon={<BookmarkPlus className="h-3.5 w-3.5" />} loading={busy} onClick={save}>
            Lưu
          </Button>
        )}
      </div>
    </li>
  );
};

const GrammarItem: React.FC<{ g: StudyGrammar }> = ({ g }) => (
  <li className="rounded-xl border border-slate-200 bg-white p-3.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold text-slate-900">{g.name}</p>
      <span className="flex items-center gap-2 text-[11px] text-slate-400">
        <span className={cn('rounded-md px-1.5 py-0.5 font-semibold', g.source === 'question' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600')}>{g.source === 'question' ? 'Chủ điểm câu hỏi' : 'Trong văn bản đề'}</span>
        <span className="tabular-nums">{g.source === 'question' ? `${g.count} câu` : `${g.count} câu chứa`}</span>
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
  const [view, setView] = useState<'words' | 'grammar'>('words');
  const [shown, setShown] = useState(PAGE);
  const cur = parts.find((p) => p.part === part) ?? parts[0];
  const savedSet = useMemo(() => new Set((saved ?? []).flatMap((w) => [w.wordId, w.word.toLowerCase()])), [saved]);

  if (!enabled) return null;
  return (
    <Card hard className="mb-6 animate-fade-up" padding="none">
      <div className="flex flex-col gap-3 border-b-2 border-slate-900/10 p-5 md:flex-row md:items-center md:justify-between">
        <CardHeader title="Từ vựng & ngữ pháp trong đề" subtitle="Lấy từ chính câu hỏi, đoạn văn và script của từng Part bạn vừa làm" icon={<Languages />} className="mb-0" />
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
      <div className="space-y-4 bg-paper p-5">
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
              <div role="tablist" className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
                <button type="button" role="tab" aria-selected={view === 'words'} onClick={() => setView('words')} className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5', view === 'words' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')}>
                  <BookOpen className="h-3.5 w-3.5" /> Từ vựng · {cur.totalWords}
                </button>
                <button type="button" role="tab" aria-selected={view === 'grammar'} onClick={() => setView('grammar')} className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5', view === 'grammar' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')}>
                  <ListTree className="h-3.5 w-3.5" /> Ngữ pháp · {cur.grammar.length}
                </button>
              </div>
            </div>
            {view === 'words' ? (
              cur.words.length ? (
                <>
                  <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                    {cur.words.slice(0, shown).map((w) => (
                      <WordItem key={w.wordId} w={w} saved={savedSet.has(w.wordId) || savedSet.has(w.word.toLowerCase())} onSaved={invalidate} />
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Hiện {Math.min(shown, cur.words.length)}/{cur.totalWords} từ, sắp theo số lần gặp trong {cur.name.split(' · ')[0]}
                      {cur.totalWords > cur.words.length && ` (tối đa ${cur.words.length} từ gặp nhiều nhất)`}.
                    </span>
                    {shown < cur.words.length && (
                      <Button size="xs" variant="outline" onClick={() => setShown((s) => s + PAGE)}>
                        Xem thêm
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <EmptyState title="Chưa có từ vựng" description="Part này chưa có văn bản tiếng Anh để tổng hợp (ví dụ đề chỉ có bản dịch)." compact />
              )
            ) : cur.grammar.length ? (
              <ul className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                {cur.grammar.map((g) => (
                  <GrammarItem key={g.key} g={g} />
                ))}
              </ul>
            ) : (
              <EmptyState title="Chưa nhận diện được cấu trúc ngữ pháp" compact />
            )}
          </>
        )}
      </div>
    </Card>
  );
};
