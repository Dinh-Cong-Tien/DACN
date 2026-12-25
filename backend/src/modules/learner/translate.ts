/**
 * GET /learner/translate?q=… — nghĩa tiếng Việt của từ / cụm từ học viên bôi đen khi xem lại bài (và dịch câu ví dụ ≤ 320 ký tự).
 *   1) Từ điển OrbiLingo (khớp đúng, rồi dạng gốc: elevators → elevator) — có phiên âm, từ loại
 *   2) Không có trong từ điển → dịch máy (Google dict-chrome, dự phòng MyMemory); cache trong bộ nhớ
 */
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { handler, HttpError, me, parse } from '../../core/http';
import { geminiEnabled, geminiJson, GeminiError } from '../../lib/gemini';
import { limits, rateLimit } from '../../middleware/rate-limit';
import { useDictionary } from '../../core/entitlements';

export const translateRouter = Router();

const IRREG: Record<string, string> = {
  went: 'go', gone: 'go', took: 'take', taken: 'take', made: 'make', bought: 'buy', brought: 'bring', sent: 'send', spent: 'spend', built: 'build', left: 'leave', held: 'hold', kept: 'keep', met: 'meet', paid: 'pay', sold: 'sell', told: 'tell', thought: 'think', caught: 'catch', taught: 'teach', found: 'find', given: 'give', gave: 'give', written: 'write', wrote: 'write', chosen: 'choose', chose: 'choose', drove: 'drive', driven: 'drive', ran: 'run', began: 'begin', begun: 'begin', shown: 'show', grew: 'grow', grown: 'grow', knew: 'know', known: 'know', fell: 'fall', fallen: 'fall', led: 'lead', lent: 'lend', lost: 'lose', rose: 'rise', risen: 'rise', saw: 'see', seen: 'see', spoke: 'speak', spoken: 'speak', stood: 'stand', understood: 'understand', won: 'win', wore: 'wear', worn: 'wear', children: 'child', fees: 'fee', supplies: 'supply',
};

/** Các dạng gốc có thể của một từ: elevators → elevator, scheduled → schedule, went → go */
export function lemmas(w: string): string[] {
  const out = [w];
  const add = (x: string) => x.length > 2 && !out.includes(x) && out.push(x);
  if (IRREG[w]) add(IRREG[w]);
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
  return out;
}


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
  rateLimit('translate', limits.translate, { key: (req) => me(req).id, message: 'Bạn tra nghĩa quá nhanh, thử lại sau ít giây.' }),
  handler(async (req) => {
    const { q } = parse(z.object({ q: z.string().trim().min(1).max(320) }), req.query);
    const text = q.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
    const key = text.toLowerCase();
    // giới hạn tra từ theo gói (Miễn phí: 50 từ / ngày) — tính trước cả khi có sẵn trong cache
    await useDictionary(me(req).id, key);
    const hit = cache.get(key);
    if (hit) return hit;
    // câu dài (dịch câu ví dụ trong đề) → dịch máy luôn
    const tries = key.split(' ').length > 6 ? [] : key.includes(' ') ? [key] : lemmas(key.replace(/[^a-z'-]/g, ''));
    for (const w of tries) {
      if (!w) continue;
      const rows = await prisma.word.findMany({ where: { headword: { equals: w, mode: 'insensitive' }, createdById: null }, select: { headword: true, pos: true, ipaUs: true, ipaUk: true, meaningVi: true, meaningEn: true }, orderBy: { topicId: 'asc' }, take: 4 });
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

// ---------------- Phân tích câu (script nghe / đoạn đọc khi xem lại bài) ----------------
export interface SentenceAnalysis {
  text: string;
  translation: string;
  tense: string;
  chunks: { text: string; role: string }[];
  notes: string[];
}
const analysisCache = new Map<string, SentenceAnalysis>();

/** POST /learner/analyze-sentence { text } — cấu trúc câu (chủ ngữ / động từ / tân ngữ / mệnh đề…), thì, điểm ngữ pháp, bản dịch. Cache theo câu. */
translateRouter.post(
  '/analyze-sentence',
  rateLimit('analyze', limits.translate, { key: (req) => me(req).id, message: 'Bạn phân tích câu quá nhanh, thử lại sau ít giây.' }),
  handler(async (req) => {
    const { text: raw } = parse(z.object({ text: z.string().trim().min(3).max(400) }), req.body);
    const text = raw.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
    const key = text.toLowerCase();
    const hit = analysisCache.get(key);
    if (hit) return hit;
    if (!geminiEnabled()) throw new HttpError(503, 'AI_DISABLED', 'Chức năng phân tích câu chưa được bật trên máy chủ');
    try {
      const ask = (model?: string) => geminiJson<Omit<SentenceAnalysis, 'text'>>({
        model,
        system:
          'Bạn là giáo viên tiếng Anh luyện thi TOEIC cho người Việt. Phân tích ngữ pháp MỘT câu tiếng Anh thật chính xác, ngắn gọn, viết tiếng Việt. ' +
          'chunks: chia câu thành các cụm liên tiếp theo đúng thứ tự trong câu, ghép lại phải ra đúng câu gốc; role là vai trò ngữ pháp bằng tiếng Việt ' +
          '(vd: Chủ ngữ, Động từ chính, Trợ động từ, Tân ngữ, Bổ ngữ, Trạng ngữ thời gian, Trạng ngữ nơi chốn, Mệnh đề quan hệ, Mệnh đề trạng ngữ, Liên từ, Cụm giới từ, Lời chào/Thán từ). ' +
          'tense: thì của động từ chính (vd "Hiện tại hoàn thành"). notes: tối đa 3 điểm ngữ pháp / cụm từ đáng nhớ trong câu, mỗi ý 1 câu. translation: bản dịch tự nhiên.',
        prompt: text,
        temperature: 0.1,
        timeoutMs: 25_000,
        schema: {
          type: 'OBJECT',
          properties: {
            translation: { type: 'STRING' },
            tense: { type: 'STRING' },
            chunks: { type: 'ARRAY', items: { type: 'OBJECT', properties: { text: { type: 'STRING' }, role: { type: 'STRING' } }, required: ['text', 'role'] } },
            notes: { type: 'ARRAY', items: { type: 'STRING' } },
          },
          required: ['translation', 'tense', 'chunks', 'notes'],
        },
      });
      // model nhẹ (nhanh, hạn mức lớn) trước; lỗi thì dùng model mặc định
      const { data } = await ask('gemini-3.1-flash-lite').catch(() => ask());
      const r: SentenceAnalysis = { text, translation: data.translation ?? '', tense: data.tense ?? '', chunks: (data.chunks ?? []).slice(0, 20), notes: (data.notes ?? []).slice(0, 3) };
      if (analysisCache.size > 3000) analysisCache.delete(analysisCache.keys().next().value as string);
      analysisCache.set(key, r);
      return r;
    } catch (e) {
      if (e instanceof GeminiError) throw new HttpError(e.code === 'QUOTA' ? 429 : 502, `AI_${e.code}`, e.code === 'QUOTA' ? 'AI đang hết lượt phân tích, thử lại sau' : 'Chưa phân tích được câu này, thử lại sau');
      throw e;
    }
  })
);
