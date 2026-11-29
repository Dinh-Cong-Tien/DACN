/** Thẻ khoá học (từ vựng, mẫu câu, ngữ pháp, phát âm của bài) → dữ liệu VocabFlashcardEngine. Dùng chung cho flashcard theo buổi và theo bài. */
import type { CourseCard, CourseCardKind, CourseCardStatus } from '@/shared/api/learner';
import type { VocabWord } from '@/shared/types';

export const CARD_KIND: Record<CourseCardKind, { label: string; short: string; hint?: string }> = {
  WORD: { label: 'Từ vựng', short: 'Từ' },
  PHRASE: { label: 'Mẫu câu', short: 'Mẫu câu', hint: 'Tự nói câu tiếng Anh cho tình huống này rồi lật thẻ để kiểm tra' },
  GRAMMAR: { label: 'Ngữ pháp', short: 'Ngữ pháp', hint: 'Nhớ lại công thức và cách dùng rồi lật thẻ để kiểm tra' },
  SOUND: { label: 'Phát âm', short: 'Phát âm', hint: 'Nhớ lại cách đọc và ví dụ rồi lật thẻ để kiểm tra' },
};
export const CARD_STATUS: Record<CourseCardStatus, { label: string; cls: string }> = {
  NEW: { label: 'Chưa học', cls: 'bg-slate-500/10 text-slate-600' },
  LEARNING: { label: 'Đang học', cls: 'bg-amber-500/15 text-amber-700' },
  REVIEWING: { label: 'Đã nhớ', cls: 'bg-sky-500/15 text-sky-700' },
  MASTERED: { label: 'Đã thuộc', cls: 'bg-emerald-500/15 text-emerald-700' },
};

export const isCardDue = (c: CourseCard, now: number) => c.status !== 'NEW' && !!c.dueAt && Date.parse(c.dueAt) <= now;

export const courseCardToVocab = (c: CourseCard): VocabWord => ({
  id: c.key,
  word: c.front,
  ipa: c.ipa ?? '',
  pos: c.kind === 'WORD' ? (c.pos ?? '') : '',
  meaningVi: c.back,
  meaningEn: c.note,
  example: c.example ?? '',
  topic: c.lessonTitle,
  status: c.status === 'NEW' ? 'LEARNING' : c.status,
  nextReviewAt: c.dueAt ?? new Date().toISOString(),
  easeFactor: c.easeFactor,
  intervalDays: c.intervalDays,
  repetitions: c.repetitions,
  stability: c.stability || undefined,
  difficulty: c.difficulty || undefined,
  fsrsState: c.fsrsState,
  lastReviewAt: c.lastReviewAt,
  lapses: c.lapses,
  // thẻ không phải từ vựng: mặt trước tiếng Việt (nhớ chủ động), mặt sau đọc câu ví dụ
  kindLabel: c.kind === 'WORD' ? undefined : CARD_KIND[c.kind].label,
  speakText: c.kind === 'WORD' ? undefined : c.speak,
  frontSpeak: c.kind === 'WORD',
  frontHint: CARD_KIND[c.kind].hint,
});
