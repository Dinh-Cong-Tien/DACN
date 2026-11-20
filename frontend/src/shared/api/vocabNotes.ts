/**
 * Ghi chú từ vựng khi xem lại bài + Từ vựng & ngữ pháp theo Part của đề đã làm.
 *   GET/POST/DELETE /learner/reading/words  — sổ từ (kèm câu chứa từ), dùng để tô sáng
 *   GET /learner/attempts/:id/study        — từ vựng + ngữ pháp lấy từ nội dung đề, theo từng Part
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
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

/** Dạng gốc có thể của một từ để tra từ điển: elevators → elevator, scheduled → schedule */
export const lemmasOf = (w: string) => {
  const out = [w];
  const add = (x: string) => x.length > 1 && !out.includes(x) && out.push(x);
  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ed')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    if (/(.)\1ed$/.test(w)) add(w.slice(0, -3));
  }
  if (w.endsWith('ing')) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + 'e');
    if (/(.)\1ing$/.test(w)) add(w.slice(0, -4));
  }
  if (w.endsWith('er')) add(w.slice(0, -2));
  if (w.endsWith('est')) add(w.slice(0, -3));
  if (w.endsWith('ly')) add(w.slice(0, -2));
  return out;
};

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

export interface StudyWord {
  wordId: string;
  word: string;
  pos: string;
  ipa: string | null;
  meaningVi: string;
  count: number;
  example: string;
}
export interface StudyGrammar {
  key: string;
  name: string;
  slug: string | null;
  count: number;
  /** question = chủ điểm câu hỏi Part 5 · text = cấu trúc xuất hiện trong văn bản đề */
  source: 'question' | 'text';
  examples: { text: string; match?: string }[];
}
export interface ExamStudyPart {
  part: string;
  name: string;
  sentences: number;
  totalWords: number;
  words: StudyWord[];
  grammar: StudyGrammar[];
}

export const useExamStudy = (attemptId?: string, enabled = true) =>
  useQuery({
    queryKey: ['learner', 'attempt-study', attemptId],
    queryFn: () => api.get<{ parts: ExamStudyPart[] }>(`/learner/attempts/${attemptId}/study`),
    enabled: !!attemptId && enabled,
    staleTime: 5 * 60_000,
  });

/** Nghĩa của từ / cụm từ bôi đen: từ điển OrbiLingo trước, không có thì dịch máy (GET /learner/translate) */
export interface Translation {
  text: string;
  word?: string;
  ipa?: string | null;
  pos?: string | null;
  meaningVi: string | null;
  meaningEn?: string | null;
  source: 'dictionary' | 'machine' | 'none';
}
const trCache = new Map<string, Translation>();
export async function translateText(text: string): Promise<Translation | null> {
  const k = text.toLowerCase();
  const hit = trCache.get(k);
  if (hit) return hit;
  const r = await api.get<Translation>('/learner/translate', { q: text }).catch(() => null);
  if (r?.meaningVi) trCache.set(k, r);
  return r;
}
