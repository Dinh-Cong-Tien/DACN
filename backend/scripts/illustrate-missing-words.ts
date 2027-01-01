/**
 * Ảnh minh hoạ cho MỌI từ chưa có ảnh (từ trừu tượng / không tìm được ảnh chụp): Gemini chọn 1 emoji đúng nghĩa →
 * ghép emoji Twemoji (CC-BY 4.0) lên nền màu → SVG lên B2 `dict-art/<hash>.svg` → dict_entries.image_url + words.image_url
 * = `<PUBLIC_API_ORIGIN>/api/v1/static/dict-art/<hash>.svg` (link tuyệt đối — app Android / bản web nào cũng tải được). Neon chỉ lưu đường link.
 *
 *   npx tsx scripts/illustrate-missing-words.ts [--dry] [--limit 20000] [--batch 50] [--model gemini-3.1-flash-lite]
 *
 * Sao lưu id các dòng sẽ đổi vào backups/images/illustrate-*.json trước khi ghi. Chạy lại: chỉ xử lý từ còn thiếu ảnh.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { prisma } from '../src/lib/prisma';
import { geminiJson } from '../src/lib/gemini';
import { putFile } from '../src/lib/storage';

const arg = (k: string, d?: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const dry = process.argv.includes('--dry');
const limit = Number(arg('limit', '20000'));
const batch = Number(arg('batch', '50'));
const model = arg('model', process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite');
// gốc backend: mặc định link tương đối /api/... (web đi qua rewrite cùng origin; app dùng apiUrl()) — PUBLIC_API_ORIGIN để ghi tuyệt đối
const ORIGIN = (process.env.PUBLIC_API_ORIGIN || '').replace(/\/$/, '');
const TWEMOJI = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg';
const CREDIT = { provider: 'TWEMOJI', creator: 'Twemoji', license: 'CC-BY 4.0', sourceUrl: 'https://github.com/jdecked/twemoji' };
// nền gradient (đồng bộ tông màu sáng của app)
const PALETTES: [string, string][] = [
  ['#e0e7ff', '#c7d2fe'], ['#fce7f3', '#fbcfe8'], ['#dcfce7', '#bbf7d0'], ['#fef3c7', '#fde68a'],
  ['#e0f2fe', '#bae6fd'], ['#ede9fe', '#ddd6fe'], ['#ffedd5', '#fed7aa'], ['#ccfbf1', '#99f6e4'],
];

const codepoints = (e: string, keepFe0f: boolean) => [...e].map((c) => c.codePointAt(0)!.toString(16)).filter((h) => keepFe0f || h !== 'fe0f').join('-');
const emojiCache = new Map<string, { viewBox: string; inner: string } | null>();
async function twemoji(e: string) {
  if (emojiCache.has(e)) return emojiCache.get(e)!;
  let got: { viewBox: string; inner: string } | null = null;
  for (const cp of [...new Set([codepoints(e, !e.includes('\u200d') ? false : true), codepoints(e, true), codepoints(e, false)])]) {
    const r = await fetch(`${TWEMOJI}/${cp}.svg`).catch(() => null);
    if (!r?.ok) continue;
    const svg = await r.text();
    const m = svg.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/);
    if (m) got = { viewBox: m[1], inner: m[2] };
    break;
  }
  emojiCache.set(e, got);
  return got;
}

function artSvg(em: { viewBox: string; inner: string }, pal: [string, string]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient></defs><rect width="640" height="480" fill="url(#g)"/><circle cx="560" cy="70" r="120" fill="#fff" opacity=".25"/><circle cx="70" cy="430" r="150" fill="#fff" opacity=".2"/><circle cx="320" cy="240" r="150" fill="#fff" opacity=".55"/><svg x="200" y="120" width="240" height="240" viewBox="${em.viewBox}">${em.inner}</svg></svg>`;
}

async function main() {
  // mọi từ chưa có ảnh: mục từ điển + từ trong kho (kèm nghĩa để Gemini chọn emoji)
  const rows = await prisma.$queryRaw<{ w: string; meaning: string }[]>`
    WITH need AS (
      SELECT d.headword AS w, coalesce(d.data->'senses'->0->>'defEn','') || ' (' || coalesce(d.data->'senses'->0->>'defVi','') || ')' AS meaning
      FROM dict_entries d WHERE d.image_url IS NULL
        AND NOT EXISTS (SELECT 1 FROM words x WHERE lower(x.headword) = d.headword AND x.image_url IS NOT NULL)
      UNION
      SELECT DISTINCT ON (lower(w.headword)) lower(w.headword), w.meaning_vi FROM words w WHERE w.image_url IS NULL
        AND NOT EXISTS (SELECT 1 FROM dict_entries d WHERE d.headword = lower(w.headword) AND d.image_url IS NOT NULL)
    )
    SELECT DISTINCT ON (w) w, meaning FROM need ORDER BY w LIMIT ${limit}`;
  console.log(`${rows.length} từ cần ảnh minh hoạ${dry ? ' (dry)' : ''}`);
  if (dry || !rows.length) return;

  fs.mkdirSync('backups/images', { recursive: true });
  const bk = `backups/images/illustrate-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const wordIds = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM words WHERE image_url IS NULL`;
  const dictIds = await prisma.$queryRaw<{ headword: string }[]>`SELECT headword FROM dict_entries WHERE image_url IS NULL`;
  fs.writeFileSync(bk, JSON.stringify({ words: wordIds.map((r) => r.id), dict: dictIds.map((r) => r.headword) }));
  console.log(`Sao lưu → ${bk}`);

  const uploaded = new Set<string>();
  let done = 0, miss = 0, stop = false;
  const put = async (name: string, svg: string) => {
    // mạng chập chờn (B2 ETIMEDOUT) → thử lại 3 lần
    for (let t = 1; ; t++) {
      try {
        return await putFile(`dict-art/${name}`, Buffer.from(svg), 'image/svg+xml');
      } catch (err) {
        if (t >= 3) throw err;
        await new Promise((ok) => setTimeout(ok, 5000 * t));
      }
    }
  };
  const chunks = Array.from({ length: Math.ceil(rows.length / batch) }, (_, i) => rows.slice(i * batch, (i + 1) * batch));
  const total = chunks.length;
  let next = 0;
  // 1 lô = 1 lượt Gemini + tải file song song + 2 câu UPDATE gộp (unnest) — nhiều lô chạy song song
  const runChunk = async (chunk: typeof rows, no: number) => {
    let picks: { word: string; emoji: string }[];
    try {
      picks = (
        await geminiJson<{ entries: { word: string; emoji: string }[] }>({
          system: 'You pick illustration emoji for an English learners dictionary.',
          prompt: `For EACH word pick ONE single standard Unicode emoji that best and most concretely illustrates its meaning for a learner (for abstract or function words pick the emoji that best evokes the idea, e.g. "absence" → 🪑, "although" → 🤔, "accuracy" → 🎯). No flags, no letters/number/symbol keycaps, no skin-tone modifiers.\n${chunk.map((r) => `- "${r.w}": ${r.meaning}`).join('\n')}\nReturn {"entries":[{"word":"...","emoji":"..."}]}.`,
          schema: { type: 'OBJECT', properties: { entries: { type: 'ARRAY', items: { type: 'OBJECT', properties: { word: { type: 'STRING' }, emoji: { type: 'STRING' } }, required: ['word', 'emoji'] } } }, required: ['entries'] },
          model,
          temperature: 0.2,
        })
      ).data.entries;
    } catch (e) {
      console.log(`[${no}/${total}] ✗ ${(e as Error).message}`);
      if ((e as { code?: string }).code === 'QUOTA') stop = true;
      return;
    }
    const pick = new Map(picks.map((p) => [p.word.toLowerCase().trim(), p.emoji.trim()]));
    const items = await Promise.all(
      chunk.map(async (r) => {
        const e = pick.get(r.w);
        if (!e) miss++;
        const em = (e && (await twemoji(e))) || (await twemoji('📘'))!;
        const svg = artSvg(em, PALETTES[crypto.createHash('md5').update(r.w).digest()[0] % PALETTES.length]);
        return { w: r.w, svg, name: `${crypto.createHash('sha1').update(svg).digest('hex').slice(0, 16)}.svg` };
      })
    );
    const fresh = [...new Map(items.filter((x) => !uploaded.has(x.name)).map((x) => [x.name, x.svg])).entries()];
    for (let k = 0; k < fresh.length; k += 10) await Promise.all(fresh.slice(k, k + 10).map(([n, svg]) => put(n, svg)));
    fresh.forEach(([n]) => uploaded.add(n));
    const ws = items.map((x) => x.w);
    const urls = items.map((x) => `${ORIGIN}/api/v1/static/dict-art/${x.name}`);
    const credits = urls.map((url) => JSON.stringify({ url, ...CREDIT }));
    await prisma.$executeRaw`UPDATE dict_entries d SET image_url = v.u, image_credit = v.c::jsonb FROM unnest(${ws}::text[], ${urls}::text[], ${credits}::text[]) AS v(w, u, c) WHERE d.headword = v.w AND d.image_url IS NULL`;
    await prisma.$executeRaw`UPDATE words x SET image_url = v.u FROM unnest(${ws}::text[], ${urls}::text[]) AS v(w, u) WHERE lower(x.headword) = v.w AND x.image_url IS NULL`;
    done += chunk.length;
    console.log(`[${no}/${total}] ✓ ${chunk.map((r) => `${r.w}${pick.get(r.w) ?? '·'}`).join(' ')}`);
  };
  await Promise.all(
    Array.from({ length: Number(arg('concurrency', '3')) }, async () => {
      while (!stop && next < total) {
        const i = next++;
        await runChunk(chunks[i], i + 1);
      }
    })
  );
  if (stop) console.log('DỪNG (hết hạn mức Gemini)');
  console.log(`Xong: ${done} từ có ảnh minh hoạ · ${uploaded.size} file SVG · ${miss} từ Gemini không chọn (dùng 📘)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
