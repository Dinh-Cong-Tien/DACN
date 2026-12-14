/**
 * Chuẩn hoá kho từ vựng theo độ khó (dễ → khó) + nạp bộ "Listening: Bản đồ & chỉ đường".
 * Chạy:  npx tsx prisma/seed/vocab-order.ts          (xem trước, không ghi)
 *        npx tsx prisma/seed/vocab-order.ts --apply  (ghi CSDL; an toàn chạy lại nhiều lần)
 *
 * 1. Nạp 10 bộ Listening Map (data/listening-map-vocab.ts): upsert bộ theo slug, từ theo (bộ, headword) → giữ id, không mất thẻ SRS.
 * 2. Gán CEFR cho từ điển chung còn trống level theo data/vocab-levels.json (headword → level).
 *    Nguồn: level sẵn có của cùng từ ở bộ khác → CEFR-J Wordlist 1.5 / Octanove C1–C2 (openlanguageprofiles, CC BY-SA 4.0)
 *    → suy từ gốc / thành phần cụm từ → phân loại thủ công cho từ chuyên ngành. Không ghi đè level đã có.
 * 3. orderInTopic mỗi bộ = theo level (A1 → C2), giữ thứ tự cũ trong cùng level.
 * 4. Bộ: level = trung vị level các từ; orderIndex trong từng nhóm (TOEIC chủ đề, VSTEP chủ đề, Listening Map) theo độ khó trung bình.
 *    Từ đề thi TOEIC theo Part giữ thứ tự Part 1 → 7 (đúng trình tự đề thi).
 */
import path from 'node:path';
import type { CefrLevel } from '@prisma/client';
import { prisma, readJson } from './lib';
import { LISTENING_MAP_SETS } from './data/listening-map-vocab';

let APPLY = process.argv.includes('--apply');
const LV: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const rank = (l: CefrLevel | null | undefined) => (l ? LV.indexOf(l) : 3);
const LEVELS: Record<string, CefrLevel> = readJson(path.join(__dirname, 'data', 'vocab-levels.json'));

/** Nhóm bộ từ được xếp lại theo độ khó: [tiền tố slug, orderIndex bắt đầu] */
const GROUPS: [string, number][] = [
  ['toeic-topic-', 1],
  ['vstep-topic-', 40],
  ['listening-map-', 90],
];

async function loadListeningMap() {
  let created = 0;
  let updated = 0;
  for (const [si, set] of LISTENING_MAP_SETS.entries()) {
    const topic = APPLY
      ? await prisma.vocabTopic.upsert({
          where: { slug: set.slug },
          update: { name: set.name, icon: set.icon, deletedAt: null },
          create: { slug: set.slug, name: set.name, icon: set.icon, isFree: true, orderIndex: 90 + si, themeGradient: 'from-sky-500 to-indigo-600' },
        })
      : await prisma.vocabTopic.findUnique({ where: { slug: set.slug } });
    const existing = topic ? await prisma.word.findMany({ where: { topicId: topic.id }, select: { id: true, headword: true } }) : [];
    const byHead = new Map(existing.map((w) => [w.headword.toLowerCase(), w.id]));
    for (const [i, line] of set.words.entries()) {
      const [headword, pos, ipa, meaningVi, level, exampleEn, exampleVi] = line.split(' | ').map((s) => s.trim());
      if (!exampleVi || !LV.includes(level as CefrLevel)) throw new Error(`Dòng sai định dạng: ${line}`);
      const data = { headword, pos, ipaUk: ipa, ipaUs: null, meaningVi, exampleEn, exampleVi, level: level as CefrLevel, orderInTopic: i + 1 };
      const id = byHead.get(headword.toLowerCase());
      if (id) updated++;
      else created++;
      if (!APPLY || !topic) continue;
      if (id) await prisma.word.update({ where: { id }, data });
      else await prisma.word.create({ data: { ...data, topicId: topic.id } });
    }
  }
  console.log(`Listening Map: ${LISTENING_MAP_SETS.length} bộ · thêm ${created} từ · cập nhật ${updated} từ`);
}

async function fillLevels() {
  const words = await prisma.word.findMany({ where: { createdById: null, level: null }, select: { id: true, headword: true } });
  const byLevel = new Map<CefrLevel, string[]>();
  let missing = 0;
  for (const w of words) {
    const lv = LEVELS[w.headword.trim().toLowerCase()];
    if (!lv) { missing++; continue; }
    byLevel.set(lv, [...(byLevel.get(lv) ?? []), w.id]);
  }
  console.log(`Gán level: ${words.length - missing}/${words.length} từ`, Object.fromEntries([...byLevel].map(([k, v]) => [k, v.length])));
  if (APPLY) for (const [level, ids] of byLevel) await prisma.word.updateMany({ where: { id: { in: ids } }, data: { level } });
}

async function reorder() {
  const topics = await prisma.vocabTopic.findMany({ where: { deletedAt: null }, select: { id: true, slug: true, name: true, orderIndex: true, level: true } });
  const stats: { id: string; slug: string; name: string; avg: number; median: CefrLevel }[] = [];
  let moved = 0;
  for (const t of topics) {
    const words = await prisma.word.findMany({ where: { topicId: t.id }, select: { id: true, level: true, orderInTopic: true, headword: true } });
    if (!words.length) continue;
    // từ chưa xác định level (nếu còn) xếp sau cùng
    const sorted = [...words].sort(
      (a, b) => (a.level ? rank(a.level) : 9) - (b.level ? rank(b.level) : 9) || (a.orderInTopic ?? 9999) - (b.orderInTopic ?? 9999) || a.headword.localeCompare(b.headword)
    );
    const changes = sorted.map((w, i) => ({ id: w.id, from: w.orderInTopic, to: i + 1 })).filter((c) => c.from !== c.to);
    moved += changes.length;
    if (APPLY && changes.length)
      await prisma.$executeRaw`UPDATE words w SET order_in_topic = v.o FROM unnest(${changes.map((c) => c.id)}::uuid[], ${changes.map((c) => c.to)}::int[]) AS v(id, o) WHERE w.id = v.id`;
    const ranks = words.map((w) => rank(w.level)).sort((a, b) => a - b);
    stats.push({ id: t.id, slug: t.slug, name: t.name, avg: ranks.reduce((s, x) => s + x, 0) / ranks.length, median: LV[ranks[Math.floor(ranks.length / 2)]] });
  }
  console.log(`Thứ tự từ trong bộ: đổi vị trí ${moved} từ`);
  for (const s of stats) if (APPLY) await prisma.vocabTopic.update({ where: { id: s.id }, data: { level: s.median } });
  for (const [prefix, start] of GROUPS) {
    const g = stats.filter((s) => s.slug.startsWith(prefix)).sort((a, b) => a.avg - b.avg);
    console.log(`\n${prefix}`);
    for (const [i, s] of g.entries()) {
      console.log(`  ${String(start + i).padStart(3)} · ${s.median} · ${s.avg.toFixed(2)} · ${s.name}`);
      if (APPLY) await prisma.vocabTopic.update({ where: { id: s.id }, data: { orderIndex: start + i } });
    }
  }
  // words_count khớp số từ thật
  if (APPLY) await prisma.$executeRaw`UPDATE vocab_topics t SET words_count = (SELECT count(*) FROM words w WHERE w.topic_id = t.id) WHERE t.deleted_at IS NULL`;
}

/** Gọi trong seed (index.ts) sau khi chia bộ TOEIC / VSTEP */
export async function applyVocabOrder(apply = true) {
  APPLY = apply;
  console.log(APPLY ? '== Từ vựng: GHI CSDL ==' : '== Từ vựng: XEM TRƯỚC (thêm --apply để ghi) ==');
  await loadListeningMap();
  await fillLevels();
  await reorder();
}

if (require.main === module) {
  applyVocabOrder(process.argv.includes('--apply'))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
