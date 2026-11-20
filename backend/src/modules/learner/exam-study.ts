/**
 * GET /learner/attempts/:id/study — Từ vựng & ngữ pháp lấy từ chính nội dung đề đã làm, theo từng Part
 * (không xếp mức độ khó):
 *  - Từ vựng: chỉ giữ 2 loại (không đưa từ cũ / dễ):
 *      multi = từ nhiều nghĩa (từ điển có ≥ 2 nghĩa khác nhau) — kèm các câu trong đề chứa từ và từ loại đoán theo câu,
 *              để học nghĩa của từ theo đúng ngữ cảnh đã gặp (FE dịch câu, chọn nghĩa khớp);
 *      new   = từ / cụm từ mới: từ một nghĩa mức B2 trở lên, cụm từ (trừ A1–A2).
 *  - Ngữ pháp: chủ điểm của câu Part 5 (skill tag ngữ pháp) + cấu trúc nhận diện trong văn bản đề
 *    (bị động, hoàn thành, điều kiện, mệnh đề quan hệ, so sánh, câu hỏi đuôi…), kèm câu ví dụ trong đề.
 */
import { Router } from 'express';
import type { ExamPart } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, handler, me, notFound } from '../../core/http';
import { partToFe, PART_NAME } from './learner.shared';
import { loadOrdered } from './attempts';
import { realTranscript } from './listening-script';
import { VI_ONLY_PREFIX } from './reading-types';

export const examStudyRouter = Router();

type Sense = { pos: string; meanings: string[]; level: string | null; row: string; split: boolean };
type Entry = { wordId: string; word: string; pos: string; ipa: string | null; meaningVi: string; senses: Sense[]; minLevel: string | null };
type Dict = { single: Map<string, Entry>; phrases: Entry[] };

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const VI_STOP = new Set('sự việc người cái làm được có của cho một các những bị vào ra lại nhau'.split(' '));
const viTokens = (m: string) => m.toLowerCase().replace(/[()]/g, ' ').split(/[\s,;/]+/).filter((t) => t.length > 1 && !VI_STOP.has(t));

const posSet = (p: string) => new Set(p.split('/').map((x) => x.trim()).filter(Boolean));
/** Gom các dòng từ điển của một headword thành các nghĩa thật sự khác nhau:
 *  - chung chữ chính ("đặt chỗ" / "đặt trước") → một nghĩa;
 *  - cùng từ loại ("căng tin" / "nhà ăn" đều n) → coi là đồng nghĩa, gộp — trừ khi chính dòng từ điển tách nghĩa bằng "/"
 *    ("thuật ngữ/điều khoản") → giữ 2 nghĩa. Khác từ loại (plant: trồng v / nhà máy n) → nghĩa khác. */
function addSense(senses: Sense[], pos: string, meaning: string, level: string | null, row: string) {
  // "hội chợ/công bằng" (n/adj) → 2 nghĩa; "lên (xe/tàu)" giữ nguyên vì dấu / nằm trong ngoặc
  const outside = meaning.replace(/\([^)]*\)/g, '');
  const parts = outside.includes('/') ? meaning.split(/\/(?![^(]*\))/).map((x) => x.trim()).filter(Boolean) : [meaning.trim()];
  const poss = pos.split('/');
  const split = parts.length > 1;
  parts.forEach((m, i) => {
    const p = parts.length === poss.length ? poss[i] : pos;
    const toks = new Set(viTokens(m));
    const ps = posSet(p);
    const same =
      senses.find((x) => x.meanings.some((mm) => mm === m || viTokens(mm).some((t) => toks.has(t)))) ??
      senses.find((x) => [...posSet(x.pos)].some((q) => ps.has(q)) && !(split && x.split) && !(x.split && x.row === row));
    if (same) {
      if (!same.meanings.includes(m)) same.meanings.push(m);
      same.pos = [...new Set([...posSet(same.pos), ...ps])].join('/');
      if (level && (!same.level || LEVELS.indexOf(level) < LEVELS.indexOf(same.level))) same.level = level;
    } else senses.push({ pos: [...ps].join('/'), meanings: [m], level, row, split });
  });
}

// ---------- Từ điển (cache 10 phút) ----------
let dictCache: { at: number; dict: Dict } | null = null;
async function dictionary(): Promise<Dict> {
  if (dictCache && Date.now() - dictCache.at < 600_000) return dictCache.dict;
  const rows = await prisma.word.findMany({
    where: { OR: [{ topic: { examType: 'TOEIC' } }, { topicId: null }] },
    select: { id: true, headword: true, pos: true, ipaUs: true, ipaUk: true, meaningVi: true, level: true, topicId: true },
    orderBy: [{ topicId: 'asc' }],
  });
  const single = new Map<string, Entry>();
  const phrases = new Map<string, Entry>();
  for (const r of rows) {
    const h = r.headword.toLowerCase().trim();
    if (!h || !r.meaningVi) continue;
    const target = h.includes(' ') ? phrases : single;
    let e = target.get(h);
    if (!e) {
      e = { wordId: r.id, word: r.headword, pos: r.pos, ipa: r.ipaUs ?? r.ipaUk ?? null, meaningVi: r.meaningVi, senses: [], minLevel: null };
      target.set(h, e);
    }
    if (!e.ipa) e.ipa = r.ipaUs ?? r.ipaUk ?? null;
    addSense(e.senses, r.pos, r.meaningVi, r.level, r.id);
    if (r.level && (!e.minLevel || LEVELS.indexOf(r.level) < LEVELS.indexOf(e.minLevel))) e.minLevel = r.level;
  }
  for (const e of [...single.values(), ...phrases.values()]) {
    e.pos = [...new Set(e.senses.flatMap((x) => x.pos.split('/')))].join('/');
    e.meaningVi = e.senses.map((x) => x.meanings.join(', ')).join('; ');
  }
  const dict = { single, phrases: [...phrases.values()].filter((p) => p.word.split(' ').length <= 5) };
  dictCache = { at: Date.now(), dict };
  return dict;
}

/** Loại từ cần học: nhiều nghĩa / mới; null = từ cũ, dễ → bỏ.
 *  new: từ một nghĩa mức B2+; cụm động từ (phr / v) từ B1 (hoặc chưa xếp mức); cụm danh từ ghép từ B2 */
const kindOf = (e: Entry): 'multi' | 'new' | null => {
  if (e.senses.length >= 2) return 'multi';
  const lv = e.minLevel ? LEVELS.indexOf(e.minLevel) : -1;
  if (e.word.includes(' ')) return /phr|v/.test(e.pos) ? (lv === -1 || lv >= 2 ? 'new' : null) : lv >= 3 ? 'new' : null;
  return lv >= 3 ? 'new' : null;
};

/** Đoán từ loại của từ trong câu theo từ đứng trước (a / the / my → danh từ; to / will / can → động từ) */
const DET = new Set('a an the my your his her our their its this that these those some any each every no another several many few'.split(' '));
const AUX = new Set("to will 'll would can could should must might may please don't doesn't didn't won't can't cannot i we you they".split(' '));
const guessPos = (prev: string | undefined, tok: string): string | undefined => {
  if (!prev) return undefined;
  if (DET.has(prev) || /'s$/.test(prev)) return 'n';
  if (AUX.has(prev)) return 'v';
  if (/^(?:is|are|was|were|be|been|being|am)$/.test(prev) && /(?:ed|en)$/.test(tok)) return 'v';
  return undefined;
};

/** Từ quá thông dụng — không đưa vào danh sách học */
const STOP = new Set(
  'the a an and or but if of to in on at by for from with about as into than then that this these those there here what which who whom whose when where why how is am are was were be been being have has had do does did will would can could shall should may might must not no yes it its he she they we you i me him her them us my your his our their mine yours man men woman women people person day days time times year years week weeks thing things way good new old big small many much more most some any all each other another one two three first last next very also just only even still well so too get got make made go went gone come came take took see saw say said know knew think thought look want give gave use used find found tell told ask asked work feel try leave call keep let put mean seem help show hear play run move like live believe hold bring happen write sit stand lose pay meet include continue set learn change lead understand watch follow stop create speak read spend grow open walk win offer remember love consider appear buy wait serve die send expect build stay fall cut reach kill remain suggest raise pass sell require report decide pull ok okay mr mrs ms dr sure really right left back down up out off over again speaker speakers likely mention mentioned indicate indicated paragraph imply implied purpose mail'.split(' ')
);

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

// ---------- Ngữ pháp nhận diện trong văn bản ----------
const V3 = "(?:\\w+ed|been|done|made|taken|given|sent|built|held|kept|paid|sold|told|found|known|shown|written|chosen|driven|grown|seen|spoken|left|led|bought|brought|caught|taught|put|set|cut|met|lost|won|worn|understood|thought|begun|run|become|delayed|closed)";
const RULES: { key: string; name: string; slug: string | null; re: RegExp }[] = [
  { key: 'passive', name: 'Câu bị động', slug: 'cau-bi-dong', re: new RegExp(`\\b(?:am|is|are|was|were|be|been|being|'s|'re)\\s+(?:\\w+ly\\s+)?${V3}\\b`, 'i') },
  { key: 'present-perfect', name: 'Thì hiện tại hoàn thành', slug: 'thi-hien-tai-hoan-thanh-present-perfect', re: new RegExp(`\\b(?:have|has|haven't|hasn't|'ve)\\s+(?:not\\s+|already\\s+|just\\s+|never\\s+|recently\\s+|ever\\s+|yet\\s+)?${V3}\\b`, 'i') },
  { key: 'past-perfect', name: 'Thì quá khứ hoàn thành', slug: 'thi-qua-khu-hoan-thanh-past-perfect', re: new RegExp(`\\bhad\\s+(?:not\\s+|already\\s+|just\\s+|never\\s+)?${V3}\\b`, 'i') },
  { key: 'future', name: 'Tương lai (will / be going to)', slug: 'thi-tuong-lai-don-future-simple', re: /\b(?:will|won't|'ll)\s+(?:not\s+)?(?:be\s+)?[a-z]+\b|\b(?:am|is|are|'m|'re)\s+going\s+to\s+[a-z]+/i },
  { key: 'continuous', name: 'Thì tiếp diễn', slug: 'thi-hien-tai-tiep-dien-present-continuous', re: /\b(?:am|is|are|was|were|'m|'re)\s+(?!going to)[a-z]{2,}ing\b/i },
  { key: 'conditional', name: 'Câu điều kiện', slug: 'cau-dieu-kien', re: /\b(?:if|unless|provided that|as long as)\b[^,.?!]*/i },
  { key: 'relative', name: 'Mệnh đề quan hệ', slug: 'menh-de-quan-he', re: /[a-z],?\s+(?:who|whom|whose|which)\b\s+[a-z]+/i },
  { key: 'comparison', name: 'So sánh hơn / nhất', slug: 'cau-truc-cau-so-sanh-comparison', re: /\b(?:more|less)\s+[a-z]+\s+than\b|\b[a-z]+er\s+than\b|\bthe\s+(?:most|least)\s+[a-z]+|\bthe\s+[a-z]+est\b|\bas\s+[a-z]+\s+as\b/i },
  { key: 'concession', name: 'Nhượng bộ (although / despite)', slug: 'cau-truc-cau-nhuong-bo-clause-sentence-of-concession', re: /\b(?:although|even though|though|despite|in spite of|whereas|nevertheless)\b/i },
  { key: 'cause', name: 'Nguyên nhân – kết quả', slug: 'cau-truc-cau-nguyen-nhan-ket-qua', re: /\b(?:because of|because|due to|owing to|as a result|therefore|thanks to|consequently)\b/i },
  { key: 'purpose', name: 'Chỉ mục đích (in order to / so that)', slug: 'cau-truc-cau-muc-dich', re: /\b(?:in order to|so as to|so that)\b/i },
  { key: 'modal', name: 'Động từ khuyết thiếu', slug: null, re: /\b(?:should|must|might|may|could|would|ought to|have to|has to|need to)\s+(?:not\s+)?(?:have\s+)?[a-z]+/i },
  { key: 'request', name: 'Đề nghị – yêu cầu – lời mời', slug: 'cau-truc-menh-lenh-yeu-cau', re: /\b(?:would you like|would you mind|why don't (?:we|you|i)|could you|can you|let's|shall (?:i|we)|how about|do you want me to)\b/i },
  { key: 'tag', name: 'Câu hỏi đuôi', slug: 'cau-truc-cau-hoi-questions', re: /,\s*(?:isn't|aren't|wasn't|weren't|don't|doesn't|didn't|won't|haven't|hasn't|can't|couldn't|shouldn't|wouldn't|is|are|do|does|did|will|have|has|can)\s+(?:it|he|she|they|you|we|i|there)\s*\?/i },
  { key: 'wh', name: 'Câu hỏi Wh- (What / Where / When / Who / Why / How)', slug: 'cau-truc-cau-hoi-questions', re: /^(?:what|where|when|who|whom|whose|why|how|which)\b[^?]*\?/i },
  { key: 'yesno', name: 'Câu hỏi Yes / No', slug: 'cau-truc-cau-hoi-questions', re: /^(?:is|are|was|were|do|does|did|have|has|had|can|could|will|would|should|may)\b[^?]*\?/i },
  { key: 'gerund', name: 'Danh động từ sau giới từ / động từ', slug: null, re: /\b(?:for|of|about|before|after|without|by|in|on|at|enjoy|avoid|consider|suggest|recommend|finish|mind|keep|look forward to)\s+[a-z]{2,}ing\b/i },
];

const clean = (t: string) =>
  t
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/-- \(\d+\) --|-{4,}/g, '_____')
    .replace(/[’]/g, "'");
const sentencesOf = (t: string) =>
  clean(t)
    .split(/\n+|(?<=[.!?])\s+(?=["'A-Z(])/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 3 && /[a-z]/i.test(s) && !/[à-ỹđ]/i.test(s))
    // bỏ phần đọc số câu ("Question 32: …") — chỉ giữ nội dung câu hỏi
    .map((s) => s.replace(/^(?:Question|Number)\s+\d+\s*[:.]\s*/i, ''));

examStudyRouter.get(
  '/attempts/:id/study',
  handler(async (req) => {
    const at = await prisma.examAttempt.findUnique({ where: { id: String(req.params.id) }, select: { userId: true, status: true, questionOrder: true } });
    if (!at || at.userId !== me(req).id) throw notFound('Lượt làm bài');
    if (at.status === 'IN_PROGRESS') throw badRequest('Nộp bài xong mới xem được từ vựng & ngữ pháp của đề');
    const { ids, qs } = await loadOrdered(at.questionOrder as unknown as Parameters<typeof loadOrdered>[0]);
    const byId = new Map(qs.map((q) => [q.id, q]));
    const dict = await dictionary();

    // tên chủ điểm ngữ pháp của skill tag (Part 5) + trang chủ điểm
    const tagIds = [...new Set(qs.flatMap((q) => q.tagIds))];
    const tags = await prisma.skillTag.findMany({ where: { id: { in: tagIds }, skill: 'GRAMMAR' }, select: { id: true, name: true, grammarTopicTags: { select: { slug: true }, take: 1 } } });
    const tagById = new Map(tags.map((t) => [t.id, t]));

    // văn bản theo Part, mỗi passage chỉ lấy 1 lần
    const parts = new Map<ExamPart, { sentences: string[]; tagCount: Map<string, { n: number; ex: string[] }> }>();
    const seenPassage = new Set<string>();
    for (const id of ids) {
      const q = byId.get(id);
      if (!q || !/^TOEIC_P[1-7]$/.test(q.part)) continue;
      const bucket: { sentences: string[]; tagCount: Map<string, { n: number; ex: string[] }> } = parts.get(q.part) ?? { sentences: [], tagCount: new Map() };
      parts.set(q.part, bucket);
      const opts = ((q.options as { key: string; text: string }[] | null) ?? []).map((o) => o.text).filter(Boolean);
      const correct = (q.correctAnswer as { keys?: string[] } | null)?.keys?.[0];
      const correctText = (q.options as { key: string; text: string }[] | null)?.find((o) => o.key === correct)?.text;
      const texts: string[] = [];
      if (q.passage && !seenPassage.has(q.passage.id)) {
        seenPassage.add(q.passage.id);
        const c = q.passage.contentMd ?? '';
        if (c && !c.startsWith(VI_ONLY_PREFIX)) texts.push(c);
        const tr = realTranscript(q.passage.transcript);
        if (tr) texts.push(tr.replace(/^(Man|Woman|M|W|Speaker\s*\d*)\s*:\s*/gim, ''));
      }
      if (q.part === 'TOEIC_P5' && correctText) {
        // câu Part 5 điền đáp án đúng vào chỗ trống → câu hoàn chỉnh
        texts.push(q.stem.replace(/_{2,}|-{3,}|\.{4,}|…{2,}/, correctText));
      } else {
        if (q.part !== 'TOEIC_P1' && /[a-z]/i.test(q.stem) && !/[à-ỹđ]/i.test(q.stem)) texts.push(q.stem);
        if (q.part === 'TOEIC_P1' || q.part === 'TOEIC_P2') opts.forEach((o) => texts.push(o));
        else if (q.part !== 'TOEIC_P6' && correctText) texts.push(correctText);
      }
      for (const t of texts) bucket.sentences.push(...sentencesOf(t));
      if (q.part === 'TOEIC_P5') {
        const sent = correctText ? q.stem.replace(/_{2,}|-{3,}|\.{4,}|…{2,}/, correctText) : q.stem;
        for (const t of q.tagIds) {
          if (!tagById.has(t)) continue;
          const c = bucket.tagCount.get(t) ?? { n: 0, ex: [] };
          c.n++;
          if (c.ex.length < 2) c.ex.push(sent.replace(/\s+/g, ' ').trim().slice(0, 220));
          bucket.tagCount.set(t, c);
        }
      }
    }

    const order: ExamPart[] = ['TOEIC_P1', 'TOEIC_P2', 'TOEIC_P3', 'TOEIC_P4', 'TOEIC_P5', 'TOEIC_P6', 'TOEIC_P7'];
    const out = order
      .filter((p) => parts.has(p))
      .map((p) => {
        const { sentences, tagCount } = parts.get(p)!;
        const uniq = [...new Set(sentences)];
        // ---- từ vựng: chỉ từ nhiều nghĩa + từ mới; mỗi từ giữ tối đa 3 câu khác nhau trong đề (kèm từ loại đoán theo câu)
        type Found = Entry & { kind: 'multi' | 'new'; count: number; contexts: { text: string; form: string; pos?: string }[] };
        const found = new Map<string, Found>();
        const hit = (e: Entry, s: string, form: string, pos?: string) => {
          const kind = kindOf(e);
          if (!kind) return;
          let f = found.get(e.wordId);
          if (!f) found.set(e.wordId, (f = { ...e, kind, count: 0, contexts: [] }));
          f.count++;
          const norm = (t: string) => t.toLowerCase().replace(/[^a-z ]/g, '').trim();
          if (f.contexts.length < 3 && !f.contexts.some((c) => norm(c.text) === norm(s))) f.contexts.push({ text: s.replace(/\s+\d{1,3}\.?$/, '').slice(0, 260), form, pos });
        };
        for (const s of uniq) {
          const low = ` ${s.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ')} `;
          const inPhrase = new Set<string>();
          for (const ph of dict.phrases) {
            const h = ph.word.toLowerCase();
            if (low.includes(` ${h} `)) {
              hit(ph, s, ph.word);
              h.split(' ').forEach((w) => inPhrase.add(w));
            }
          }
          const toks = low.trim().split(' ');
          toks.forEach((tok, i) => {
            const w = tok.replace(/^'+|'+$/g, '').replace(/'s$/, '');
            if (w.length < 3 || STOP.has(w) || inPhrase.has(w)) return;
            for (const l of lemmas(w)) {
              if (STOP.has(l)) break;
              const e = dict.single.get(l);
              if (e) {
                hit(e, s, w, guessPos(toks[i - 1], w));
                break;
              }
            }
          });
        }
        const rank = (a: Found, b: Found) => b.count - a.count || a.word.localeCompare(b.word);
        const multi = [...found.values()].filter((f) => f.kind === 'multi').sort(rank);
        const fits = (f: Found) => {
          const ps = posSet(f.pos);
          const guessed = f.contexts.filter((c) => c.pos);
          return f.word.includes(' ') || !guessed.length || guessed.length < f.contexts.length || guessed.some((c) => ps.has(c.pos!) || (c.pos === 'v' && [...ps].some((q) => q.startsWith('v'))));
        };
        // từ mới: bỏ nếu mọi câu đều cho thấy từ loại khác nghĩa trong từ điển (bag "đóng bao" v, nhưng đề dùng danh từ)
        const fresh = [...found.values()].filter((f) => f.kind === 'new' && fits(f)).sort(rank);
        const words = [...multi.slice(0, 80), ...fresh.slice(0, 80)].map((f) => ({
          wordId: f.wordId,
          word: f.word,
          ipa: f.ipa,
          pos: f.pos,
          kind: f.kind,
          level: f.minLevel,
          count: f.count,
          senses: f.senses.map((x) => ({ pos: x.pos, meaningVi: x.meanings.join(', '), level: x.level })),
          contexts: f.contexts,
        }));
        // ---- ngữ pháp: chủ điểm câu Part 5 trước, rồi cấu trúc nhận diện trong văn bản
        const grammar: { key: string; name: string; slug: string | null; count: number; source: 'question' | 'text'; examples: { text: string; match?: string }[] }[] = [];
        for (const [t, c] of [...tagCount.entries()].sort((a, b) => b[1].n - a[1].n)) {
          const tag = tagById.get(t)!;
          grammar.push({ key: `tag-${t}`, name: tag.name, slug: tag.grammarTopicTags[0]?.slug ?? null, count: c.n, source: 'question', examples: c.ex.map((text) => ({ text })) });
        }
        for (const r of RULES) {
          const ex: { text: string; match?: string }[] = [];
          let n = 0;
          for (const s of uniq) {
            const m = r.re.exec(s);
            if (!m) continue;
            n++;
            if (ex.length < 3) ex.push({ text: s.slice(0, 240), match: m[0].trim() });
          }
          if (n) grammar.push({ key: r.key, name: r.name, slug: r.slug, count: n, source: 'text', examples: ex });
        }
        const fe = partToFe(p);
        return { part: fe, name: PART_NAME[fe] ?? fe, sentences: uniq.length, multiCount: multi.length, newCount: fresh.length, words, grammar };
      });
    return { parts: out };
  })
);
