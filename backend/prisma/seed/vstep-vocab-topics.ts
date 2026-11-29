/**
 * Từ vựng VSTEP theo 39 chủ đề (3.418 từ) — nguồn: thư mục data/real_data/vocabulary/all của dự án,
 * đã chuẩn hoá sang prisma/seed/data/vstep-topics/<slug>.json → { topic, slug, isHot, words: [{ vocabulary, typeOfWord, transcribed, viWord, sentenceSample, viSentenceSample }] }.
 *
 * - Gọi trong seed (index.ts).
 * - Chạy riêng trên CSDL đang dùng (an toàn chạy lại: chỉ thêm/cập nhật; không xoá từ hay tiến độ học):
 *     npx tsx prisma/seed/vstep-vocab-topics.ts
 * - Bộ VSTEP cũ không còn trong danh sách được ẩn (deletedAt), từ cũ không thuộc bộ mới được tách khỏi chủ đề (topicId = null) để giữ thẻ ôn SRS.
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma, cut } from './lib';

/** slug → tên tiếng Việt + icon lucide (xem frontend named-icon.tsx) */
export const VSTEP_TOPICS: Record<string, { name: string; icon: string; gradient: string }> = {
  'accidents': { name: 'Tai nạn & thương tích', icon: 'Ambulance', gradient: 'from-rose-500 to-red-600' },
  'appearance': { name: 'Ngoại hình', icon: 'Smile', gradient: 'from-pink-500 to-rose-600' },
  'art-and-culture': { name: 'Nghệ thuật & văn hoá', icon: 'Palette', gradient: 'from-fuchsia-500 to-purple-600' },
  'city': { name: 'Thành phố', icon: 'Building2', gradient: 'from-slate-500 to-slate-700' },
  'communication': { name: 'Giao tiếp', icon: 'MessageCircle', gradient: 'from-sky-500 to-cyan-600' },
  'count-and-time': { name: 'Số đếm & thời gian', icon: 'Clock', gradient: 'from-amber-500 to-orange-600' },
  'countryside': { name: 'Nông thôn', icon: 'Trees', gradient: 'from-emerald-500 to-green-700' },
  'crime-and-law': { name: 'Tội phạm & pháp luật', icon: 'Scale', gradient: 'from-slate-600 to-zinc-800' },
  'culture-and-religion': { name: 'Văn hoá & tôn giáo', icon: 'Landmark', gradient: 'from-amber-500 to-yellow-700' },
  'daily-routine-and-time-management': { name: 'Thói quen hằng ngày & quản lý thời gian', icon: 'CalendarClock', gradient: 'from-indigo-500 to-blue-600' },
  'economy-and-money': { name: 'Kinh tế & tiền bạc', icon: 'Coins', gradient: 'from-yellow-500 to-amber-600' },
  'education': { name: 'Giáo dục', icon: 'GraduationCap', gradient: 'from-indigo-500 to-blue-600' },
  'energy-and-resources': { name: 'Năng lượng & tài nguyên', icon: 'Zap', gradient: 'from-lime-500 to-green-600' },
  'entertainment-and-media': { name: 'Giải trí & truyền thông', icon: 'Tv', gradient: 'from-violet-500 to-indigo-600' },
  'environment-and-natural-world': { name: 'Môi trường & thế giới tự nhiên', icon: 'Sprout', gradient: 'from-emerald-500 to-teal-600' },
  'environment': { name: 'Môi trường', icon: 'Leaf', gradient: 'from-green-500 to-emerald-700' },
  'fashion-and-clothing': { name: 'Thời trang & quần áo', icon: 'Shirt', gradient: 'from-pink-500 to-fuchsia-600' },
  'festivals-and-traditions': { name: 'Lễ hội & truyền thống', icon: 'PartyPopper', gradient: 'from-orange-500 to-rose-500' },
  'food-and-cooking': { name: 'Ẩm thực & nấu ăn', icon: 'Utensils', gradient: 'from-orange-500 to-amber-600' },
  'food-and-nutrition': { name: 'Thực phẩm & dinh dưỡng', icon: 'Salad', gradient: 'from-lime-500 to-emerald-600' },
  'global-issues': { name: 'Vấn đề toàn cầu', icon: 'Globe', gradient: 'from-sky-500 to-blue-700' },
  'health-and-well-being': { name: 'Sức khoẻ & tinh thần', icon: 'HeartPulse', gradient: 'from-rose-500 to-pink-600' },
  'health': { name: 'Sức khoẻ', icon: 'Hospital', gradient: 'from-red-500 to-rose-600' },
  'holiday': { name: 'Kỳ nghỉ', icon: 'Sun', gradient: 'from-yellow-500 to-orange-500' },
  'house': { name: 'Nhà cửa', icon: 'House', gradient: 'from-amber-600 to-orange-700' },
  'job-and-study': { name: 'Công việc & học tập', icon: 'Briefcase', gradient: 'from-slate-500 to-indigo-600' },
  'learning-foreign-languages': { name: 'Học ngoại ngữ', icon: 'Languages', gradient: 'from-indigo-500 to-violet-600' },
  'modern-lifestyle-and-stress': { name: 'Lối sống hiện đại & căng thẳng', icon: 'Brain', gradient: 'from-purple-500 to-fuchsia-600' },
  'psychology-and-personality': { name: 'Tâm lý & tính cách', icon: 'Lightbulb', gradient: 'from-violet-500 to-purple-700' },
  'public-services': { name: 'Dịch vụ công', icon: 'Building', gradient: 'from-teal-500 to-cyan-700' },
  'shopping-and-consumerism': { name: 'Mua sắm & chủ nghĩa tiêu dùng', icon: 'ShoppingCart', gradient: 'from-teal-500 to-emerald-600' },
  'shopping': { name: 'Mua sắm', icon: 'ShoppingBag', gradient: 'from-cyan-500 to-teal-600' },
  'size-and-shape': { name: 'Kích thước & hình dạng', icon: 'Ruler', gradient: 'from-sky-500 to-indigo-600' },
  'sports-and-fitness': { name: 'Thể thao & thể hình', icon: 'Dumbbell', gradient: 'from-orange-500 to-red-600' },
  'technology': { name: 'Công nghệ', icon: 'Cpu', gradient: 'from-violet-500 to-indigo-600' },
  'tourism-and-over-tourism': { name: 'Du lịch & du lịch quá tải', icon: 'Map', gradient: 'from-cyan-500 to-sky-600' },
  'travel-and-transport': { name: 'Đi lại & giao thông', icon: 'Bus', gradient: 'from-sky-500 to-cyan-600' },
  'weather': { name: 'Thời tiết', icon: 'CloudSun', gradient: 'from-sky-400 to-blue-600' },
  'work': { name: 'Công việc', icon: 'Wrench', gradient: 'from-slate-500 to-slate-700' },
};

type Entry = { vocabulary: string; typeOfWord?: string | null; transcribed?: string | null; viWord: string; sentenceSample?: string | null; viSentenceSample?: string | null };
type TopicFile = { topic: string; slug: string; isHot: boolean; words: Entry[] };

/** "v., n." / "n/v" → "v/n" ngắn gọn, vừa cột pos (12 ký tự) */
const normPos = (p?: string | null) =>
  (p ?? '')
    .split(/[\/,]/)
    .map((s) => s.replace(/\./g, '').trim())
    .filter(Boolean)
    .join('/')
    .slice(0, 12) || 'n';

export async function applyVstepVocabTopics() {
  const dir = path.join(__dirname, 'data', 'vstep-topics');
  const files: TopicFile[] = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  // Chủ đề "hot" (hay ra trong đề) xếp trước, còn lại theo tên
  files.sort((a, b) => Number(b.isHot) - Number(a.isHot) || a.topic.localeCompare(b.topic));

  let added = 0;
  let updated = 0;
  let detached = 0;
  const keep: string[] = [];
  for (const [i, f] of files.entries()) {
    const meta = VSTEP_TOPICS[f.slug] ?? { name: f.topic, icon: 'BookOpen', gradient: 'from-indigo-500 to-blue-600' };
    const slug = `vstep-topic-${f.slug}`;
    keep.push(slug);
    const topic = await prisma.vocabTopic.upsert({
      where: { slug },
      create: { slug, name: meta.name, icon: meta.icon, themeGradient: meta.gradient, examType: 'VSTEP', isFree: true, orderIndex: 40 + i },
      update: { name: meta.name, icon: meta.icon, themeGradient: meta.gradient, examType: 'VSTEP', orderIndex: 40 + i, deletedAt: null },
    });
    const existing = new Map((await prisma.word.findMany({ where: { topicId: topic.id }, select: { id: true, headword: true, pos: true } })).map((w) => [`${w.headword}|${w.pos}`, w.id]));
    const seen = new Set<string>();
    for (const [j, e] of f.words.entries()) {
      const headword = cut(e.vocabulary.trim(), 80)!;
      const pos = normPos(e.typeOfWord);
      const key = `${headword}|${pos}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const ipa = cut(e.transcribed?.trim() || null, 80);
      const row = { ipaUk: ipa, ipaUs: ipa, meaningVi: e.viWord.trim(), exampleEn: e.sentenceSample?.trim() || null, exampleVi: e.viSentenceSample?.trim() || null, orderInTopic: j + 1 };
      const id = existing.get(key);
      if (id) {
        await prisma.word.update({ where: { id }, data: row });
        updated++;
      } else {
        await prisma.word.create({ data: { ...row, topicId: topic.id, headword, pos } });
        added++;
      }
    }
    // Từ của bộ cũ cùng slug nhưng không có trong dữ liệu mới: tách khỏi chủ đề (giữ thẻ ôn của học viên)
    const stale = [...existing.entries()].filter(([k]) => !seen.has(k)).map(([, id]) => id);
    if (stale.length) detached += (await prisma.word.updateMany({ where: { id: { in: stale } }, data: { topicId: null } })).count;
  }
  // Ẩn các bộ VSTEP cũ không còn trong dữ liệu (khôi phục được bằng deletedAt = null)
  const hidden = await prisma.vocabTopic.updateMany({ where: { slug: { startsWith: 'vstep-topic-', notIn: keep }, deletedAt: null }, data: { deletedAt: new Date() } });
  await prisma.$executeRawUnsafe(`UPDATE vocab_topics v SET words_count = (SELECT count(*) FROM words w WHERE w.topic_id = v.id) WHERE v.slug LIKE 'vstep-topic-%'`);
  return { topics: files.length, added, updated, detached, hidden: hidden.count };
}

if (require.main === module) {
  applyVstepVocabTopics()
    .then((r) => console.log(`Từ vựng VSTEP: ${r.topics} chủ đề, thêm ${r.added} từ, cập nhật ${r.updated} từ, tách ${r.detached} từ cũ, ẩn ${r.hidden} bộ cũ.`))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
