/**
 * GET /learner/translate?q=… — nghĩa tiếng Việt của từ / cụm từ học viên bôi đen khi xem lại bài (và dịch câu ví dụ ≤ 320 ký tự).
 *   1) Từ điển OrbiLingo (khớp đúng, rồi dạng gốc: elevators → elevator) — có phiên âm, từ loại
 *   2) Từ chức năng (your, the, which…) — bảng có sẵn, không gọi mạng
 *   3) Dịch máy (Google dict-chrome, dự phòng MyMemory) → 4) Gemini theo ngữ cảnh câu (dịch máy hay bị chặn khi gọi từ server); cache trong bộ nhớ
 */
import crypto from 'node:crypto';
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


/** Từ chức năng hay gặp: từ điển học không có, dịch máy từ server Render thường bị chặn */
const FUNC: Record<string, [string, string]> = {
  i: ['pron', 'tôi'], you: ['pron', 'bạn'], he: ['pron', 'anh ấy, ông ấy'], she: ['pron', 'cô ấy, bà ấy'], it: ['pron', 'nó'], we: ['pron', 'chúng tôi, chúng ta'], they: ['pron', 'họ, chúng'],
  me: ['pron', 'tôi (tân ngữ)'], him: ['pron', 'anh ấy (tân ngữ)'], her: ['pron/det', 'cô ấy; của cô ấy'], us: ['pron', 'chúng tôi (tân ngữ)'], them: ['pron', 'họ (tân ngữ)'],
  my: ['det', 'của tôi'], your: ['det', 'của bạn'], his: ['det', 'của anh ấy'], its: ['det', 'của nó'], our: ['det', 'của chúng tôi'], their: ['det', 'của họ'],
  mine: ['pron', 'của tôi'], yours: ['pron', 'của bạn'], ours: ['pron', 'của chúng tôi'], theirs: ['pron', 'của họ'],
  myself: ['pron', 'chính tôi'], yourself: ['pron', 'chính bạn'], himself: ['pron', 'chính anh ấy'], herself: ['pron', 'chính cô ấy'], itself: ['pron', 'chính nó'], ourselves: ['pron', 'chính chúng tôi'], themselves: ['pron', 'chính họ'],
  the: ['det', 'mạo từ xác định (cái/con/người… đã biết)'], a: ['det', 'một (mạo từ không xác định)'], an: ['det', 'một (trước nguyên âm)'],
  this: ['det/pron', 'này, cái này'], that: ['det/pron/conj', 'đó, cái đó; rằng'], these: ['det/pron', 'những… này'], those: ['det/pron', 'những… đó'],
  who: ['pron', 'ai; người mà'], whom: ['pron', 'người mà (tân ngữ)'], whose: ['det', 'của ai; mà… của người đó'], which: ['pron/det', 'cái nào; cái mà'], what: ['pron', 'cái gì'], where: ['adv', 'ở đâu; nơi mà'], when: ['adv/conj', 'khi nào; khi'], why: ['adv', 'tại sao'], how: ['adv', 'như thế nào, bằng cách nào'],
  is: ['v', 'là, thì (to be)'], am: ['v', 'là (to be, với I)'], are: ['v', 'là (to be)'], was: ['v', 'đã là (to be, quá khứ)'], were: ['v', 'đã là (to be, quá khứ)'], be: ['v', 'là, thì, ở'], been: ['v', 'quá khứ phân từ của be'], being: ['v', 'đang là'],
  do: ['v', 'làm; trợ động từ'], does: ['v', 'làm; trợ động từ (ngôi 3 số ít)'], did: ['v', 'đã làm; trợ động từ quá khứ'], have: ['v', 'có; trợ động từ hoàn thành'], has: ['v', 'có; trợ động từ (ngôi 3 số ít)'], had: ['v', 'đã có; trợ động từ quá khứ hoàn thành'],
  will: ['modal', 'sẽ'], would: ['modal', 'sẽ (quá khứ / lịch sự)'], can: ['modal', 'có thể'], could: ['modal', 'có thể (quá khứ / lịch sự)'], may: ['modal', 'có thể, có lẽ'], might: ['modal', 'có lẽ'], must: ['modal', 'phải'], shall: ['modal', 'sẽ'], should: ['modal', 'nên'],
  and: ['conj', 'và'], or: ['conj', 'hoặc'], but: ['conj', 'nhưng'], so: ['conj/adv', 'vì vậy; rất'], because: ['conj', 'bởi vì'], if: ['conj', 'nếu'], although: ['conj', 'mặc dù'], while: ['conj', 'trong khi'], than: ['conj', 'hơn'], unless: ['conj', 'trừ khi'],
  in: ['prep', 'trong, ở'], on: ['prep', 'trên, vào (ngày)'], at: ['prep', 'tại, lúc'], to: ['prep', 'đến, tới; để'], for: ['prep', 'cho, dành cho; trong (khoảng thời gian)'], of: ['prep', 'của'], from: ['prep', 'từ'], with: ['prep', 'với'], by: ['prep', 'bởi; trước (thời hạn)'],
  about: ['prep', 'về; khoảng'], into: ['prep', 'vào trong'], over: ['prep', 'trên; hơn'], under: ['prep', 'dưới'], after: ['prep/conj', 'sau, sau khi'], before: ['prep/conj', 'trước, trước khi'], during: ['prep', 'trong suốt'], until: ['prep/conj', 'cho đến khi'], since: ['prep/conj', 'từ khi; vì'],
  not: ['adv', 'không'], no: ['det', 'không'], yes: ['adv', 'vâng, có'], very: ['adv', 'rất'], too: ['adv', 'quá; cũng'], also: ['adv', 'cũng'], just: ['adv', 'vừa mới; chỉ'], already: ['adv', 'đã… rồi'], yet: ['adv', 'chưa; tuy nhiên'], there: ['adv', 'ở đó; có (there is/are)'], here: ['adv', 'ở đây'],
  some: ['det', 'một vài, một ít'], any: ['det', 'bất kỳ; nào'], all: ['det', 'tất cả'], each: ['det', 'mỗi'], every: ['det', 'mọi'], many: ['det', 'nhiều (đếm được)'], much: ['det', 'nhiều (không đếm được)'], more: ['det/adv', 'nhiều hơn'], most: ['det/adv', 'nhiều nhất; hầu hết'], other: ['det', 'khác'], another: ['det', 'một… khác'],
};

/** Nghĩa theo ngữ cảnh câu bằng Gemini (model nhẹ) — khi từ điển + dịch máy đều không có */
async function aiMeaning(word: string, ctx?: string): Promise<{ meaningVi: string; pos?: string; ipa?: string } | null> {
  if (!geminiEnabled()) return null;
  try {
    const { data } = await geminiJson<{ meaningVi?: string; pos?: string; ipa?: string }>({
      model: 'gemini-3.1-flash-lite',
      system: 'Bạn là từ điển Anh – Việt cho người học TOEIC. Cho nghĩa tiếng Việt ngắn gọn (tối đa 12 từ) của từ/cụm từ, đúng với ngữ cảnh câu nếu có; pos là từ loại viết tắt tiếng Anh (n, v, adj, adv, prep, pron, det, conj, phrase); ipa là phiên âm Anh – Mỹ dạng /…/.',
      prompt: ctx ? `Từ: ${word}
Câu: ${ctx}` : `Từ: ${word}`,
      temperature: 0.1,
      timeoutMs: 8000,
      schema: { type: 'OBJECT', properties: { meaningVi: { type: 'STRING' }, pos: { type: 'STRING' }, ipa: { type: 'STRING' } }, required: ['meaningVi'] },
    });
    return data.meaningVi?.trim() ? { meaningVi: data.meaningVi.trim(), pos: data.pos, ipa: data.ipa } : null;
  } catch {
    return null;
  }
}

type Result = { text: string; word?: string; ipa?: string | null; pos?: string | null; meaningVi: string | null; meaningEn?: string | null; source: 'dictionary' | 'builtin' | 'machine' | 'ai' | 'none' };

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
    const { q, ctx } = parse(z.object({ q: z.string().trim().min(1).max(320), ctx: z.string().trim().max(400).optional() }), req.query);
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
    const fw = FUNC[key];
    if (fw) return remember(key, { text, word: key, pos: fw[0], meaningVi: fw[1], source: 'builtin' });
    const mt = await machine(text);
    if (mt) return remember(key, { text, meaningVi: mt, source: 'machine' });
    // câu dài không dịch bằng AI ở đây (đã có Dịch tiếng Việt / Phân tích câu)
    const ai = key.split(' ').length <= 6 ? await aiMeaning(text, ctx) : null;
    if (ai) return remember(key, { text, word: text, ipa: ai.ipa ?? null, pos: ai.pos ?? null, meaningVi: ai.meaningVi, source: 'ai' });
    return { text, meaningVi: null, source: 'none' } satisfies Result;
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

// ---------------- Dịch theo lô (đoạn đọc / câu hỏi khi xem lại bài) ----------------
const normEn = (s: string) => s.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
const hashEn = (s: string) => crypto.createHash('sha1').update(normEn(s).toLowerCase()).digest('hex');

/** Gemini dịch cả danh sách câu (giữ ngữ cảnh đoạn văn) — trả đúng số phần tử, sai số lượng → null */
async function aiBatch(sentences: string[], title?: string): Promise<string[] | null> {
  if (!geminiEnabled()) return null;
  const ask = (model?: string) =>
    geminiJson<{ translations: string[] }>({
      model,
      system:
        'Bạn là biên dịch viên Anh–Việt cho học viên luyện thi TOEIC/VSTEP. Dịch TỪNG phần tử của mảng JSON sang tiếng Việt tự nhiên, chính xác, giữ ngữ cảnh của cả đoạn. ' +
        'Trả về mảng translations có ĐÚNG số phần tử và đúng thứ tự như đầu vào. Giữ nguyên tên riêng, số, email, giờ, địa chỉ. Chỗ trống "___" giữ nguyên là "___". ' +
        'Dòng tiêu đề kiểu "From:", "To:", "Subject:", "Date:" dịch nhãn (Từ:, Đến:, Tiêu đề:, Ngày:) và giữ nội dung.',
      prompt: `${title ? `Tiêu đề đoạn: ${title}\n` : ''}${JSON.stringify(sentences)}`,
      temperature: 0.1,
      timeoutMs: 40_000,
      schema: { type: 'OBJECT', properties: { translations: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['translations'] },
    });
  try {
    const { data } = await ask('gemini-3.1-flash-lite').catch(() => ask());
    const t = data.translations ?? [];
    return t.length === sentences.length ? t.map((x) => String(x ?? '').trim()) : null;
  } catch {
    return null;
  }
}

/** POST /learner/translate-batch { sentences, title? } → { vi: (string|null)[] } (cùng thứ tự). Cache DB theo câu, không tính hạn mức tra từ. */
translateRouter.post(
  '/translate-batch',
  rateLimit('translate-batch', { max: 30, windowMs: 60_000 }, { key: (req) => me(req).id, message: 'Bạn dịch quá nhanh, thử lại sau ít giây.' }),
  handler(async (req) => {
    const { sentences, title } = parse(z.object({ sentences: z.array(z.string().max(600)).min(1).max(150), title: z.string().max(200).optional() }), req.body);
    const items = sentences.map((s) => ({ en: normEn(s), hash: hashEn(s) }));
    const valid = items.filter((x) => /[a-z]{2}/i.test(x.en));
    const cached = valid.length ? await prisma.sentenceTranslation.findMany({ where: { hash: { in: [...new Set(valid.map((x) => x.hash))] } } }) : [];
    const byHash = new Map(cached.map((c) => [c.hash, c.vi]));
    // câu chưa có bản dịch (bỏ trùng), dịch theo cụm 60 câu để giữ ngữ cảnh
    const missing = [...new Map(valid.filter((x) => !byHash.has(x.hash)).map((x) => [x.hash, x])).values()];
    for (let i = 0; i < missing.length; i += 60) {
      const chunk = missing.slice(i, i + 60);
      let vi = await aiBatch(chunk.map((c) => c.en), title);
      let source = 'ai';
      if (!vi) {
        // AI lỗi / hết lượt → dịch máy từng câu (song song tối đa 6)
        source = 'machine';
        vi = [];
        for (let j = 0; j < chunk.length; j += 6) vi.push(...(await Promise.all(chunk.slice(j, j + 6).map((c) => machine(c.en.slice(0, 500)).then((t) => t ?? '')))));
      }
      const rows = chunk.map((c, k) => ({ hash: c.hash, en: c.en, vi: vi![k] ?? '', source })).filter((r) => r.vi);
      if (rows.length) await prisma.sentenceTranslation.createMany({ data: rows, skipDuplicates: true });
      rows.forEach((r) => byHash.set(r.hash, r.vi));
    }
    return { vi: items.map((x) => byHash.get(x.hash) ?? null) };
  })
);
