/**
 * GET /learner/translate?q=… — nghĩa tiếng Việt của từ / cụm từ học viên bôi đen khi xem lại bài (và dịch câu ví dụ ≤ 320 ký tự).
 *   1) Từ điển OrbiLingo (khớp đúng, rồi dạng gốc: elevators → elevator) — có phiên âm, từ loại
 *   2) Không có trong từ điển → dịch máy (Google dict-chrome, dự phòng MyMemory); cache trong bộ nhớ
 */
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { handler, parse } from '../../core/http';
import { lemmas } from './exam-study';

export const translateRouter = Router();

type Result = { text: string; word?: string; ipa?: string | null; pos?: string | null; meaningVi: string | null; meaningEn?: string | null; source: 'dictionary' | 'machine' | 'none' };

const cache = new Map<string, Result>();
const remember = (k: string, r: Result) => {
  if (cache.size > 5000) cache.delete(cache.keys().next().value as string);
  cache.set(k, r);
  return r;
};

async function machine(q: string): Promise<string | null> {
  const tryFetch = async (url: string, pick: (j: unknown) => string | null) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!r.ok) return null;
      return pick(await r.json());
    } catch {
      return null;
    } finally {
      clearTimeout(t);
    }
  };
  const g = await tryFetch(`https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=vi&q=${encodeURIComponent(q)}`, (j) => {
    const v = Array.isArray(j) ? j[0] : null;
    return typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : null;
  });
  if (g && g.toLowerCase() !== q.toLowerCase()) return g;
  return tryFetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=en|vi`, (j) => {
    const t = (j as { responseData?: { translatedText?: string } })?.responseData?.translatedText;
    return t && t.toLowerCase() !== q.toLowerCase() && !/MYMEMORY WARNING/i.test(t) ? t : null;
  });
}

translateRouter.get(
  '/translate',
  handler(async (req) => {
    const { q } = parse(z.object({ q: z.string().trim().min(1).max(320) }), req.query);
    const text = q.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
    const key = text.toLowerCase();
    const hit = cache.get(key);
    if (hit) return hit;
    // câu dài (dịch câu ví dụ trong đề) → dịch máy luôn
    const tries = key.split(' ').length > 6 ? [] : key.includes(' ') ? [key] : lemmas(key.replace(/[^a-z'-]/g, ''));
    for (const w of tries) {
      if (!w) continue;
      const rows = await prisma.word.findMany({ where: { headword: { equals: w, mode: 'insensitive' } }, select: { headword: true, pos: true, ipaUs: true, ipaUk: true, meaningVi: true, meaningEn: true }, orderBy: { topicId: 'asc' }, take: 4 });
      if (rows.length) {
        const meaning = [...new Set(rows.map((r) => r.meaningVi))].join('; ');
        return remember(key, { text, word: rows[0].headword, ipa: rows[0].ipaUs ?? rows[0].ipaUk, pos: [...new Set(rows.map((r) => r.pos))].join('/'), meaningVi: meaning, meaningEn: rows[0].meaningEn, source: 'dictionary' });
      }
    }
    const mt = await machine(text);
    const r: Result = { text, meaningVi: mt, source: mt ? 'machine' : 'none' };
    return mt ? remember(key, r) : r;
  })
);
