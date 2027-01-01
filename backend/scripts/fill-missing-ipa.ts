/**
 * Bổ sung IPA còn thiếu (US / UK) cho kho từ vựng (words.ipa_us / ipa_uk) và từ điển (dict_entries.data.ipaUs / ipaUk).
 *  1) dùng lại IPA của dòng khác cùng từ (words / dict_entries)
 *  2) còn thiếu → Gemini soạn theo lô (General American + RP, dạng "/ˈæn.sər/")
 * Chỉ điền ô trống, không ghi đè IPA đã có. Sao lưu giá trị cũ vào backups/ipa/ trước khi ghi.
 *
 *   npx tsx scripts/fill-missing-ipa.ts [--dry] [--batch 60] [--concurrency 3] [--model gemini-3.5-flash]
 */
import fs from 'node:fs';
import { prisma } from '../src/lib/prisma';
import { geminiJson } from '../src/lib/gemini';

const arg = (k: string, d?: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const dry = process.argv.includes('--dry');
const batch = Number(arg('batch', '60'));
const concurrency = Number(arg('concurrency', '3'));
const model = arg('model', 'gemini-3.5-flash');
const slash = (s?: string | null) => {
  const t = (s ?? '').trim().replace(/^\[|\]$/g, '/');
  if (!t) return null;
  return t.startsWith('/') ? t : `/${t.replace(/\/$/, '')}/`;
};

async function main() {
  // mọi từ đang thiếu IPA ở ít nhất 1 giọng (kho từ vựng hoặc từ điển)
  const need = await prisma.$queryRaw<{ w: string; meaning: string }[]>`
    SELECT DISTINCT ON (w) w, meaning FROM (
      SELECT lower(headword) AS w, meaning_vi AS meaning FROM words WHERE ipa_us IS NULL OR ipa_uk IS NULL
      UNION ALL
      SELECT headword, coalesce(data->'senses'->0->>'defVi', '') FROM dict_entries
        WHERE coalesce(data->>'ipaUs', '') = '' OR coalesce(data->>'ipaUk', '') = ''
    ) x ORDER BY w`;
  // IPA đã biết của từng từ (ưu tiên kho từ vựng)
  const known = new Map<string, { us?: string; uk?: string }>();
  const kw = await prisma.$queryRaw<{ w: string; us: string | null; uk: string | null }[]>`
    SELECT lower(headword) w, max(ipa_us) us, max(ipa_uk) uk FROM words WHERE ipa_us IS NOT NULL OR ipa_uk IS NOT NULL GROUP BY 1`;
  const kd = await prisma.$queryRaw<{ w: string; us: string | null; uk: string | null }[]>`
    SELECT headword w, nullif(data->>'ipaUs', '') us, nullif(data->>'ipaUk', '') uk FROM dict_entries`;
  for (const r of [...kw, ...kd]) {
    const k = known.get(r.w) ?? {};
    known.set(r.w, { us: k.us ?? slash(r.us) ?? undefined, uk: k.uk ?? slash(r.uk) ?? undefined });
  }
  const full = new Map<string, { us: string; uk: string }>();
  const ask: typeof need = [];
  for (const n of need) {
    const k = known.get(n.w);
    if (k?.us && k?.uk) full.set(n.w, { us: k.us, uk: k.uk });
    else ask.push(n);
  }
  console.log(`${need.length} từ thiếu IPA · ${full.size} lấy lại từ dòng khác · ${ask.length} cần Gemini soạn${dry ? ' (dry)' : ''}`);
  if (dry) return;

  fs.mkdirSync('backups/ipa', { recursive: true });
  const bk = `backups/ipa/before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  fs.writeFileSync(
    bk,
    JSON.stringify({
      words: await prisma.$queryRaw`SELECT id, ipa_us, ipa_uk FROM words WHERE ipa_us IS NULL OR ipa_uk IS NULL`,
      dict: await prisma.$queryRaw`SELECT headword, data->>'ipaUs' us, data->>'ipaUk' uk FROM dict_entries WHERE coalesce(data->>'ipaUs','') = '' OR coalesce(data->>'ipaUk','') = ''`,
    })
  );
  console.log(`Sao lưu → ${bk}`);

  let saved = 0;
  const write = async (items: { w: string; us: string; uk: string }[]) => {
    if (!items.length) return;
    const ws = items.map((x) => x.w), us = items.map((x) => x.us), uk = items.map((x) => x.uk);
    await prisma.$executeRaw`UPDATE words x SET ipa_us = coalesce(x.ipa_us, v.us), ipa_uk = coalesce(x.ipa_uk, v.uk)
      FROM unnest(${ws}::text[], ${us}::text[], ${uk}::text[]) AS v(w, us, uk) WHERE lower(x.headword) = v.w AND (x.ipa_us IS NULL OR x.ipa_uk IS NULL)`;
    await prisma.$executeRaw`UPDATE dict_entries d SET data = d.data
        || jsonb_build_object('ipaUs', coalesce(nullif(d.data->>'ipaUs', ''), v.us), 'ipaUk', coalesce(nullif(d.data->>'ipaUk', ''), v.uk))
      FROM unnest(${ws}::text[], ${us}::text[], ${uk}::text[]) AS v(w, us, uk)
      WHERE d.headword = v.w AND (coalesce(d.data->>'ipaUs', '') = '' OR coalesce(d.data->>'ipaUk', '') = '')`;
    saved += items.length;
  };
  await write([...full].map(([w, v]) => ({ w, ...v })));
  console.log(`✓ ${full.size} từ dùng lại IPA có sẵn`);

  const chunks = Array.from({ length: Math.ceil(ask.length / batch) }, (_, i) => ask.slice(i * batch, (i + 1) * batch));
  let next = 0, stop = false, fail = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (!stop && next < chunks.length) {
        const no = ++next, chunk = chunks[no - 1];
        try {
          const { data } = await geminiJson<{ entries: { word: string; us: string; uk: string }[] }>({
            system: 'You are an English pronunciation lexicographer (Cambridge / Oxford style).',
            prompt: `Give the IPA transcription of EACH entry in two accents: "us" = General American, "uk" = British RP. Format exactly like "/ˈænsər/" — slashes, ˈ primary and ˌ secondary stress, no syllable dots. Multi-word entries: transcribe every word separated by spaces ("/ˈpoʊst ˌɔːfɪs/"). Symbols "~", "+ người", "sb", "sth" are placeholders: transcribe "sth" as "ˈsʌmθɪŋ", "sb" as "ˈsʌmbədi" and skip "~" / Vietnamese text. Use the meaning to choose the right pronunciation for heteronyms.\n${chunk.map((r) => `- "${r.w}" (${r.meaning})`).join('\n')}\nReturn {"entries":[{"word":"...","us":"/.../","uk":"/.../"}]} with one item per entry, word copied exactly.`,
            schema: { type: 'OBJECT', properties: { entries: { type: 'ARRAY', items: { type: 'OBJECT', properties: { word: { type: 'STRING' }, us: { type: 'STRING' }, uk: { type: 'STRING' } }, required: ['word', 'us', 'uk'] } } }, required: ['entries'] },
            model,
            temperature: 0,
          });
          const got = new Map(data.entries.map((e) => [e.word.toLowerCase().trim(), e]));
          const items = chunk
            .map((r) => {
              const g = got.get(r.w), k = known.get(r.w);
              const us = k?.us ?? slash(g?.us), uk = k?.uk ?? slash(g?.uk);
              return us && uk ? { w: r.w, us, uk } : null;
            })
            .filter((x): x is { w: string; us: string; uk: string } => !!x);
          await write(items);
          console.log(`[${no}/${chunks.length}] ✓ ${items.length}/${chunk.length} · vd ${items.slice(0, 3).map((x) => `${x.w} ${x.us}`).join(' · ')}`);
        } catch (e) {
          fail++;
          console.log(`[${no}/${chunks.length}] ✗ ${(e as Error).message}`);
          if ((e as { code?: string }).code === 'QUOTA') stop = true;
        }
      }
    })
  );
  console.log(`${stop ? 'DỪNG (hết hạn mức Gemini). ' : ''}Xong: ${saved} từ được bổ sung IPA · ${fail} lô lỗi`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
