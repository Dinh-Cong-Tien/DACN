/**
 * Soát + chuẩn hoá toàn bộ từ vựng hệ thống (words, created_by_id IS NULL). Không thêm / xoá từ.
 *
 *   npx tsx scripts/vocab-polish.ts --backup
 *   npx tsx scripts/vocab-polish.ts --review [--limit 20000] [--batch 25] [--concurrency 3] [--model gemini-3.1-flash-lite]
 *       Gemini soát từng dòng → backups/vocab/review.jsonl (chạy lại = làm tiếp phần chưa soát)
 *   npx tsx scripts/vocab-polish.ts --verify [--model gemini-3.5-flash]
 *       model mạnh duyệt lại các sửa về từ loại / nghĩa / câu ví dụ đã có → backups/vocab/verify.jsonl
 *   npx tsx scripts/vocab-polish.ts --apply [--dry]
 *       ghi các trường model đánh dấu sai + chuẩn hoá: nhãn từ loại, nghĩa quá dài, IPA / cấp độ thống nhất theo từ
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/lib/prisma';
import { geminiJson } from '../src/lib/gemini';

const arg = (k: string, d?: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const has = (k: string) => process.argv.includes(`--${k}`);
const DIR = path.resolve(__dirname, '../backups/vocab');
const REVIEW = path.join(DIR, 'review.jsonl');
const VERIFY = path.join(DIR, 'verify.jsonl');
/** trường cần model thứ 2 duyệt (sửa nội dung đã có); IPA / hoa-thường / điền ô trống áp dụng thẳng */
const SENSITIVE = ['pos', 'meaning_vi', 'example_en', 'example_vi'] as const;
const needsVerify = (x: Fix, r: Row) => x.fixes.some((f) => (SENSITIVE as readonly string[]).includes(f) && !!String(r[f as keyof Row] ?? '').trim());
const readJsonl = <T>(file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T) : []);
fs.mkdirSync(DIR, { recursive: true });

type Row = { id: string; headword: string; pos: string; ipa_us: string | null; ipa_uk: string | null; meaning_vi: string; example_en: string | null; example_vi: string | null; level: string | null; topic: string };
type Fix = { id: string; fixes: string[]; headword: string; pos: string; ipa_us: string; ipa_uk: string; meaning_vi: string; example_en: string; example_vi: string; note: string };
const FIELDS = ['headword', 'pos', 'ipa_us', 'ipa_uk', 'meaning_vi', 'example_en', 'example_vi'] as const;

const POS_SET = 'n | v | adj | adv | prep | conj | pron | det | phr.v (phrasal verb) | phrase (idiom / collocation / multi-word expression); combined like "n/v" only when the Vietnamese meaning really covers both';

const SYSTEM = `You are a meticulous English–Vietnamese lexicographer polishing a TOEIC/VSTEP learner vocabulary list for Vietnamese students.
Rules:
- ipa_us MUST be General American (rhotic: /r/ after vowels, /oʊ/ not /əʊ/, /ɑː/ or /ɑ/ not /ɒ/, /er/ not /eə/, /ɝː/ /ɚ/ or /ɜːr/ /ər/ allowed). ipa_uk MUST be RP (non-rhotic, /əʊ/, /ɒ/, /eə/). Both wrapped in slashes, broad transcription, stress marks, no syllable dots.
- pos must be one of: ${POS_SET}. pos must match the Vietnamese meaning and the example.
- meaning_vi: short Vietnamese gloss(es) separated by ", " — keep the original wording unless it is WRONG for this pos / word, or contains an appended English/explanation paragraph (then keep only the gloss).
- example_en: a natural sentence (8–20 words, TOEIC/VSTEP context) that uses the headword in this pos/meaning. Keep the original unless empty or wrong.
- example_vi: accurate natural Vietnamese translation of example_en. Fill if empty; fix if it does not match.
- headword: only fix letter case (lowercase unless a proper noun / acronym). Never change spelling.
- Do NOT rewrite correct content. "fixes" lists exactly the fields you changed (subset of: ${FIELDS.join(', ')}); empty if the row is already correct.
Return one item per input row with ALL fields (unchanged values copied as-is).`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          fixes: { type: 'ARRAY', items: { type: 'STRING' } },
          headword: { type: 'STRING' },
          pos: { type: 'STRING' },
          ipa_us: { type: 'STRING' },
          ipa_uk: { type: 'STRING' },
          meaning_vi: { type: 'STRING' },
          example_en: { type: 'STRING' },
          example_vi: { type: 'STRING' },
          note: { type: 'STRING' },
        },
        required: ['id', 'fixes', 'headword', 'pos', 'ipa_us', 'ipa_uk', 'meaning_vi', 'example_en', 'example_vi', 'note'],
      },
    },
  },
  required: ['items'],
};

const loadRows = () =>
  prisma.$queryRaw<Row[]>`SELECT w.id, w.headword, w.pos, w.ipa_us, w.ipa_uk, w.meaning_vi, w.example_en, w.example_vi, w.level::text AS level, t.name AS topic
    FROM words w JOIN vocab_topics t ON t.id = w.topic_id WHERE w.created_by_id IS NULL ORDER BY t.exam_type, t.order_index, w.order_in_topic, w.id`;

async function backup() {
  const rows = await prisma.$queryRaw<unknown[]>`SELECT * FROM words WHERE created_by_id IS NULL`;
  const f = path.join(DIR, `words-${Date.now()}.json`);
  fs.writeFileSync(f, JSON.stringify(rows));
  console.log(`Sao lưu ${rows.length} dòng → ${f}`);
}

async function review() {
  const done = new Set(fs.existsSync(REVIEW) ? fs.readFileSync(REVIEW, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as Fix).id) : []);
  const rows = (await loadRows()).filter((r) => !done.has(r.id)).slice(0, Number(arg('limit', '20000')));
  const batch = Number(arg('batch', '25'));
  const concurrency = Number(arg('concurrency', '3'));
  const model = arg('model', 'gemini-3.1-flash-lite');
  const chunks = Array.from({ length: Math.ceil(rows.length / batch) }, (_, i) => rows.slice(i * batch, (i + 1) * batch));
  console.log(`Soát ${rows.length} dòng (đã có ${done.size}) · ${chunks.length} lô · model ${model}`);
  let next = 0, fixed = 0, quota = 0, stop = false;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (!stop && next < chunks.length) {
        const i = next++;
        const chunk = chunks[i];
        for (let attempt = 1; ; attempt++) {
          try {
            const { data } = await geminiJson<{ items: Fix[] }>({
              system: SYSTEM,
              prompt: JSON.stringify(chunk.map(({ level: _l, ...r }) => r)),
              schema: SCHEMA,
              model,
              temperature: 0,
              thinking: 'high',
              timeoutMs: 240_000,
            });
            const ids = new Set(chunk.map((r) => r.id));
            const got = data.items.filter((x) => ids.has(x.id));
            for (const x of got) fs.appendFileSync(REVIEW, JSON.stringify(x) + '\n');
            fixed += got.filter((x) => x.fixes.length).length;
            quota = 0;
            console.log(`[${i + 1}/${chunks.length}] ${got.length}/${chunk.length} dòng · sửa ${got.filter((x) => x.fixes.length).length}`);
            break;
          } catch (e) {
            const code = (e as { code?: string }).code;
            if (code === 'QUOTA') {
              if (++quota >= 6) { stop = true; console.log('Hết hạn mức Gemini — chạy lại sau'); break; }
              await new Promise((r) => setTimeout(r, 65_000));
              continue;
            }
            if (attempt >= 3) { console.log(`[${i + 1}] ✗ ${(e as Error).message}`); break; }
            await new Promise((r) => setTimeout(r, 5000 * attempt));
          }
        }
      }
    })
  );
  console.log(`Xong lượt soát: ${fixed} dòng có sửa`);
}

async function verify() {
  const rows = new Map((await loadRows()).map((r) => [r.id, r]));
  const done = new Set(readJsonl<{ id: string }>(VERIFY).map((v) => v.id));
  const todo = readJsonl<Fix>(REVIEW).filter((x) => rows.has(x.id) && !done.has(x.id) && needsVerify(x, rows.get(x.id)!));
  const model = arg('model', 'gemini-3.5-flash');
  console.log(`Duyệt ${todo.length} dòng sửa nội dung · model ${model}`);
  for (let i = 0; i < todo.length; i += 20) {
    const part = todo.slice(i, i + 20).map((x) => {
      const r = rows.get(x.id)!;
      const keys = x.fixes.filter((f) => (SENSITIVE as readonly string[]).includes(f)) as (typeof SENSITIVE)[number][];
      return { id: x.id, headword: r.headword, original: Object.fromEntries(['pos', 'meaning_vi', 'example_en', 'example_vi'].map((k) => [k, r[k as keyof Row]])), proposed: Object.fromEntries(keys.map((k) => [k, x[k]])) };
    });
    for (let attempt = 1; ; attempt++) {
      try {
        const { data } = await geminiJson<{ items: { id: string; accept: boolean; reason: string }[] }>({
          system: 'You are a senior English–Vietnamese lexicographer. Judge proposed corrections to a learner vocabulary entry.',
          prompt: `For each entry decide accept=true ONLY if the proposed values are correct AND clearly better than the original, and the entry stays consistent (pos ↔ meaning_vi ↔ example_en ↔ example_vi). If the original was already correct, or the proposal introduces an inconsistency, accept=false. reason: short Vietnamese.\n${JSON.stringify(part)}`,
          schema: { type: 'OBJECT', properties: { items: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, accept: { type: 'BOOLEAN' }, reason: { type: 'STRING' } }, required: ['id', 'accept', 'reason'] } } }, required: ['items'] },
          model,
          temperature: 0,
          timeoutMs: 180_000,
        });
        const ids = new Set(part.map((p) => p.id));
        for (const v of data.items.filter((v) => ids.has(v.id))) fs.appendFileSync(VERIFY, JSON.stringify(v) + '\n');
        console.log(`[${i / 20 + 1}/${Math.ceil(todo.length / 20)}] chấp nhận ${data.items.filter((v) => v.accept).length}/${part.length}`);
        break;
      } catch (e) {
        if ((e as { code?: string }).code === 'QUOTA') { console.log('Hết hạn mức model duyệt — chạy lại sau'); return; }
        if (attempt >= 3) { console.log(`✗ ${(e as Error).message}`); break; }
        await new Promise((r) => setTimeout(r, 5000 * attempt));
      }
    }
  }
}

// nhãn từ loại chuẩn
const POS_ORDER = ['n', 'v', 'adj', 'adv', 'prep', 'pron', 'conj', 'det'];
function normPos(p: string): string {
  const s = p.trim().toLowerCase().replace(/\s+/g, '');
  if (['phr.v', 'phrv', 'phrasalverb', 'phr.verb'].includes(s)) return 'phr.v';
  if (/phr|phrase|sentence|idiom|collocation/.test(s)) return 'phrase';
  const parts = [...new Set(s.split('/').map((x) => ({ noun: 'n', verb: 'v', adjective: 'adj', adverb: 'adv', preposition: 'prep', pronoun: 'pron', conjunction: 'conj', determiner: 'det' } as Record<string, string>)[x] ?? x))];
  if (parts.every((x) => POS_ORDER.includes(x))) return parts.sort((a, b) => POS_ORDER.indexOf(a) - POS_ORDER.indexOf(b)).join('/');
  return s;
}
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
// nghĩa dính giải thích: "vứt bỏ, xử lý — Loại bỏ một thứ…" → "vứt bỏ, xử lý"
const trimVi = (s: string) => (s.length > 80 && s.includes(' — ') ? s.split(' — ')[0] : s).trim();
const validIpa = (s: string) => /^\/[^/]{1,80}\/$/.test(s.trim()) && !/[A-Z0-9]/.test(s);

async function apply(dry: boolean) {
  const rows = new Map((await loadRows()).map((r) => [r.id, r]));
  const fixes = readJsonl<Fix>(REVIEW);
  const accepted = new Map(readJsonl<{ id: string; accept: boolean }>(VERIFY).map((v) => [v.id, v.accept]));
  const upd = new Map<string, Partial<Record<(typeof FIELDS)[number], string>>>();
  const stat: Record<string, number> = {};
  const set = (id: string, f: (typeof FIELDS)[number], v: string) => {
    const u = upd.get(id) ?? {};
    u[f] = v;
    upd.set(id, u);
    stat[f] = (stat[f] ?? 0) + 1;
  };
  // 1) sửa của Gemini — chỉ trường có trong fixes, có giá trị hợp lệ, khác bản cũ
  for (const x of fixes) {
    const r = rows.get(x.id);
    if (!r) continue;
    const okSensitive = !needsVerify(x, r) || accepted.get(x.id) === true;
    for (const f of x.fixes as (typeof FIELDS)[number][]) {
      if (!FIELDS.includes(f)) continue;
      if ((SENSITIVE as readonly string[]).includes(f) && String(r[f as keyof Row] ?? '').trim() && !okSensitive) continue;
      const v = clean(String(x[f] ?? ''));
      if (!v || v === clean(String(r[f] ?? ''))) continue;
      if ((f === 'ipa_us' || f === 'ipa_uk') && !validIpa(v)) continue;
      if (f === 'headword' && v.toLowerCase() !== r.headword.toLowerCase()) continue; // chỉ đổi hoa / thường
      if (f === 'example_en' && r.example_en && !x.fixes.includes('example_vi')) continue; // đổi câu EN thì phải dịch lại
      set(x.id, f, v);
    }
  }
  const cur = (r: Row, f: (typeof FIELDS)[number]) => upd.get(r.id)?.[f] ?? (r[f] as string | null) ?? '';
  // 2) chuẩn hoá tất định
  for (const r of rows.values()) {
    const p = normPos(cur(r, 'pos'));
    if (p !== r.pos) set(r.id, 'pos', p);
    const vi = trimVi(cur(r, 'meaning_vi'));
    if (vi !== r.meaning_vi) set(r.id, 'meaning_vi', vi);
  }
  // 3) cùng từ + cùng từ loại → 1 cách ghi IPA (bản được nhiều dòng dùng nhất sau khi sửa)
  const groups = new Map<string, Row[]>();
  for (const r of rows.values()) {
    const k = `${cur(r, 'headword').toLowerCase()}|${cur(r, 'pos')}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const mode = (vals: string[]) => [...vals.reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]?.[0];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    for (const f of ['ipa_us', 'ipa_uk'] as const) {
      // ưu tiên bản Gemini vừa sửa
      const fixedVals = g.map((r) => upd.get(r.id)?.[f]).filter(Boolean) as string[];
      const best = mode(fixedVals.length ? fixedVals : g.map((r) => cur(r, f)).filter(Boolean));
      if (best) for (const r of g) if (cur(r, f) !== best) set(r.id, f, best);
    }
  }
  // 4) cấp độ CEFR theo từ: lấy cấp xuất hiện nhiều nhất (hoà → cấp thấp hơn)
  const lv = new Map<string, Row[]>();
  for (const r of rows.values()) if (r.level) lv.set(cur(r, 'headword').toLowerCase(), [...(lv.get(cur(r, 'headword').toLowerCase()) ?? []), r]);
  const levelUpd = new Map<string, string>();
  for (const g of lv.values()) {
    const cnt = new Map<string, number>();
    g.forEach((r) => cnt.set(r.level!, (cnt.get(r.level!) ?? 0) + 1));
    if (cnt.size < 2) continue;
    const best = [...cnt].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    for (const r of g) if (r.level !== best) levelUpd.set(r.id, best);
  }
  console.log('Sẽ sửa:', { ...stat, level: levelUpd.size, rows: new Set([...upd.keys(), ...levelUpd.keys()]).size });
  if (dry) return;
  const list = [...upd.entries()];
  for (let i = 0; i < list.length; i += 500) {
    const part = list.slice(i, i + 500);
    const col = (f: (typeof FIELDS)[number]) => part.map(([, u]) => u[f] ?? null);
    await prisma.$executeRaw`
      UPDATE words w SET
        headword = coalesce(x.headword, w.headword), pos = coalesce(x.pos, w.pos),
        ipa_us = coalesce(x.ipa_us, w.ipa_us), ipa_uk = coalesce(x.ipa_uk, w.ipa_uk),
        meaning_vi = coalesce(x.meaning_vi, w.meaning_vi), example_en = coalesce(x.example_en, w.example_en),
        example_vi = coalesce(x.example_vi, w.example_vi), updated_at = now()
      FROM unnest(${part.map(([id]) => id)}::uuid[], ${col('headword')}::text[], ${col('pos')}::text[], ${col('ipa_us')}::text[], ${col('ipa_uk')}::text[],
                  ${col('meaning_vi')}::text[], ${col('example_en')}::text[], ${col('example_vi')}::text[])
        AS x(id, headword, pos, ipa_us, ipa_uk, meaning_vi, example_en, example_vi)
      WHERE w.id = x.id`;
  }
  const lvl = [...levelUpd.entries()];
  for (let i = 0; i < lvl.length; i += 1000) {
    const part = lvl.slice(i, i + 1000);
    await prisma.$executeRaw`UPDATE words w SET level = x.level::"CefrLevel", updated_at = now() FROM unnest(${part.map((p) => p[0])}::uuid[], ${part.map((p) => p[1])}::text[]) AS x(id, level) WHERE w.id = x.id`;
  }
  console.log(`Đã ghi ${list.length} dòng + ${lvl.length} cấp độ`);
}

(async () => {
  if (has('backup')) await backup();
  else if (has('review')) await review();
  else if (has('verify')) await verify();
  else if (has('apply')) await apply(has('dry'));
  else console.log('Dùng --backup | --review | --apply [--dry]');
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
