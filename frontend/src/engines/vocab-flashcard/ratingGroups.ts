import type { VocabWord } from '@/shared/types';

/** Nhóm sổ từ theo mức chấm gần nhất ở flashcard (4 nút Quên / Khó / Nhớ / Dễ) — slug dùng trên URL ?muc= */
export const RATING_GROUPS = [
  { slug: 'quen', label: 'Quên', tone: 'rose', match: (q: number) => q < 3 },
  { slug: 'kho', label: 'Khó', tone: 'amber', match: (q: number) => q === 3 },
  { slug: 'nho', label: 'Nhớ', tone: 'emerald', match: (q: number) => q === 4 },
  { slug: 'de', label: 'Dễ', tone: 'sky', match: (q: number) => q >= 5 },
] as const;

export type RatingSlug = (typeof RATING_GROUPS)[number]['slug'];

export const ratingGroupOf = (slug: string | null | undefined) => RATING_GROUPS.find((g) => g.slug === slug);

export const inRatingGroup = (w: VocabWord, slug: RatingSlug) => w.lastQuality !== undefined && w.lastQuality !== null && !!ratingGroupOf(slug)?.match(w.lastQuality);
