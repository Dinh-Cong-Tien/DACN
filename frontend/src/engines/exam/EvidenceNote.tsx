import React from 'react';
import type { IQuestion } from '@toeic-vstep/shared';

/** Tô đậm từ khoá khớp với đáp án đúng / câu hỏi trong câu bằng chứng */
function mark(sentence: string, keywords: string[]): React.ReactNode[] {
  if (!keywords.length) return [sentence];
  const esc = keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length);
  const re = new RegExp(`\\b(${esc.join('|')})\\b`, 'gi');
  return sentence.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-amber-200/70 px-0.5 font-semibold text-inherit dark:bg-amber-400/25">{part}</mark> : part));
}

/**
 * Câu chưa có lời giải: hiện câu then chốt trong bài đọc / lời thoại (backend catalog/evidence.ts).
 * Độ chắc thấp → ghi rõ là gợi ý tự động để học viên tự đối chiếu.
 */
export const EvidenceNote: React.FC<{ evidence: NonNullable<IQuestion['evidence']>; correctKey?: string }> = ({ evidence, correctKey }) => {
  const sure = evidence.kind === 'CONTEXT' || evidence.confidence >= 0.45;
  const title =
    evidence.kind === 'CONTEXT' ? 'Ngữ cảnh của từ trong bài' : sure ? `Căn cứ trong bài${correctKey ? ` cho đáp án ${correctKey}` : ''}` : 'Đoạn liên quan nhất trong bài';
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{title}</p>
      {evidence.sentences.map((s, i) => (
        <blockquote key={i} className="border-l-2 border-amber-400 pl-3 italic leading-relaxed text-slate-800">
          {mark(s, evidence.keywords)}
        </blockquote>
      ))}
      <p className="text-[11px] text-slate-400">
        {evidence.kind === 'CONTEXT'
          ? 'Đọc cả câu để suy ra nghĩa của từ, rồi so với các phương án.'
          : sure
            ? 'Câu này chưa có lời giải chi tiết — đây là câu trong bài chứa ý của đáp án đúng (tự động tìm).'
            : 'Câu này chưa có lời giải chi tiết — gợi ý tự động, hãy đọc kỹ đoạn quanh câu này để đối chiếu.'}
      </p>
    </div>
  );
};
