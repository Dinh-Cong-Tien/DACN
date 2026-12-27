/**
 * Từ điển đầy đủ (trang /dictionary):
 *   GET /catalog/dictionary/search?q=  → DictSearchResult (chịu lỗi gõ: "Có phải bạn muốn tìm")
 *   GET /catalog/dictionary/entry/:w   → DictDetail (enriching = đang soạn thêm → tự gọi lại sau vài giây)
 *   GET /catalog/dictionary?q=&limit=  → gợi ý khi đang gõ (đầu từ + gần đúng)
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { DictDetail, DictSearchResult } from '@toeic-vstep/shared';
import type { DictionaryEntry } from '@/shared/types';
import { api } from './client';

export const dictionaryApi = {
  search: (q: string) => api.get<DictSearchResult>('/catalog/dictionary/search', { q }),
  entry: (word: string) => api.get<DictDetail>(`/catalog/dictionary/entry/${encodeURIComponent(word)}`),
  suggest: (q: string) => api.get<DictionaryEntry[]>('/catalog/dictionary', { q, limit: 8 }),
};

export const useDictSearch = (q: string) => useQuery({ queryKey: ['dictionary', 'search', q.toLowerCase()], queryFn: () => dictionaryApi.search(q), enabled: !!q.trim(), staleTime: 10 * 60_000, retry: false });

/** Mục từ: đang soạn nội dung đầy đủ thì hỏi lại mỗi 2,5 giây (tối đa ~1 phút) */
export const useDictEntry = (word?: string) =>
  useQuery({
    queryKey: ['dictionary', 'entry', (word ?? '').toLowerCase()],
    queryFn: () => dictionaryApi.entry(word!),
    enabled: !!word,
    staleTime: 10 * 60_000,
    retry: false,
    refetchInterval: (q) => (q.state.data?.enriching && q.state.dataUpdateCount < 25 ? 2500 : false),
  });

export const useDictSuggest = (q: string) =>
  useQuery({ queryKey: ['dictionary', 'suggest', q.toLowerCase()], queryFn: () => dictionaryApi.suggest(q), enabled: q.trim().length >= 1, staleTime: 10 * 60_000, placeholderData: keepPreviousData, retry: false });

/** Từ đã tra gần đây (trên máy) */
const RECENT_KEY = 'orbi.dict.recent';
export const recentLookups = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};
export const pushRecentLookup = (w: string) => {
  const list = [w, ...recentLookups().filter((x) => x.toLowerCase() !== w.toLowerCase())].slice(0, 12);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* bộ nhớ đầy / chế độ riêng tư */
  }
};
