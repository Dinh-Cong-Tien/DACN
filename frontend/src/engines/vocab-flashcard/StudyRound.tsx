/**
 * Một lượt luyện từ vựng theo 4 kiểu: Lật thẻ · Trắc nghiệm · Gõ từ · Nghe – viết.
 * Dùng chung cho flashcard theo bài / theo buổi: trang chỉ đưa danh sách từ + hàm chấm, nhận lại kết quả (stats + mức chấm từng từ)
 * để hiện FlashcardFinish. Trắc nghiệm / gõ từ chấm SM-2 ở lần trả lời đầu: đúng ngay = 4 (Nhớ), đúng nhờ gợi ý = 3 (Khó), sai = 1 (Quên).
 */
import React, { useRef } from 'react';
import { Headphones, Keyboard, Layers, ListChecks } from 'lucide-react';
import { VocabFlashcardEngine } from './VocabFlashcardEngine';
import { VocabQuizEngine } from '@/engines/vocab-quiz/VocabQuizEngine';
import type { VocabWord } from '@/shared/types';
import { cn } from '@/shared/utils';
import type { FlashcardStats } from './FlashcardFinish';

export type StudyStyle = 'flashcard' | 'quiz' | 'typing' | 'listen';
export const STUDY_STYLES: { v: StudyStyle; label: string; desc: string; icon: React.ElementType }[] = [
  { v: 'flashcard', label: 'Lật thẻ', desc: 'Tự nhớ nghĩa rồi chấm mức nhớ', icon: Layers },
  { v: 'quiz', label: 'Trắc nghiệm', desc: 'Chọn nghĩa / chọn từ, 4 đáp án', icon: ListChecks },
  { v: 'typing', label: 'Gõ từ', desc: 'Nhìn nghĩa + ví dụ, gõ lại từ', icon: Keyboard },
  { v: 'listen', label: 'Nghe – viết', desc: 'Nghe phát âm, gõ lại từ', icon: Headphones },
];
/** Trắc nghiệm cần đủ 4 từ để có 3 đáp án nhiễu */
export const styleAvailable = (s: StudyStyle, poolSize: number) => s !== 'quiz' || poolSize >= 4;

export const StudyStylePicker: React.FC<{ value: StudyStyle; onChange: (s: StudyStyle) => void; poolSize: number }> = ({ value, onChange, poolSize }) => (
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Kiểu luyện">
    {STUDY_STYLES.map((m) => {
      const ok = styleAvailable(m.v, poolSize);
      return (
        <button
          key={m.v}
          type="button"
          role="radio"
          aria-checked={value === m.v}
          disabled={!ok}
          title={ok ? m.desc : 'Cần ít nhất 4 từ để làm trắc nghiệm'}
          onClick={() => onChange(m.v)}
          className={cn(
            'flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40',
            value === m.v ? 'border-indigo-500/60 bg-indigo-500/[0.08]' : 'border-slate-200 bg-white hover:bg-slate-500/[0.05]'
          )}
        >
          <m.icon className={cn('mt-0.5 h-4 w-4 shrink-0', value === m.v ? 'text-indigo-600' : 'text-slate-500')} />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-900">{m.label}</span>
            <span className="block text-[11px] leading-tight text-slate-500">{m.desc}</span>
          </span>
        </button>
      );
    })}
  </div>
);

export const StudyRound: React.FC<{
  style: StudyStyle;
  words: VocabWord[];
  /** cả bộ từ (đáp án nhiễu cho trắc nghiệm) */
  pool: VocabWord[];
  /** chấm một từ (đã lọc lượt làm lại ở trang) */
  onReview: (key: string, quality: number) => void;
  onDone: (stats: FlashcardStats, rated: Map<string, number>) => void;
  onExit: () => void;
  isSaved?: (w: VocabWord) => boolean;
  onToggleSave?: (w: VocabWord) => void;
  canSave?: (w: VocabWord) => boolean;
}> = ({ style, words, pool, onReview, onDone, onExit, isSaved, onToggleSave, canSave }) => {
  const rated = useRef(new Map<string, number>());
  const rate = (key: string, q: number) => {
    rated.current.set(key, q);
    onReview(key, q);
  };

  if (style === 'flashcard' || !styleAvailable(style, pool.length))
    return <VocabFlashcardEngine cards={words} onExit={onExit} isSaved={isSaved} onToggleSave={onToggleSave} canSave={canSave ?? (() => false)} onSubmitReview={rate} onCompleteSession={(s) => onDone(s, rated.current)} />;

  return (
    <VocabQuizEngine
      mode={style}
      cards={words}
      pool={pool}
      onAnswer={(c, q) => rate(c.id, q)}
      onComplete={() => {
        const v = [...rated.current.values()];
        onDone({ again: v.filter((q) => q < 3).length, hard: v.filter((q) => q === 3).length, good: v.filter((q) => q >= 4).length, easy: 0 }, rated.current);
      }}
    />
  );
};
