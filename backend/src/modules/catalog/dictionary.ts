/**
 * Từ điển đầy đủ (kiểu Cambridge + Study4) + tra chịu lỗi gõ (kiểu "Có phải bạn muốn tìm" của Google).
 *
 *   GET /catalog/dictionary/search?q=acomodate → DictSearchResult (exact → dạng gốc → đầu từ → sửa lỗi gõ → nghĩa tiếng Việt)
 *   GET /catalog/dictionary/entry/:word         → DictDetail (dữ liệu gốc ngay; chưa có nội dung đầy đủ thì soạn nền, enriching=true)
 *
 * Nội dung đầy đủ được soạn 1 lần / từ rồi lưu ở dict_entries (xem enrichWord):
 *   nghĩa gốc trong kho words (nghĩa VI, ví dụ) + Free Dictionary API (định nghĩa EN, phiên âm/phát âm UK-US, Wiktionary CC BY-SA)
 *   → Gemini viết cách dùng, cụm từ, họ từ, lỗi hay gặp, ví dụ song ngữ
 *   → ảnh: ảnh sẵn có trong kho; không có thì tìm Pexels (nếu có PEXELS_API_KEY) / Openverse (ảnh CC) và để Gemini XEM ẢNH chọn tấm đúng nghĩa
 *     (loại ảnh có chữ/logo, người nổi tiếng, không liên quan) — không có tấm nào đạt thì để trống, không gắn ảnh sai.
 */
import { Router } from 'express';
import { z } from 'zod';
import type { Word } from '@prisma/client';
import { editDistance, irregularRoot, isVietnameseQuery, lemmasOf, normalizeLookup, phoneticKey, rankCorrections, type DictDetail, type DictHit, type DictImage, type DictSearchResult, type DictSense } from '@toeic-vstep/shared';
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { geminiEnabled, geminiJson } from '../../lib/gemini';
import { optionalAuth } from '../../core/auth';
import { limits, rateLimit } from '../../middleware/rate-limit';
import { handler, notFound, parse } from '../../core/http';
import { useDictionary } from '../../core/entitlements';

export const dictionaryRouter = Router();

const UA = 'OrbiLingo-Dictionary/1.0';
const POS_LABEL: Record<string, string> = { noun: 'n', verb: 'v', adjective: 'adj', adverb: 'adv', preposition: 'prep', conjunction: 'conj', pronoun: 'pron', interjection: 'interj' };

// ---------------------------------------------------------------- Tìm kiếm

/** Kho có từ viết hoa chữ đầu ("Accomplish", "Business") → hiện chữ thường; giữ nguyên từ viết tắt / tên riêng nhiều chữ hoa (TOEIC, iPhone) */
const displayWord = (h: string) => (/^[A-Z][a-z' -]*$/.test(h) ? h.toLowerCase() : h);

type HitRow = { headword: string; pos: string; ipa: string | null; meaning_vi: string; image_url: string | null };
const toHits = (rows: HitRow[]): DictHit[] => {
  const seen = new Set<string>();
  return rows
    .filter((r) => {
      const k = `${r.headword.toLowerCase()}|${r.pos}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((r) => ({ word: displayWord(r.headword), pos: r.pos, ipa: r.ipa ?? '', meaningVi: r.meaning_vi, imageUrl: r.image_url ?? undefined }));
};

const exactRows = (terms: string[]) =>
  prisma.$queryRaw<HitRow[]>`
    SELECT headword, pos, coalesce(ipa_us, ipa_uk) AS ipa, meaning_vi, image_url FROM words
    WHERE created_by_id IS NULL AND lower(headword) = ANY(${terms}::text[])
    ORDER BY array_position(${terms}::text[], lower(headword)), (image_url IS NULL), length(meaning_vi)`;

/** Ứng viên sửa lỗi gõ: giống chuỗi (pg_trgm) + đọc giống (double metaphone) + cách ≤ 2 ký tự (levenshtein). Thiếu fuzzystrmatch thì chỉ dùng pg_trgm. */
async function correctionCandidates(term: string) {
  try {
    return await prisma.$queryRaw<{ w: string; sim: number; sounds: boolean; freq: number }[]>`
      SELECT lower(headword) AS w, max(similarity(lower(headword), ${term}))::float AS sim,
             bool_or(dmetaphone(lower(headword)) = dmetaphone(${term})) AS sounds, count(*)::int AS freq
      FROM words
      WHERE created_by_id IS NULL AND (
        lower(headword) % ${term}
        OR dmetaphone(lower(headword)) = dmetaphone(${term})
        OR (abs(length(headword) - ${term.length}) <= 2 AND levenshtein_less_equal(lower(headword), ${term}, 2) <= 2)
      )
      GROUP BY 1 LIMIT 300`;
  } catch {
    return prisma.$queryRaw<{ w: string; sim: number; sounds: boolean; freq: number }[]>`
      SELECT lower(headword) AS w, max(similarity(lower(headword), ${term}))::float AS sim, false AS sounds, count(*)::int AS freq
      FROM words WHERE created_by_id IS NULL AND lower(headword) % ${term} GROUP BY 1 LIMIT 300`;
  }
}

/** Tra ngược theo nghĩa tiếng Việt (bỏ dấu): "thanh tuu" / "thành tựu" → achievement, accomplishment… */
const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const viRows = (term: string) =>
  prisma.$queryRaw<HitRow[]>`
    SELECT headword, pos, coalesce(ipa_us, ipa_uk) AS ipa, meaning_vi, image_url FROM words
    WHERE created_by_id IS NULL AND unaccent(lower(meaning_vi)) ~ ('(^|[^[:alnum:]])' || unaccent(${reEscape(term)}) || '($|[^[:alnum:]])')
    ORDER BY (unaccent(lower(meaning_vi)) = unaccent(${term})) DESC, (unaccent(lower(meaning_vi)) LIKE unaccent(${term}) || '%') DESC, length(meaning_vi), length(headword)
    LIMIT 40`;

/** Từ ngoài kho words: đã có mục soạn sẵn (dict_entries) hoặc Free Dictionary có → 1 kết quả tra */
async function externalHit(w: string): Promise<DictHit | null> {
  return (await externalLookup(w))?.hit ?? null;
}
/** common = từ thông dụng: đã soạn sẵn, hoặc Free Dictionary có file phát âm (từ cổ / hiếm như "fone" thường không có) */
async function externalLookup(w: string): Promise<{ hit: DictHit; common: boolean } | null> {
  const cached = await prisma.dictEntry.findUnique({ where: { headword: w } }).catch(() => null);
  if (cached?.status === 'READY') {
    const d = cached.data as unknown as DictDetail;
    return { common: true, hit: { word: d.word, pos: d.senses[0]?.pos ?? '', ipa: d.ipaUs ?? d.ipaUk ?? '', meaningVi: d.senses.map((x) => x.defVi).filter(Boolean).slice(0, 2).join('; '), imageUrl: cached.imageUrl ?? undefined } };
  }
  const fd = await freeDictionary(w);
  if (!fd?.meanings.length) return null;
  return { common: !!(fd.audioUs || fd.audioUk), hit: { word: w, pos: fd.meanings[0].pos, ipa: fd.ipaUs ?? fd.ipaUk ?? '', meaningVi: '' } };
}

/** Gemini đoán từ định gõ khi ứng viên trong kho đều quá xa ("hapiness" → happiness). Cache trong bộ nhớ. */
const spellCache = new Map<string, string | null>();
async function aiSpell(term: string): Promise<string | null> {
  if (spellCache.has(term)) return spellCache.get(term)!;
  let out: string | null = null;
  if (geminiEnabled()) {
    try {
      const { data } = await geminiJson<{ word: string }>({
        system: 'You are an English spell checker for a learners dictionary.',
        prompt: `A learner typed "${term}" into an English dictionary. Return the single most likely intended English dictionary word or phrase (lowercase, base spelling). If it is already a correct common word, return it unchanged.`,
        schema: { type: 'OBJECT', properties: { word: { type: 'STRING' } }, required: ['word'] },
        model: process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite',
        temperature: 0,
        timeoutMs: 8000,
      });
      out = normalizeLookup(data.word) || null;
    } catch {
      out = null;
    }
  }
  spellCache.set(term, out);
  if (spellCache.size > 5000) spellCache.delete(spellCache.keys().next().value as string);
  return out;
}

/**
 * Thứ tự (giống Google): khớp đúng trong kho → dạng gốc (cả bất quy tắc) → từ có thật ngoài kho (Free Dictionary)
 * → gõ theo âm khớp hẳn từ trong kho (fone → phone) → đang gõ dở → lỗi gõ gần (≤ 1 lỗi / đọc giống) → AI đoán (kiểm lại từ có thật) → nghĩa tiếng Việt.
 */
export async function searchDictionary(q: string): Promise<DictSearchResult> {
  const term = normalizeLookup(q).slice(0, 80);
  if (!term) return { query: q, mode: 'none', items: [] };
  const english = !isVietnameseQuery(term) && /^[a-z][a-z' .-]*$/.test(term);

  if (english) {
    const exact = await exactRows([term]);
    if (exact.length) return { query: term, mode: 'exact', items: toHits(exact) };

    // dạng gốc: bất quy tắc trước (went → go), rồi bỏ đuôi (scheduled → schedule)
    const irr = irregularRoot(term);
    const lemmas = term.includes(' ') ? [] : lemmasOf(term).slice(1);
    if (lemmas.length) {
      const rows = await exactRows(lemmas);
      if (rows.length) return { query: term, mode: 'lemma', corrected: rows[0].headword.toLowerCase(), items: toHits(rows) };
    }
    if (irr) {
      const ext = await externalHit(irr);
      if (ext) return { query: term, mode: 'lemma', corrected: irr, items: [ext] };
    }

    // cụm nhiều tiếng gõ không dấu ("thanh tuu", "hop dong") → thử nghĩa tiếng Việt trước khi coi là gõ sai tiếng Anh
    if (term.includes(' ')) {
      const vi = await viRows(term);
      if (vi.length) return { query: term, mode: 'vi', items: toHits(vi).slice(0, 20) };
    }

    const ranked = rankCorrections(
      term,
      (await correctionCandidates(term)).map((c) => ({ word: c.w, similarity: Number(c.sim), soundsLike: c.sounds, frequency: Number(c.freq) }))
    );
    const fuzzy = async (best: string, rest: string[]): Promise<DictSearchResult> => {
      const rows = await exactRows([best]);
      const items = rows.length ? toHits(rows) : [(await externalHit(best))!].filter(Boolean);
      return { query: term, mode: 'fuzzy', corrected: best, items, alternatives: rest.filter((w) => w !== best).slice(0, 5) };
    };
    const alts = ranked.map((r) => r.word);
    // từ có thật (ngoài kho words: hello, banana…) phải ra đúng từ đó — kiểm tra TRƯỚC khi đoán lỗi gõ theo âm,
    // nếu không "hello" bị coi là gõ sai của "heal" (cùng mã phát âm)
    const ext = await externalLookup(term);
    const samePhonetic = ranked.find((r) => r.word !== term && phoneticKey(r.word) === phoneticKey(term));
    if (ext && (ext.common || !samePhonetic)) return { query: term, mode: 'exact', items: [ext.hit], alternatives: ext.common ? [] : alts.filter((w) => w !== term).slice(0, 3) };
    // từ hiếm trùng âm với từ trong kho ("fone" → phone): gợi ý từ trong kho, vẫn cho bấm xem từ gốc
    if (samePhonetic && term.length >= 3) return fuzzy(samePhonetic.word, ext ? [term, ...alts] : alts);
    for (const w of lemmas) {
      const e = await externalHit(w);
      if (e) return { query: term, mode: 'lemma', corrected: w, items: [e] };
    }

    if (term.length >= 3) {
      const prefix = await prisma.$queryRaw<HitRow[]>`
        SELECT headword, pos, coalesce(ipa_us, ipa_uk) AS ipa, meaning_vi, image_url FROM words
        WHERE created_by_id IS NULL AND lower(headword) LIKE ${term + '%'}
        ORDER BY length(headword), headword LIMIT 40`;
      if (prefix.length) return { query: term, mode: 'prefix', items: toHits(prefix).slice(0, 20) };
    }

    if (ranked[0] && ranked[0].distance <= 1) return fuzzy(ranked[0].word, alts);
    // ứng viên trong kho đều xa → hỏi AI từ định gõ, chỉ nhận khi từ đó có thật
    const guess = term.length >= 4 ? await aiSpell(term) : null;
    if (guess && guess !== term && editDistance(term, guess, 9) <= Math.max(2, Math.ceil(term.length / 3)) && ((await exactRows([guess])).length || (await externalHit(guess)))) return fuzzy(guess, alts);
    if (ranked[0]) return fuzzy(ranked[0].word, alts);
  }

  // tiếng Việt (có dấu), hoặc tiếng Anh không ra gì → thử theo nghĩa tiếng Việt (gõ không dấu cũng được)
  if (term.length >= 2) {
    const rows = await viRows(term);
    if (rows.length) return { query: term, mode: 'vi', items: toHits(rows).slice(0, 20) };
  }
  return { query: term, mode: 'none', items: [] };
}

dictionaryRouter.get(
  '/dictionary/search',
  optionalAuth,
  rateLimit('dict', limits.guestDictionary, { onlyGuest: true, message: 'Bạn tra từ quá nhiều. Đăng nhập để tra không giới hạn, hoặc thử lại sau ít phút.' }),
  handler(async (req) => {
    const { q } = parse(z.object({ q: z.string().trim().min(1).max(80) }), req.query);
    return searchDictionary(q);
  })
);

// ---------------------------------------------------------------- Mục từ

const uniq = <T>(xs: T[], key: (x: T) => string = (x) => String(x).toLowerCase()) => {
  const s = new Set<string>();
  return xs.filter((x) => {
    const k = key(x);
    if (!k || s.has(k)) return false;
    s.add(k);
    return true;
  });
};

/** Mục từ từ dữ liệu gốc (kho words) — luôn có, kể cả khi chưa soạn nội dung đầy đủ */
function baseDetail(rows: (Word & { topic: { slug: string; name: string; deletedAt: Date | null } | null })[]): DictDetail {
  const byPos = new Map<string, DictSense>();
  for (const r of rows) {
    const s = byPos.get(r.pos) ?? { pos: r.pos, level: r.level ?? undefined, defEn: r.meaningEn ?? '', defVi: '', examples: [] };
    s.defVi = uniq([...s.defVi.split('; ').filter(Boolean), ...r.meaningVi.split(/;\s*/)]).join('; ');
    if (!s.defEn && r.meaningEn) s.defEn = r.meaningEn;
    if (r.exampleEn) s.examples = uniq([...s.examples, { en: r.exampleEn, vi: r.exampleVi ?? undefined, source: 'BANK' as const }], (e) => e.en.toLowerCase());
    byPos.set(r.pos, s);
  }
  const img = rows.find((r) => r.imageUrl)?.imageUrl;
  return {
    word: displayWord(rows[0].headword),
    ipaUk: rows.find((r) => r.ipaUk)?.ipaUk ?? undefined,
    ipaUs: rows.find((r) => r.ipaUs)?.ipaUs ?? undefined,
    audioUs: rows.find((r) => r.audioUrl)?.audioUrl ?? undefined,
    senses: [...byPos.values()].map((s) => ({ ...s, examples: s.examples.slice(0, 3) })),
    // ảnh minh hoạ emoji (scripts/illustrate-missing-words.ts) → ghi nguồn Twemoji (CC-BY bắt buộc ghi công)
    image: img ? (img.includes('/api/v1/static/dict-art/') ? { url: img, provider: 'TWEMOJI', creator: 'Twemoji', license: 'CC-BY 4.0', sourceUrl: 'https://github.com/jdecked/twemoji' } : { url: img, provider: 'ORBI' }) : null,
    topics: uniq(
      rows.filter((r) => r.topic && !r.topic.deletedAt).map((r) => ({ slug: r.topic!.slug, name: r.topic!.name })),
      (t) => t.slug
    ),
    status: 'BASIC',
  };
}

/** Mục từ dựng từ Free Dictionary khi từ chưa có trong kho (chưa có nghĩa tiếng Việt — Gemini soạn bổ sung) */
export function baseFromFree(word: string, fd: FreeDict): DictDetail {
  const senses = new Map<string, DictSense>();
  for (const m of fd.meanings) {
    if (senses.has(m.pos)) continue;
    senses.set(m.pos, { pos: m.pos, defEn: m.defs[0]?.d ?? '', defVi: '', examples: m.defs.filter((d) => d.ex).slice(0, 2).map((d) => ({ en: d.ex!, source: 'WIKTIONARY' as const })) });
  }
  return { word, ipaUk: fd.ipaUk, ipaUs: fd.ipaUs, audioUk: fd.audioUk, audioUs: fd.audioUs, senses: [...senses.values()], image: null, topics: [], status: 'BASIC' };
}

/** Gộp nội dung đã soạn vào dữ liệu gốc: ví dụ trong kho (đã duyệt) đứng trước ví dụ AI; ảnh trong kho ưu tiên */
function mergeDetail(base: DictDetail, rich: DictDetail, image: DictImage | null): DictDetail {
  const senses = rich.senses.length
    ? rich.senses.map((s) => {
        const b = base.senses.find((x) => x.pos === s.pos);
        return { ...s, examples: uniq([...(b?.examples ?? []), ...s.examples], (e) => e.en.toLowerCase()).slice(0, 4) };
      })
    : base.senses;
  // từ loại có trong kho mà bản soạn thiếu → giữ lại (bỏ nghĩa chưa có tiếng Việt của Free Dictionary)
  for (const b of base.senses) if (b.defVi && !senses.some((s) => s.pos === b.pos)) senses.push(b);
  return { ...rich, ...base, senses, usage: rich.usage, collocations: rich.collocations, wordFamily: rich.wordFamily, synonyms: rich.synonyms, antonyms: rich.antonyms, mistakes: rich.mistakes, examTip: rich.examTip, ipaUk: base.ipaUk ?? rich.ipaUk, ipaUs: base.ipaUs ?? rich.ipaUs, audioUk: rich.audioUk, audioUs: base.audioUs ?? rich.audioUs, image: base.image ?? image, status: 'READY' };
}

/** Câu thật trong ngân hàng đề có chứa từ (Part 5–7 / đoạn văn / script nghe) — cache 1 giờ */
const sentenceCache = new Map<string, { at: number; v: { en: string; source: string }[] }>();
const PART_LABEL: Record<string, string> = { PART_1: 'TOEIC Part 1', PART_2: 'TOEIC Part 2', PART_3: 'TOEIC Part 3', PART_4: 'TOEIC Part 4', PART_5: 'TOEIC Part 5', PART_6: 'TOEIC Part 6', PART_7: 'TOEIC Part 7' };
async function examSentences(word: string) {
  const hit = sentenceCache.get(word);
  if (hit && Date.now() - hit.at < 3600_000) return hit.v;
  const re = `\\m${reEscape(word)}\\M`;
  const rows = await prisma.$queryRaw<{ txt: string; part: string | null; exam: string | null }[]>`
    (SELECT stem AS txt, part::text AS part, exam_type::text AS exam FROM questions
      WHERE status = 'PUBLISHED' AND deleted_at IS NULL AND stem ILIKE ${'%' + word + '%'} AND stem ~* ${re} AND stem !~ '_{3,}|-{4,}'
      LIMIT 30)
    UNION ALL
    (SELECT coalesce(content_md, transcript) AS txt, NULL, NULL FROM passages
      WHERE coalesce(content_md, transcript) ILIKE ${'%' + word + '%'} AND coalesce(content_md, transcript) ~* ${re}
      LIMIT 30)`.catch(() => []);
  const rx = new RegExp(`\\b${reEscape(word)}\\b`, 'i');
  const out: { en: string; source: string }[] = [];
  for (const r of rows) {
    const sent = r.txt
      .replace(/[#*_>`]/g, ' ')
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .find((s) => rx.test(s) && s.length >= 25 && s.length <= 220 && /^[A-Z"“(]/.test(s) && !isVietnameseQuery(s) && !/\([A-D]\)/.test(s) && !new RegExp(`["“']${reEscape(word)}["”']`, 'i').test(s));
    if (sent && !out.some((o) => o.en === sent)) out.push({ en: sent, source: r.part ? (PART_LABEL[r.part] ?? (r.exam === 'VSTEP' ? 'Đề VSTEP' : 'Ngân hàng đề')) : 'Bài đọc / bài nghe' });
    if (out.length >= 4) break;
  }
  sentenceCache.set(word, { at: Date.now(), v: out });
  if (sentenceCache.size > 2000) sentenceCache.delete(sentenceCache.keys().next().value as string);
  return out;
}

const inflight = new Map<string, Promise<void>>();
/** soạn lỗi (hết hạn mức / AI trả sai) → thử lại sau 15 phút; lỗi mạng thoáng qua không đánh dấu FAILED */
const RETRY_FAILED_MS = 15 * 60_000;

export async function getEntry(word: string): Promise<DictDetail | null> {
  const term = normalizeLookup(word);
  const rows = await prisma.word.findMany({
    where: { createdById: null, headword: { equals: term, mode: 'insensitive' } },
    include: { topic: { select: { slug: true, name: true, deletedAt: true } } },
    orderBy: [{ imageUrl: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
  });
  let base: DictDetail;
  if (rows.length) base = baseDetail(rows);
  else {
    const fd = await freeDictionary(term);
    if (!fd?.meanings.length) {
      const cached = await prisma.dictEntry.findUnique({ where: { headword: term } }).catch(() => null);
      if (cached?.status !== 'READY') return null;
      base = { word: term, senses: [], image: null, topics: [], status: 'BASIC' };
    } else base = baseFromFree(term, fd);
  }
  const [cached, sentences] = await Promise.all([prisma.dictEntry.findUnique({ where: { headword: term } }).catch(() => null), examSentences(term)]);
  let detail: DictDetail = base;
  if (cached?.status === 'READY') detail = mergeDetail(base, cached.data as unknown as DictDetail, (cached.imageCredit as unknown as DictImage | null) ?? null);
  detail.examSentences = sentences;
  const stale = !cached || (cached.status !== 'READY' && Date.now() - cached.updatedAt.getTime() > RETRY_FAILED_MS);
  if (stale && geminiEnabled()) {
    if (!inflight.has(term)) {
      const p = enrichWord(term, base)
        .catch((e) => logger.warn({ word: term, err: (e as Error).message }, 'dictionary enrich failed'))
        .finally(() => inflight.delete(term));
      inflight.set(term, p);
    }
    detail.enriching = true;
  } else if (inflight.has(term)) detail.enriching = true;
  return detail;
}

dictionaryRouter.get(
  '/dictionary/entry/:word',
  optionalAuth,
  rateLimit('dict', limits.guestDictionary, { onlyGuest: true, message: 'Bạn tra từ quá nhiều. Đăng nhập để tra không giới hạn, hoặc thử lại sau ít phút.' }),
  handler(async (req) => {
    const word = z.string().trim().min(1).max(80).parse(String(req.params.word));
    const term = normalizeLookup(word);
    const detail = await getEntry(term);
    if (!detail) throw notFound('Từ');
    // đăng nhập: mỗi từ khác nhau trong ngày tính 1 lượt (mở lại / đang chờ soạn không tốn thêm)
    if (req.user) await useDictionary(req.user.id, term);
    return detail;
  })
);

// ---------------------------------------------------------------- Soạn nội dung đầy đủ

type FreeDict = { ipaUk?: string; ipaUs?: string; audioUk?: string; audioUs?: string; meanings: { pos: string; defs: { d: string; ex?: string }[]; syn: string[]; ant: string[] }[] };

async function fetchJson<T>(url: string, init: RequestInit = {}, ms = 8000): Promise<T | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers ?? {}) }, signal: ctrl.signal });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** API Wikimedia: xếp hàng tuần tự, cách nhau ≥1,5s; 429 → chờ 60s thử lại 1 lần (tránh bị chặn khi chạy hàng loạt) */
let wikiQueue: Promise<unknown> = Promise.resolve();
let wikiLast = 0;
function wikiJson<T>(url: string, ms = 10_000): Promise<T | null> {
  const run = wikiQueue.then(async () => {
    const wait = wikiLast + 1500 - Date.now();
    if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
    const once = async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
        return { status: r.status, body: r.ok ? ((await r.json()) as T) : null };
      } catch {
        return { status: 0, body: null };
      } finally {
        clearTimeout(t);
      }
    };
    let r = await once();
    if (r.status === 429) {
      await new Promise((ok) => setTimeout(ok, 60_000));
      r = await once();
    }
    wikiLast = Date.now();
    return r.body;
  });
  wikiQueue = run.catch(() => null);
  return run;
}
/** Pexels: tối đa 200 lượt / giờ → xếp hàng, cách nhau ≥18,5s khi chạy hàng loạt (PEXELS_GAP_MS=0 để tắt) */
let pexelsQueue: Promise<unknown> = Promise.resolve();
let pexelsLast = 0;
function pexelsJson<T>(url: string, key: string): Promise<T | null> {
  const gap = Number(process.env.PEXELS_GAP_MS ?? 18_500);
  const run = pexelsQueue.then(async () => {
    const wait = pexelsLast + gap - Date.now();
    if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
    pexelsLast = Date.now();
    return fetchJson<T>(url, { headers: { Authorization: key } }, 10_000);
  });
  pexelsQueue = run.catch(() => null);
  return run;
}
/** Commons search báo "too busy" → bỏ qua Commons 15 phút */
let commonsBusyUntil = 0;

/** Free Dictionary API (dữ liệu Wiktionary, CC BY-SA) — định nghĩa EN, phiên âm + file phát âm UK/US */
export async function freeDictionary(word: string): Promise<FreeDict | null> {
  type R = { phonetics?: { text?: string; audio?: string }[]; meanings?: { partOfSpeech: string; definitions: { definition: string; example?: string }[]; synonyms?: string[]; antonyms?: string[] }[] }[];
  const data = await fetchJson<R>(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  if (!Array.isArray(data) || !data.length) return null;
  const ph = data.flatMap((e) => e.phonetics ?? []);
  const audio = (re: RegExp) => ph.find((p) => p.audio && re.test(p.audio));
  const uk = audio(/-uk\.mp3$/);
  const us = audio(/-us\.mp3$/);
  return {
    ipaUk: uk?.text,
    ipaUs: us?.text,
    audioUk: uk?.audio,
    audioUs: us?.audio,
    meanings: data
      .flatMap((e) => e.meanings ?? [])
      .slice(0, 6)
      .map((m) => ({ pos: POS_LABEL[m.partOfSpeech] ?? m.partOfSpeech, defs: m.definitions.slice(0, 4).map((d) => ({ d: d.definition, ex: d.example })), syn: (m.synonyms ?? []).slice(0, 6), ant: (m.antonyms ?? []).slice(0, 4) })),
  };
}

export type Rich = {
  senses: { pos: string; level: string; defEn: string; defVi: string; patterns: string[]; examples: { en: string; vi: string }[] }[];
  usage: string;
  collocations: { phrase: string; vi: string }[];
  wordFamily: { word: string; pos: string; vi: string }[];
  synonyms: string[];
  antonyms: string[];
  mistakes: { wrong: string; right: string; note: string }[];
  examTip: string;
  imageQuery: string;
  depictable: boolean;
};

const S = { type: 'STRING' } as const;
export const RICH_SCHEMA = {
  type: 'OBJECT',
  properties: {
    senses: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { pos: S, level: S, defEn: S, defVi: S, patterns: { type: 'ARRAY', items: S }, examples: { type: 'ARRAY', items: { type: 'OBJECT', properties: { en: S, vi: S }, required: ['en', 'vi'] } } },
        required: ['pos', 'level', 'defEn', 'defVi', 'patterns', 'examples'],
      },
    },
    usage: S,
    collocations: { type: 'ARRAY', items: { type: 'OBJECT', properties: { phrase: S, vi: S }, required: ['phrase', 'vi'] } },
    wordFamily: { type: 'ARRAY', items: { type: 'OBJECT', properties: { word: S, pos: S, vi: S }, required: ['word', 'pos', 'vi'] } },
    synonyms: { type: 'ARRAY', items: S },
    antonyms: { type: 'ARRAY', items: S },
    mistakes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { wrong: S, right: S, note: S }, required: ['wrong', 'right', 'note'] } },
    examTip: S,
    imageQuery: S,
    depictable: { type: 'BOOLEAN' },
  },
  required: ['senses', 'usage', 'collocations', 'wordFamily', 'synonyms', 'antonyms', 'mistakes', 'examTip', 'imageQuery', 'depictable'],
};

export const RICH_SYSTEM = `Bạn là biên tập viên từ điển Anh – Việt cho người Việt luyện thi TOEIC / VSTEP (giống Cambridge Dictionary + Study4).
Viết CHÍNH XÁC, tự nhiên, ngắn gọn. Phần giải thích bằng tiếng Việt; ví dụ bằng tiếng Anh chuẩn kèm bản dịch tiếng Việt tự nhiên.
Quy tắc:
- TUYỆT ĐỐI không bịa cấu trúc / cụm từ / lỗi sai: chỉ viết điều có trong từ điển uy tín (Cambridge, Oxford). Không chắc thì bỏ trống.
- senses: tối đa 4 nghĩa THÔNG DỤNG nhất với người học (bỏ nghĩa cổ / hiếm / chuyên ngành hẹp). Bám sát nghĩa tiếng Việt có sẵn trong kho (đã được duyệt) — không mâu thuẫn.
  pos dùng ký hiệu: n, v, adj, adv, prep, conj, pron, phrase. level: CEFR A1–C2. defEn: định nghĩa tiếng Anh dễ hiểu (≤ 20 từ). defVi: nghĩa tiếng Việt ngắn.
  patterns: 1–3 mẫu cấu trúc thực dụng (vd "accomplish + N", "be interested in + V-ing"). examples: 2 câu ngữ cảnh công việc / đời sống, 8–20 từ.
- usage: 2–4 câu tiếng Việt giải thích CÁCH DÙNG: khi nào dùng, sắc thái, trang trọng hay thân mật, đi với giới từ nào, phân biệt với từ dễ nhầm.
- collocations: 3–6 cụm từ đi kèm hay gặp (đặc biệt trong TOEIC/VSTEP) + nghĩa tiếng Việt.
- wordFamily: các từ cùng họ thật sự tồn tại (không bịa), tối đa 6, không lặp lại chính từ này với cùng từ loại.
- synonyms / antonyms: tối đa 6 / 4 từ đơn giản, chính xác (có thể rỗng).
- mistakes: 0–3 lỗi người Việt hay mắc với từ này (sai → đúng + giải thích ngắn tiếng Việt). Không có lỗi điển hình thì để rỗng.
- examTip: 1–2 câu tiếng Việt về cách từ xuất hiện trong đề TOEIC/VSTEP (Part nào, bẫy từ loại, cụm hay hỏi). Không chắc thì viết mẹo ghi nhớ.
- imageQuery: 2–5 từ tiếng Anh mô tả MỘT CẢNH ẢNH CHỤP minh hoạ rõ nghĩa chính (vd "warehouse shelves boxes", "business team celebrating"); tránh chữ, logo, người nổi tiếng.
- depictable: true nếu nghĩa chính minh hoạ được bằng ảnh chụp dễ hiểu; false với từ chức năng / quá trừu tượng (vd "although", "the", "however").`;

export const REVIEW_SYSTEM = `Bạn là biên tập viên KIỂM DUYỆT từ điển Anh – Việt cho người Việt luyện TOEIC / VSTEP. Nhận một mục từ dạng JSON, trả lại JSON cùng cấu trúc đã sửa.
Soát kỹ và SỬA / XOÁ mọi chỗ sai hoặc không chắc chắn:
- patterns: chỉ giữ cấu trúc đúng ngữ pháp chuẩn có trong từ điển uy tín (vd KHÔNG có "accomplish + V-ing", "suggest sb to V"). Sai → xoá.
- mistakes: lỗi phải là lỗi thật người học hay mắc và phần "right" phải đúng 100%; nghi ngờ → xoá mục đó.
- collocations / wordFamily / synonyms / antonyms: chỉ giữ cụm và từ có thật, dùng tự nhiên; sai → xoá.
- examples: câu tiếng Anh tự nhiên, đúng ngữ pháp, dùng đúng nghĩa; bản dịch tiếng Việt tự nhiên.
- defVi / usage / examTip: tiếng Việt chuẩn, không mâu thuẫn với nghĩa; không khẳng định bừa về đề thi.
Không thêm nội dung mới ngoài việc sửa; giữ nguyên imageQuery, depictable nếu hợp lý.`;

/** Lượt rà soát bằng model khác model viết — loại lỗi kiến thức (cấu trúc sai, lỗi bịa) trước khi lưu */
async function reviewRich(word: string, rich: Rich, writer: string): Promise<Rich> {
  const lite = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';
  try {
    const { data } = await geminiJson<Rich>({ system: REVIEW_SYSTEM, prompt: `Từ: "${word}"\n\n${JSON.stringify(rich)}`, schema: RICH_SCHEMA, model: writer === lite ? undefined : lite, temperature: 0, timeoutMs: 60_000 });
    return data.senses?.length ? data : rich;
  } catch {
    return rich;
  }
}

async function writeRich(word: string, base: DictDetail, fd: FreeDict | null, model?: string): Promise<Rich> {
  const kho = !base.senses.some((s) => s.defVi)
    ? '(chưa có trong kho — hãy soạn đầy đủ nghĩa tiếng Việt)'
    : base.senses.map((s) => `- (${s.pos}) ${s.defVi}${s.defEn ? ` | EN: ${s.defEn}` : ''}${s.examples[0] ? ` | ví dụ: ${s.examples[0].en}` : ''}`).join('\n');
  const wik = fd?.meanings.map((m) => `- (${m.pos}) ${m.defs.map((d) => d.d + (d.ex ? ` [ex: ${d.ex}]` : '')).join(' / ')}`).join('\n') ?? '(không có)';
  const { data, model: used } = await geminiJson<Rich>({
    system: RICH_SYSTEM,
    prompt: `Từ: "${word}"\n\nNghĩa trong kho OrbiLingo (đã duyệt):\n${kho}\n\nĐịnh nghĩa tham khảo (Wiktionary):\n${wik}\n\nTrả về JSON theo schema.`,
    schema: RICH_SCHEMA,
    model,
    temperature: 0.3,
    timeoutMs: 60_000,
  });
  return reviewRich(word, data, used);
}

export type ImgCand = { thumb: string; url: string; creator?: string; license?: string; sourceUrl?: string; provider: DictImage['provider'] };

/**
 * Wikimedia Commons (miễn phí, không cần key; ảnh CC / Public Domain). Openverse khách ẩn danh chỉ 10 lượt tìm / ngày
 * nên Commons là nguồn chính khi chưa có PEXELS_API_KEY. Search đôi lúc "too busy" → thử lại 1 lần.
 */
async function commonsImages(query: string): Promise<ImgCand[]> {
  type C = { error?: { code: string }; query?: { pages?: Record<string, { index: number; title: string; imageinfo?: { thumburl?: string; url: string; mime: string; width: number; height: number; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[] }> } };
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=500&iiextmetadatafilter=LicenseShortName|Artist`;
  if (Date.now() < commonsBusyUntil) return [];
  let r = await wikiJson<C>(url);
  if (r?.error) {
    await new Promise((ok) => setTimeout(ok, 2500));
    r = await wikiJson<C>(url);
    if (r?.error) commonsBusyUntil = Date.now() + 15 * 60_000;
  }
  const strip = (h?: string) => h?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || undefined;
  return Object.values(r?.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .map((p) => ({ p, i: p.imageinfo?.[0] }))
    .filter(({ i }) => i?.thumburl && /image\/(jpeg|png|webp)/.test(i.mime) && i.width >= 400 && i.width >= i.height * 0.9)
    .filter(({ i }) => !/^(CC BY-NC|CC BY-ND)/i.test(i!.extmetadata?.LicenseShortName?.value ?? ''))
    .slice(0, 6)
    .map(({ i }) => ({ thumb: i!.thumburl!, url: i!.thumburl!, creator: strip(i!.extmetadata?.Artist?.value), license: strip(i!.extmetadata?.LicenseShortName?.value), sourceUrl: i!.descriptionurl, provider: 'WIKIMEDIA' as const }));
}

/** Ảnh đại diện bài Wikipedia (PageImages chỉ trả ảnh giấy phép tự do) — dự phòng khi Commons search "too busy" */
async function wikipediaImages(query: string, word: string): Promise<ImgCand[]> {
  type W = { query?: { pages?: Record<string, { index?: number; title: string; thumbnail?: { source: string; width: number; height: number } }> } };
  const q = (s: string) => wikiJson<W>(`https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=0&gsrlimit=5&gsrsearch=${encodeURIComponent(s)}&prop=pageimages&piprop=thumbnail&pithumbsize=500`);
  const [a, b] = await Promise.all([q(query), query.toLowerCase() === word ? Promise.resolve(null) : q(word)]);
  const pages = [...Object.values(a?.query?.pages ?? {}), ...Object.values(b?.query?.pages ?? {})].sort((x, y) => (x.index ?? 0) - (y.index ?? 0));
  return uniq(pages.filter((p) => p.thumbnail && p.thumbnail.width >= 400 && p.thumbnail.width >= p.thumbnail.height * 0.9 && /\.(jpe?g|png|webp)/i.test(p.thumbnail.source)), (p) => p.thumbnail!.source)
    .slice(0, 6)
    .map((p) => ({ thumb: p.thumbnail!.source, url: p.thumbnail!.source, sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`, license: 'Wikimedia Commons', provider: 'WIKIMEDIA' as const }));
}

export async function imageCandidates(query: string, word: string): Promise<ImgCand[]> {
  const key = process.env.PEXELS_API_KEY;
  if (key) {
    type P = { photos?: { src: { medium: string; large: string }; photographer: string; url: string }[] };
    const r = await pexelsJson<P>(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=6&orientation=landscape`, key);
    const c = (r?.photos ?? []).map((p) => ({ thumb: p.src.medium, url: p.src.large, creator: p.photographer, license: 'Pexels License', sourceUrl: p.url, provider: 'PEXELS' as const }));
    if (c.length) return c;
  }
  const wm = await commonsImages(query);
  if (wm.length >= 3) return wm;
  const wp = await wikipediaImages(query, word);
  if (wp.length >= 2) return wp;
  type O = { results?: { id: string; thumbnail: string; creator?: string; license: string; license_version?: string; foreign_landing_url?: string }[] };
  const ov = (q: string) => fetchJson<O>(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=5&license_type=commercial&mature=false&category=photograph&aspect_ratio=wide`);
  const [a, b] = await Promise.all([ov(query), query.toLowerCase() === word ? Promise.resolve(null) : ov(word)]);
  return uniq([...(a?.results ?? []), ...(b?.results ?? [])], (x) => x.id).slice(0, 8).map((x) => ({
    thumb: x.thumbnail,
    url: x.thumbnail,
    creator: x.creator,
    license: x.license === 'pdm' ? 'Public Domain' : `${x.license === 'cc0' ? 'CC0' : `CC ${x.license.toUpperCase()}`}${x.license_version ? ` ${x.license_version}` : ''}`,
    sourceUrl: x.foreign_landing_url,
    provider: 'OPENVERSE' as const,
  }));
}

export async function download(url: string): Promise<{ mimeType: string; data: string } | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || !type.startsWith('image/')) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > 1_500_000 ? null : { mimeType: type.split(';')[0], data: buf.toString('base64') };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Gemini xem các ảnh ứng viên và chọn tấm minh hoạ đúng nghĩa; không tấm nào đạt → null */
async function pickImage(word: string, meaning: string, cands: ImgCand[], model?: string): Promise<DictImage | null> {
  const files = (await Promise.all(cands.map(async (c) => ({ c, f: await download(c.thumb) })))).filter((x) => x.f);
  if (!files.length) return null;
  const { data } = await geminiJson<{ index: number }>({
    system: 'You choose illustration photos for an English learners dictionary. Be strict.',
    prompt: `Word: "${word}" — meaning: ${meaning}.\nThere are ${files.length} images, numbered 0..${files.length - 1} in order.\nPick the ONE image that most clearly illustrates this meaning for a learner. Reject images that: are unrelated or ambiguous, show mainly text, logos, signs or watermarks, show recognizable celebrities/politicians, contain violence, nudity, alcohol/drug focus, or are low quality/blurry.\nReturn {"index": n}, or {"index": -1} if none is good enough.`,
    schema: { type: 'OBJECT', properties: { index: { type: 'INTEGER' } }, required: ['index'] },
    media: files.map((x) => x.f!),
    model,
    temperature: 0,
    timeoutMs: 45_000,
  });
  const chosen = files[data.index]?.c;
  return chosen ? { url: chosen.url, provider: chosen.provider, creator: chosen.creator, license: chosen.license, sourceUrl: chosen.sourceUrl } : null;
}

/** Dữ liệu gốc của 1 từ (kho OrbiLingo, không có thì Free Dictionary) + Free Dictionary để lấy phiên âm / audio */
export async function prepareBase(term: string): Promise<{ base: DictDetail; fd: FreeDict | null } | null> {
  const rows = await prisma.word.findMany({ where: { createdById: null, headword: { equals: term, mode: 'insensitive' } }, include: { topic: { select: { slug: true, name: true, deletedAt: true } } } });
  const fd = await freeDictionary(term);
  if (!rows.length && !fd?.meanings.length) return null;
  return { base: rows.length ? baseDetail(rows) : baseFromFree(term, fd!), fd };
}

/** Ghép bản soạn + ảnh rồi lưu dict_entries (READY) */
export async function saveRich(term: string, base: DictDetail, fd: FreeDict | null, rich: Rich, image: DictImage | null) {
  const data: DictDetail = {
    word: base.word,
    ipaUk: fd?.ipaUk,
    ipaUs: fd?.ipaUs,
    audioUk: fd?.audioUk,
    audioUs: fd?.audioUs,
    senses: rich.senses.map((s) => ({ pos: s.pos, level: s.level || undefined, defEn: s.defEn, defVi: s.defVi, patterns: s.patterns, examples: s.examples.map((e) => ({ ...e, source: 'AI' as const })) })),
    usage: rich.usage,
    collocations: rich.collocations,
    wordFamily: rich.wordFamily.filter((f) => f.word.toLowerCase() !== term || !base.senses.some((s) => s.pos === f.pos)),
    synonyms: uniq([...rich.synonyms, ...(fd?.meanings.flatMap((m) => m.syn) ?? [])]).slice(0, 8),
    antonyms: uniq([...rich.antonyms, ...(fd?.meanings.flatMap((m) => m.ant) ?? [])]).slice(0, 5),
    mistakes: rich.mistakes,
    examTip: rich.examTip,
    status: 'READY',
  };
  const img = image as unknown as object | null;
  const row = { data: data as unknown as object, imageUrl: image?.url ?? null, imageCredit: img ?? undefined, status: 'READY' as const, source: fd ? 'freedict+gemini' : 'gemini' };
  await prisma.dictEntry.upsert({ where: { headword: term }, create: { headword: term, ...row }, update: row });
}

/** Soạn nội dung đầy đủ cho 1 từ và lưu dict_entries. model: ép model (script chạy hàng loạt dùng model hạn mức lớn). */
export async function enrichWord(term: string, base?: DictDetail, opts: { model?: string; withImage?: boolean } = {}) {
  const prep = await prepareBase(term);
  if (!prep && !base) return;
  base = base ?? prep!.base;
  const fd = prep?.fd ?? null;
  let rich: Rich;
  try {
    rich = await writeRich(term, base, fd, opts.model);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'NETWORK' || code === 'TIMEOUT') throw e;
    await prisma.dictEntry
      .upsert({ where: { headword: term }, create: { headword: term, data: {}, status: 'FAILED', source: 'gemini' }, update: { status: 'FAILED' } })
      .catch(() => undefined);
    throw e;
  }
  let image: DictImage | null = null;
  if (!base.image && rich.depictable && opts.withImage !== false && rich.imageQuery) {
    const main = rich.senses[0];
    image = await pickImage(term, main ? `${main.defEn} (${main.defVi})` : base.senses[0]?.defVi ?? term, await imageCandidates(rich.imageQuery, term), opts.model).catch(() => null);
  }
  await saveRich(term, base, fd, rich, image);
}
