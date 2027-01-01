/**
 * Soạn sẵn từ điển HÀNG LOẠT — nhanh hơn enrich-dictionary.ts nhiều lần:
 *   - mỗi lượt Gemini soạn cả lô N từ (mặc định 6), 1 lượt rà soát cho cả lô, 1 lượt chọn ảnh cho cả lô
 *   - nhiều lô chạy song song (--concurrency), xoay vòng các key Gemini
 * Từ thông dụng (xuất hiện ở nhiều bộ từ vựng) trước; bỏ qua từ đã READY.
 *
 *   npx tsx scripts/enrich-dictionary-batch.ts [--limit 8000] [--batch 6] [--concurrency 3] [--model gemini-3.1-flash-lite] [--no-image]
 *   npx tsx scripts/enrich-dictionary-batch.ts --images-only     # chỉ bổ sung ảnh cho mục READY chưa có ảnh
 *   npx tsx scripts/enrich-dictionary-batch.ts --images-scene    # lượt 2: cảnh ảnh do Gemini viết, cho mục vẫn chưa có ảnh
 *
 * Hết hạn mức Gemini ở mọi key → dừng; chạy lại sau 15:00 giờ VN (tự tiếp tục từ chỗ dừng).
 *
 * Khi CSDL không kết nối được (vd Neon hết hạn mức) — soạn ra file, nạp sau:
 *   npx tsx scripts/enrich-dictionary-batch.ts --offline out.jsonl --wordlist words.txt [--meanings m.json]
 *     words.txt: mỗi dòng 1 từ · m.json: { headword: [{pos, meaningVi, meaningEn?}] } (nghĩa trong kho, nếu có)
 *     chạy lại: bỏ qua từ đã có trong out.jsonl
 *   npx tsx scripts/enrich-dictionary-batch.ts --import out.jsonl   # nạp vào dict_entries (bỏ qua từ đã READY)
 */
import fs from 'node:fs';
import { prisma } from '../src/lib/prisma';
import { geminiJson } from '../src/lib/gemini';
import { baseFromFree, download, freeDictionary, imageCandidates, prepareBase, saveRich, REVIEW_SYSTEM, RICH_SCHEMA, RICH_SYSTEM, type ImgCand, type Rich } from '../src/modules/catalog/dictionary';
import type { DictDetail, DictImage } from '@toeic-vstep/shared';

const arg = (k: string, d?: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const limit = Number(arg('limit', '8000'));
const batch = Number(arg('batch', '6'));
const concurrency = Number(arg('concurrency', '3'));
const model = arg('model', process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite');
const withImage = !process.argv.includes('--no-image');
const imagesOnly = process.argv.includes('--images-only');
// --images-scene: lượt 2 cho mục vẫn chưa có ảnh — Gemini viết cảnh ảnh cụ thể rồi tìm ảnh theo cảnh, chọn nới tay hơn
const imagesScene = process.argv.includes('--images-scene');
const SCENE_TRIED = 'backups/images/scene-tried.json';
// --words a,b,c: soạn lại đúng các từ này (kể cả đã READY)
const only = arg('words')?.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean);

let stop = false;
const isQuota = (e: unknown) => (e as { code?: string }).code === 'QUOTA';
const BATCH_SCHEMA = (item: object) => ({ type: 'OBJECT', properties: { entries: { type: 'ARRAY', items: item } }, required: ['entries'] });
const RICH_ITEM = { ...RICH_SCHEMA, properties: { word: { type: 'STRING' }, ...RICH_SCHEMA.properties }, required: ['word', ...RICH_SCHEMA.required] };

/**
 * Gọi Gemini. Lỗi quá tải / mạng → thử lại tối đa 3 lần.
 * 429 có 2 loại: giới hạn theo PHÚT (15 lượt/phút/key, hết sau ~1 phút) và hạn mức NGÀY. Không phân biệt được qua lỗi
 * → chờ 65s rồi thử lại; 429 liên tiếp 4 lần (≈ 4 phút, mọi key) mới coi là hết hạn mức ngày → dừng cả script.
 */
async function ask<T>(opts: Parameters<typeof geminiJson>[0]): Promise<T> {
  let quota = 0;
  for (let n = 0; ; ) {
    if (stop) throw Object.assign(new Error('Đã dừng (hết hạn mức Gemini)'), { code: 'QUOTA' });
    try {
      return (await geminiJson<T>(opts)).data;
    } catch (e) {
      if (isQuota(e)) {
        if (++quota >= 4) {
          stop = true;
          throw e;
        }
        await new Promise((r) => setTimeout(r, 65_000));
        continue;
      }
      if (++n >= 3) throw e;
      await new Promise((r) => setTimeout(r, 4000 * n));
    }
  }
}

type Prep = { term: string; base: NonNullable<Awaited<ReturnType<typeof prepareBase>>>['base']; fd: NonNullable<Awaited<ReturnType<typeof prepareBase>>>['fd'] };

const khoOf = (p: Prep) =>
  !p.base.senses.some((s) => s.defVi)
    ? '(chưa có trong kho — hãy soạn đầy đủ nghĩa tiếng Việt)'
    : p.base.senses.map((s) => `- (${s.pos}) ${s.defVi}${s.defEn ? ` | EN: ${s.defEn}` : ''}`).join('\n');
const wikOf = (p: Prep) => p.fd?.meanings.map((m) => `- (${m.pos}) ${m.defs.slice(0, 2).map((d) => d.d).join(' / ')}`).join('\n') ?? '(không có)';

async function writeBatch(items: Prep[]): Promise<Map<string, Rich>> {
  const prompt =
    `Soạn mục từ điển cho ${items.length} từ dưới đây. Trả về JSON { entries: [...] } — mỗi từ đúng 1 phần tử, trường "word" ghi đúng từ.\n` +
    `QUAN TRỌNG: soạn MỖI từ đầy đủ như khi soạn riêng 1 từ, KHÔNG rút gọn vì soạn nhiều từ: đủ các nghĩa thông dụng (từ có nhiều từ loại / nghĩa thì ghi đủ, tối đa 4), mỗi nghĩa 2 ví dụ + 1–3 patterns; usage 2–4 câu; collocations 3–6; wordFamily đủ các từ cùng họ có thật; mistakes / examTip đúng quy tắc.\n\n` +
    items.map((p, i) => `### ${i + 1}. Từ: "${p.term}"\nNghĩa trong kho OrbiLingo (đã duyệt):\n${khoOf(p)}\nĐịnh nghĩa tham khảo (Wiktionary):\n${wikOf(p)}`).join('\n\n');
  const draft = await ask<{ entries: (Rich & { word: string })[] }>({ system: RICH_SYSTEM, prompt, schema: BATCH_SCHEMA(RICH_ITEM), model, temperature: 0.3, timeoutMs: 180_000 });
  // rà soát cả lô (loại cấu trúc sai / lỗi bịa) — lỗi rà soát thì giữ bản nháp
  let final = draft.entries;
  try {
    const rv = await ask<{ entries: (Rich & { word: string })[] }>({ system: REVIEW_SYSTEM, prompt: `Soát lần lượt từng mục, trả về { entries: [...] } cùng số phần tử, giữ trường "word". Chỉ sửa / xoá chỗ SAI — giữ nguyên độ đầy đủ của các phần đúng, không rút gọn.\n\n${JSON.stringify(draft)}`, schema: BATCH_SCHEMA(RICH_ITEM), model, temperature: 0, timeoutMs: 180_000 });
    if (rv.entries.length >= draft.entries.length * 0.8) final = rv.entries;
  } catch (e) {
    if (isQuota(e)) throw e;
  }
  const out = new Map<string, Rich>();
  for (const e of final) if (e.word && e.senses?.length) out.set(e.word.toLowerCase().trim(), e);
  return out;
}

/** 1 lượt Gemini chọn ảnh cho cả lô: ảnh của từng từ được đánh số theo thứ tự, trả {word, index} (-1 = không tấm nào đạt) */
async function pickBatch(reqs: { term: string; meaning: string; cands: ImgCand[] }[], lenient = false): Promise<Map<string, DictImage>> {
  const groups: { term: string; meaning: string; files: { c: ImgCand; f: { mimeType: string; data: string } }[] }[] = [];
  for (const r of reqs) {
    const files = (await Promise.all(r.cands.slice(0, 4).map(async (c) => ({ c, f: await download(c.thumb) })))).filter((x): x is { c: ImgCand; f: { mimeType: string; data: string } } => !!x.f);
    if (files.length) groups.push({ term: r.term, meaning: r.meaning, files });
  }
  const out = new Map<string, DictImage>();
  if (!groups.length) return out;
  let n = 0;
  const legend = groups.map((g) => `- "${g.term}" (${g.meaning}): images ${n}..${(n += g.files.length) - 1}`).join('\n');
  const data = await ask<{ picks: { word: string; index: number }[] }>({
    system: 'You choose illustration photos for an English learners dictionary. Be strict.',
    prompt: `Images are numbered globally from 0 in the order given. Each word owns a range of images:\n${legend}\n\nFor EACH word pick the ONE image (global number, inside its own range) that most clearly illustrates that meaning for a learner${lenient ? " (for abstract words a photo of a typical situation that evokes the meaning is fine)" : ""}. Reject images that are unrelated${lenient ? "" : " or ambiguous"}, mainly text / logos / signs / watermarks / maps / diagrams, show recognizable celebrities or politicians, contain violence, nudity, alcohol or drugs, or are low quality. Return {"picks":[{"word":"...","index":n}]} with index -1 if none is good enough.`,
    schema: { type: 'OBJECT', properties: { picks: { type: 'ARRAY', items: { type: 'OBJECT', properties: { word: { type: 'STRING' }, index: { type: 'INTEGER' } }, required: ['word', 'index'] } } }, required: ['picks'] },
    media: groups.flatMap((g) => g.files.map((x) => x.f)),
    lowRes: true,
    model,
    temperature: 0,
    timeoutMs: 120_000,
  });
  let start = 0;
  const ranges = groups.map((g) => ({ g, start: (start += g.files.length) - g.files.length }));
  for (const p of data.picks) {
    const r = ranges.find((x) => x.g.term === p.word.toLowerCase().trim());
    const c = r && p.index >= r.start && p.index < r.start + r.g.files.length ? r.g.files[p.index - r.start].c : null;
    if (c) out.set(r!.g.term, { url: c.url, provider: c.provider, creator: c.creator, license: c.license, sourceUrl: c.sourceUrl });
  }
  return out;
}

let ok = 0;
let fail = 0;
let imgs = 0;

// --- chế độ offline: nghĩa trong kho lấy từ file, kết quả ghi JSONL thay vì dict_entries ---
const offlineOut = arg('offline');
const localMeanings: Record<string, { pos: string; meaningVi: string; meaningEn?: string }[]> = arg('meanings') ? JSON.parse(fs.readFileSync(arg('meanings')!, 'utf8')) : {};
async function prepOffline(term: string) {
  const fd = await freeDictionary(term).catch(() => null);
  const rows = localMeanings[term];
  if (rows?.length) {
    const senses = new Map<string, DictDetail['senses'][number]>();
    for (const r of rows) {
      const s = senses.get(r.pos) ?? { pos: r.pos, defEn: r.meaningEn ?? '', defVi: '', examples: [] };
      s.defVi = [...new Set([...s.defVi.split('; ').filter(Boolean), ...r.meaningVi.split(/;\s*/)])].join('; ');
      senses.set(r.pos, s);
    }
    return { base: { word: term, senses: [...senses.values()], image: null, topics: [], status: 'BASIC' } as DictDetail, fd };
  }
  if (fd?.meanings.length) return { base: baseFromFree(term, fd), fd };
  // cụm từ trong danh sách bộ từ vựng nhưng không có ở Wiktionary / file nghĩa → Gemini soạn từ đầu (khi --import, base lấy lại từ kho)
  return { base: { word: term, senses: [], image: null, topics: [], status: 'BASIC' } as DictDetail, fd: null };
}

async function runTextBatch(words: string[], tag: string) {
  const prep = offlineOut ? prepOffline : prepareBase;
  const preps = (await Promise.all(words.map(async (term) => ({ term, p: await prep(term).catch(() => null) })))).filter((x) => x.p).map((x) => ({ term: x.term, ...x.p! }));
  if (!preps.length) return;
  const rich = await writeBatch(preps);
  // ảnh: chỉ từ chưa có ảnh trong kho và minh hoạ được
  let images = new Map<string, DictImage>();
  if (withImage) {
    const need = preps.filter((p) => !p.base.image && rich.get(p.term)?.depictable && rich.get(p.term)?.imageQuery);
    const reqs = await Promise.all(need.map(async (p) => ({ term: p.term, meaning: `${rich.get(p.term)!.senses[0]?.defEn ?? ''} (${rich.get(p.term)!.senses[0]?.defVi ?? ''})`, cands: await imageCandidates(rich.get(p.term)!.imageQuery, p.term).catch(() => []) })));
    images = await pickBatch(reqs.filter((r) => r.cands.length)).catch((e) => {
      if (isQuota(e)) throw e;
      return new Map();
    });
  }
  for (const p of preps) {
    const r = rich.get(p.term);
    if (!r) {
      fail++;
      continue;
    }
    if (offlineOut) fs.appendFileSync(offlineOut, JSON.stringify({ term: p.term, rich: r, image: images.get(p.term) ?? null }) + '\n');
    else await saveRich(p.term, p.base, p.fd, r, images.get(p.term) ?? null);
    ok++;
    if (images.has(p.term)) imgs++;
  }
  console.log(`${tag} ✓ ${preps.filter((p) => rich.has(p.term)).map((p) => p.term + (images.has(p.term) ? '🖼' : '')).join(', ')}${preps.some((p) => !rich.has(p.term)) ? ` · thiếu: ${preps.filter((p) => !rich.has(p.term)).map((p) => p.term).join(', ')}` : ''}`);
}

/** chỉ ảnh: mục READY chưa có ảnh, từ trong kho cũng chưa có ảnh */
async function runImageBatch(rows: { w: string; defEn: string; defVi: string }[], tag: string) {
  const reqs = await Promise.all(rows.map(async (r) => ({ term: r.w, meaning: `${r.defEn} (${r.defVi})`, cands: await imageCandidates(`${r.w} ${r.defEn.split(' ').slice(0, 4).join(' ')}`, r.w).catch(() => []) })));
  const images = await pickBatch(reqs.filter((r) => r.cands.length));
  for (const [term, img] of images) {
    await prisma.dictEntry.update({ where: { headword: term }, data: { imageUrl: img.url, imageCredit: img as unknown as object } });
    // ảnh chụp thay ảnh minh hoạ emoji (dict-art) ở kho từ vựng
    await prisma.$executeRaw`UPDATE words SET image_url = ${img.url} WHERE lower(headword) = ${term} AND (image_url IS NULL OR image_url LIKE '%/api/v1/static/dict-art/%')`;
    imgs++;
  }
  console.log(`${tag} 🖼 ${[...images.keys()].join(', ') || '(không có ảnh đạt)'}`);
}

/** lượt 2: 1 lượt Gemini viết cảnh ảnh cho cả lô → tìm ảnh theo cảnh → chọn (nới tay); ghi từ đã thử vào SCENE_TRIED */
const sceneTried = new Set<string>(fs.existsSync(SCENE_TRIED) ? (JSON.parse(fs.readFileSync(SCENE_TRIED, 'utf8')) as string[]) : []);
async function runSceneBatch(rows: { w: string; defEn: string; defVi: string }[], tag: string) {
  const data = await ask<{ entries: { word: string; scene: string }[] }>({
    system: 'You write stock-photo search queries for an English learners dictionary.',
    prompt: `For EACH word write ONE short English photo search query (2–4 common nouns/verbs, no abstract words) describing a concrete everyday scene that a learner would associate with the meaning. Example: "abundance" → "market stall full of fruit"; "although" → "person smiling in rain".\n${rows.map((r) => `- "${r.w}": ${r.defEn} (${r.defVi})`).join('\n')}\nReturn {"entries":[{"word":"...","scene":"..."}]}.`,
    schema: BATCH_SCHEMA({ type: 'OBJECT', properties: { word: { type: 'STRING' }, scene: { type: 'STRING' } }, required: ['word', 'scene'] }),
    model,
    temperature: 0.3,
  });
  const scene = new Map(data.entries.map((e) => [e.word.toLowerCase().trim(), e.scene]));
  const reqs = await Promise.all(rows.map(async (r) => ({ term: r.w, meaning: `${r.defEn} (${r.defVi})`, cands: scene.get(r.w) ? await imageCandidates(scene.get(r.w)!, scene.get(r.w)!.toLowerCase()).catch(() => []) : [] })));
  const images = await pickBatch(reqs.filter((r) => r.cands.length), true);
  for (const [term, img] of images) {
    await prisma.$executeRaw`UPDATE dict_entries SET image_url = ${img.url}, image_credit = ${JSON.stringify(img)}::jsonb WHERE headword = ${term}`;
    await prisma.$executeRaw`UPDATE words SET image_url = ${img.url} WHERE lower(headword) = ${term} AND (image_url IS NULL OR image_url LIKE '%/api/v1/static/dict-art/%')`;
    imgs++;
  }
  for (const r of rows) sceneTried.add(r.w);
  fs.writeFileSync(SCENE_TRIED, JSON.stringify([...sceneTried]));
  console.log(`${tag} 🖼 ${[...images.keys()].join(', ') || '(không có ảnh đạt)'}`);
}

async function pool<T>(chunks: T[], fn: (c: T, tag: string) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (!stop && next < chunks.length) {
        const i = next++;
        try {
          await fn(chunks[i], `[${i + 1}/${chunks.length}]`);
        } catch (e) {
          console.log(`[${i + 1}/${chunks.length}] ✗ ${(e as Error).message}`);
          if (!isQuota(e)) fail += batch;
        }
      }
    })
  );
}

async function main() {
  const t0 = Date.now();
  const importFile = arg('import');
  if (importFile) {
    const lines = fs.readFileSync(importFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as { term: string; rich: Rich; image: DictImage | null });
    const ready = new Set((await prisma.dictEntry.findMany({ where: { status: 'READY', headword: { in: lines.map((l) => l.term) } }, select: { headword: true } })).map((r) => r.headword));
    let n = 0, skip = 0, miss = 0;
    for (const l of lines) {
      if (ready.has(l.term)) { skip++; continue; }
      const p = await prepareBase(l.term).catch(() => null);
      if (!p) { miss++; continue; }
      // kho đã có ảnh thì giữ ảnh kho (saveRich ghi ảnh truyền vào)
      await saveRich(l.term, p.base, p.fd, l.rich, p.base.image ? null : l.image);
      ready.add(l.term);
      n++;
    }
    console.log(`Nạp ${n} mục · bỏ qua ${skip} đã READY · ${miss} không dựng được base`);
    return;
  }
  if (offlineOut) {
    const done = new Set(fs.existsSync(offlineOut) ? fs.readFileSync(offlineOut, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { term: string }).term) : []);
    const list = fs.readFileSync(arg('wordlist')!, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter((w) => w && !done.has(w)).slice(0, limit);
    console.log(`[offline] Soạn ${list.length} từ (đã có ${done.size} trong file) · lô ${batch} · song song ${concurrency} · model ${model}`);
    const chunks = Array.from({ length: Math.ceil(list.length / batch) }, (_, i) => list.slice(i * batch, (i + 1) * batch));
    await pool(chunks, runTextBatch);
  } else if (imagesScene) {
    const rows = (await prisma.$queryRaw<{ w: string; defEn: string; defVi: string }[]>`
      WITH need AS (
        SELECT d.headword AS w, coalesce(d.data->'senses'->0->>'defEn','') AS "defEn", coalesce(d.data->'senses'->0->>'defVi','') AS "defVi", 0 AS pri
        FROM dict_entries d WHERE d.image_url IS NULL OR d.image_url LIKE '%/api/v1/static/dict-art/%'
        UNION ALL
        SELECT lower(w.headword), '', w.meaning_vi, 1 FROM words w WHERE w.image_url IS NULL OR w.image_url LIKE '%/api/v1/static/dict-art/%'
      )
      SELECT DISTINCT ON (w) w, "defEn", "defVi" FROM need ORDER BY w, pri`).filter((r) => !sceneTried.has(r.w)).slice(0, limit);
    console.log(`Lượt 2 (cảnh ảnh) cho ${rows.length} mục · lô ${batch} · song song ${concurrency}`);
    const chunks = Array.from({ length: Math.ceil(rows.length / batch) }, (_, i) => rows.slice(i * batch, (i + 1) * batch));
    await pool(chunks, runSceneBatch);
  } else if (imagesOnly) {
    const rows = await prisma.$queryRaw<{ w: string; defEn: string; defVi: string }[]>`
      SELECT d.headword AS w, coalesce(d.data->'senses'->0->>'defEn','') AS "defEn", coalesce(d.data->'senses'->0->>'defVi','') AS "defVi"
      FROM dict_entries d WHERE d.status = 'READY' AND (d.image_url IS NULL OR d.image_url LIKE '%/api/v1/static/dict-art/%')
        AND NOT EXISTS (SELECT 1 FROM words w WHERE lower(w.headword) = d.headword AND w.image_url IS NOT NULL AND w.image_url NOT LIKE '%/api/v1/static/dict-art/%')
        AND d.headword > ${arg('from', '')}
      ORDER BY d.headword LIMIT ${limit}`;
    console.log(`Bổ sung ảnh cho ${rows.length} mục · lô ${batch} · song song ${concurrency}`);
    const chunks = Array.from({ length: Math.ceil(rows.length / batch) }, (_, i) => rows.slice(i * batch, (i + 1) * batch));
    await pool(chunks, runImageBatch);
  } else {
    const words = await prisma.$queryRaw<{ w: string }[]>`
      SELECT lower(w.headword) AS w FROM words w
      LEFT JOIN dict_entries d ON d.headword = lower(w.headword)
      WHERE w.created_by_id IS NULL AND (d.headword IS NULL OR d.status <> 'READY') AND lower(w.headword) ~ '^[a-z][a-z'' -]*$'
      GROUP BY 1 ORDER BY count(*) DESC, length(lower(w.headword)), 1 LIMIT ${limit}`;
    console.log(`Soạn ${only?.length ?? words.length} từ · lô ${batch} · song song ${concurrency} · model ${model} · ảnh ${withImage ? 'có' : 'không'}`);
    const list = only ?? words.map((x) => x.w);
    const chunks = Array.from({ length: Math.ceil(list.length / batch) }, (_, i) => list.slice(i * batch, (i + 1) * batch));
    await pool(chunks, runTextBatch);
  }
  console.log(`${stop ? 'DỪNG (hết hạn mức Gemini). ' : ''}Xong: ${ok} từ soạn, ${imgs} ảnh, ${fail} lỗi · ${Math.round((Date.now() - t0) / 1000)}s`);
}
main().finally(() => prisma.$disconnect());
