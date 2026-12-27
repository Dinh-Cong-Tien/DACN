/**
 * Ghi chú từ vựng khi xem lại bài (bôi đen → nghĩa → lưu sổ từ, tô sáng từ đã lưu).
 *   GET/POST/DELETE /learner/reading/words  — sổ từ (kèm câu chứa từ), dùng để tô sáng
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { lemmasOf } from '@toeic-vstep/shared';
import { useAuthStore } from '@/shared/stores/authStore';
import { api } from './client';

export interface SavedWord {
  wordId: string;
  word: string;
  meaning: string;
  sentence: string;
  savedAt: string;
}
export interface DictEntry {
  word: string;
  ipa?: string;
  pos?: string;
  meaningVi?: string;
  meaningEn?: string;
}

const WORDS_KEY = ['learner', 'reading', 'words'] as const;

export const useSavedWords = () => {
  const authed = !!useAuthStore((s) => s.user && s.token);
  return useQuery({ queryKey: WORDS_KEY, queryFn: () => api.get<SavedWord[]>('/learner/reading/words'), enabled: authed, staleTime: 60_000 });
};
export const useInvalidateSavedWords = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['learner', 'reading'] });
};
export const saveWord = (body: { word: string; sentence?: string; meaning?: string }) => api.post<SavedWord>('/learner/reading/words', body);
export const removeWord = (wordId: string) => api.delete<{ ok: true }>(`/learner/reading/words/${wordId}`);

/** Dạng gốc của từ (dùng chung FE/BE, có động từ bất quy tắc) */
export { lemmasOf } from '@toeic-vstep/shared';

/** Tra từ / cụm từ trong từ điển OrbiLingo (thử dạng gốc với từ đơn); null = chưa có */
export async function lookupWord(text: string): Promise<DictEntry | null> {
  const t = text.toLowerCase().trim();
  const tries = t.includes(' ') ? [t] : lemmasOf(t);
  for (const w of tries) {
    const hits = await api.get<DictEntry[]>('/catalog/dictionary', { q: w, limit: 5 }).catch(() => [] as DictEntry[]);
    const hit = hits.find((h) => h.word.toLowerCase() === w);
    if (hit) return hit;
  }
  return null;
}

/** Nghĩa của từ / cụm từ bôi đen: từ điển OrbiLingo trước, không có thì dịch máy (GET /learner/translate) */
export interface Translation {
  text: string;
  word?: string;
  ipa?: string | null;
  pos?: string | null;
  meaningVi: string | null;
  meaningEn?: string | null;
  source: 'dictionary' | 'builtin' | 'machine' | 'ai' | 'none';
}
const trCache = new Map<string, Translation>();
/** ctx: câu chứa từ — máy chủ dùng để chọn nghĩa đúng ngữ cảnh khi phải nhờ AI */
export async function translateText(text: string, ctx?: string): Promise<Translation | null> {
  const k = text.toLowerCase();
  const hit = trCache.get(k);
  if (hit) return hit;
  const r = await api.get<Translation>('/learner/translate', { q: text, ...(ctx && ctx !== text ? { ctx: ctx.slice(0, 400) } : {}) }).catch(() => null);
  if (r?.meaningVi) trCache.set(k, r);
  return r;
}

