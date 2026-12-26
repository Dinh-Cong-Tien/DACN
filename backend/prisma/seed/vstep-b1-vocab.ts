/**
 * Từ vựng VSTEP B1 theo 10 chủ đề (627 từ) — nguồn: data/real_data/vocabulary/B1/*.json của dự án
 * ({ topic, level, words: [{ word, ipa, partOfSpeech, meaningVi, explanationVi, collocations, wordForms, paraphrase, exampleSentences }] }).
 * Mỗi chủ đề → vocab_topics slug "vstep-b1-<slug>" (không dùng tiền tố vstep-topic- để seed 39 chủ đề không ẩn nhầm), level B1.
 * An toàn chạy lại: từ đã có trong chủ đề (theo headword) thì bỏ qua.
 *     npx tsx prisma/seed/vstep-b1-vocab.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../../src/lib/prisma';

const DIR = path.resolve(__dirname, '../../../../data/real_data/vocabulary/B1');
const META: Record<string, { name: string; icon: string; gradient: string }> = {
  Education: { name: 'Giáo dục', icon: 'GraduationCap', gradient: 'from-indigo-500 to-blue-600' },
  Environment: { name: 'Môi trường', icon: 'Leaf', gradient: 'from-emerald-500 to-green-700' },
  Health: { name: 'Sức khoẻ', icon: 'HeartPulse', gradient: 'from-rose-500 to-pink-600' },
  Hobby: { name: 'Sở thích', icon: 'Palette', gradient: 'from-fuchsia-500 to-purple-600' },
  House: { name: 'Nhà cửa', icon: 'House', gradient: 'from-amber-500 to-orange-600' },
  'Job & Career': { name: 'Việc làm & sự nghiệp', icon: 'Briefcase', gradient: 'from-slate-500 to-slate-700' },
  Relationship: { name: 'Các mối quan hệ', icon: 'Users', gradient: 'from-pink-500 to-rose-600' },
  'Travel & Transport': { name: 'Du lịch & giao thông', icon: 'Plane', gradient: 'from-sky-500 to-cyan-600' },
  Weather: { name: 'Thời tiết', icon: 'CloudSun', gradient: 'from-sky-400 to-blue-600' },
  Work: { name: 'Công việc', icon: 'Building2', gradient: 'from-teal-500 to-emerald-600' },
};
const POS: Record<string, string> = { noun: 'n', adjective: 'adj', verb: 'v', adverb: 'adv', 'verb/noun': 'v/n', 'noun/verb': 'n/v', 'noun (uncountable)': 'n' };
const posOf = (p: string) => POS[p] ?? p.replace('adjective', 'adj').replace('adverb', 'adv').replace('noun', 'n').replace('verb', 'v').replace(' phrase', '.phr').slice(0, 12);
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

type W = { word: string; ipa?: string; partOfSpeech: string; meaningVi: string; explanationVi?: string; exampleSentences?: { sentence: string; translationVi?: string }[] };

export async function seedVstepB1Vocab() {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
  const maxOrder = (await prisma.vocabTopic.aggregate({ _max: { orderIndex: true }, where: { examType: 'VSTEP' } }))._max.orderIndex ?? 0;
  let added = 0;
  for (const [i, f] of files.entries()) {
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as { topic: string; words: W[] };
    const m = META[d.topic] ?? { name: d.topic, icon: 'BookOpen', gradient: 'from-indigo-500 to-violet-600' };
    const slug = `vstep-b1-${slugify(d.topic)}`;
    const topic = await prisma.vocabTopic.upsert({
      where: { slug },
      create: { slug, name: `${m.name} (B1)`, icon: m.icon, themeGradient: m.gradient, examType: 'VSTEP', level: 'B1', isFree: true, orderIndex: maxOrder + 1 + i },
      update: {},
    });
    const have = new Set((await prisma.word.findMany({ where: { topicId: topic.id }, select: { headword: true } })).map((w) => w.headword.toLowerCase()));
    const rows = d.words
      .filter((w) => w.word && w.meaningVi && !have.has(w.word.toLowerCase()))
      .map((w, k) => {
        const ex = w.exampleSentences?.[0];
        return {
          topicId: topic.id,
          headword: w.word.slice(0, 80),
          pos: posOf(w.partOfSpeech),
          ipaUk: w.ipa?.slice(0, 80) ?? null,
          meaningVi: w.explanationVi ? `${w.meaningVi} — ${w.explanationVi}` : w.meaningVi,
          exampleEn: ex?.sentence ?? null,
          exampleVi: ex?.translationVi ?? null,
          level: 'B1' as const,
          orderInTopic: have.size + k + 1,
        };
      });
    if (rows.length) await prisma.word.createMany({ data: rows });
    added += rows.length;
    await prisma.vocabTopic.update({ where: { id: topic.id }, data: { wordsCount: await prisma.word.count({ where: { topicId: topic.id } }) } });
    console.log(slug, '+', rows.length);
  }
  return { topics: files.length, added };
}

if (require.main === module)
  seedVstepB1Vocab()
    .then((r) => console.log(r))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
