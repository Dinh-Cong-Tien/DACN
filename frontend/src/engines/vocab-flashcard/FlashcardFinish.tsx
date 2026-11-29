/**
 * Màn hình xong lượt flashcard — dùng chung cho flashcard theo bài và theo buổi.
 * Hai lựa chọn chính: Làm lại (từ chưa nhớ / chưa chấm, hoặc cả lượt) · Tiếp tục (phần tiếp theo do trang quyết định).
 */
import React from 'react';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { Button, Card } from '@/shared/components/ui';
import type { VocabWord } from '@/shared/types';
import { cn } from '@/shared/utils';

export type FlashcardStats = { again: number; hard: number; good: number; easy: number };

export const FlashcardFinish: React.FC<{
  words: VocabWord[];
  stats: FlashcardStats;
  /** mức chấm của từng từ trong lượt (từ lướt qua không chấm → không có) */
  rated: Map<string, number>;
  /** false = lượt làm lại, không đổi lịch ôn */
  graded: boolean;
  onReplay: (words: VocabWord[]) => void;
  continueLabel: string;
  continueHint?: string;
  onContinue: () => void;
  backLabel?: string;
  onBack?: () => void;
}> = ({ words, stats, rated, graded, onReplay, continueLabel, continueHint, onContinue, backLabel, onBack }) => {
  const total = words.length;
  const good = stats.good + stats.easy;
  const unrated = words.filter((w) => !rated.has(w.id));
  const weak = words.filter((w) => !rated.has(w.id) || rated.get(w.id)! < 3);
  const pct = Math.round((good / Math.max(1, total)) * 100);
  const replay = weak.length && weak.length < total ? weak : words;

  return (
    <Card className="mx-auto max-w-xl space-y-5 text-center animate-scale-in">
      <span className={cn('mx-auto flex h-16 w-16 items-center justify-center rounded-full', pct >= 80 ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600')}>
        <CheckCircle2 className="h-8 w-8" />
      </span>
      <div>
        <h3 className="font-display text-2xl font-bold text-slate-900">Hoàn thành {total} từ!</h3>
        <p className="mt-1 text-sm text-slate-500">
          Nhớ tốt <b className="text-slate-800">{good}</b>/{total} từ ({pct}%).{' '}
          {unrated.length > 0 ? `${unrated.length} từ lướt qua chưa chấm mức nhớ. ` : ''}
          {graded ? 'Từ chọn “Quên” quay lại vào ngày mai, từ nhớ tốt được hẹn ôn xa dần.' : 'Lượt làm lại chỉ để luyện thêm, không đổi lịch ôn.'}
        </p>
      </div>

      <dl className="grid grid-cols-4 gap-2">
        {(
          [
            ['Quên', stats.again, 'text-rose-600'],
            ['Khó', stats.hard, 'text-amber-600'],
            ['Nhớ', stats.good, 'text-emerald-600'],
            ['Dễ', stats.easy, 'text-indigo-600'],
          ] as const
        ).map(([l, v, c]) => (
          <div key={l} className="rounded-xl bg-slate-500/[0.06] p-2.5">
            <dd className={cn('text-xl font-bold tabular-nums', c)}>{v}</dd>
            <dt className="text-[11px] text-slate-500">{l}</dt>
          </div>
        ))}
      </dl>

      {weak.length > 0 && weak.length < total && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 text-left">
          <p className="text-xs font-semibold text-amber-800">Từ cần ôn thêm ({weak.length})</p>
          <p className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {weak.map((w) => (
              <span key={w.id} className="rounded-md bg-white px-2 py-0.5 text-[13px] font-semibold text-slate-800 ring-1 ring-slate-200" title={w.meaningVi}>
                {w.word}
              </span>
            ))}
          </p>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button size="lg" variant="outline" fullWidth leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => onReplay(replay)}>
          Làm lại{replay.length < total ? ` · ${replay.length} từ chưa nhớ` : ''}
        </Button>
        <Button size="lg" fullWidth rightIcon={<ArrowRight className="h-4 w-4" />} onClick={onContinue}>
          {continueLabel}
        </Button>
      </div>
      {continueHint && <p className="-mt-2 text-xs text-slate-500">{continueHint}</p>}
      {onBack && (
        <button type="button" onClick={onBack} className="text-sm font-semibold text-slate-500 hover:text-slate-900">
          {backLabel ?? 'Về bộ thẻ'}
        </button>
      )}
    </Card>
  );
};
