/**
 * Nghe chép chính tả qua video YouTube — nguồn: data/real_data/others/<youtubeId>.json (108 video: BBC Learning English,
 * Listening Time, Netflix, Vietnam Today, Pocket Passport, Easy English), chép vào prisma/seed/data/youtube-dictation/*.json
 * → { id, title, youtubeId, duration, segments: [{ start, end, text, textVi }] } (giây). Danh sách kênh: _channels.json (item_152 / item_236).
 *
 * Mỗi video → passages (purpose DICTATION, exam_type NULL — không thuộc riêng kỳ thi nào):
 *   audio_url = https://www.youtube.com/watch?v=<id> (trình phát nhận ra link YouTube → nhúng IFrame player, phát từ start tới end của câu),
 *   segments [{ index, text, textVi, startMs, endMs }], content_md = "<Tên kênh> — <mô tả kênh>" (trang chép chính tả nhóm bài theo kênh).
 *   Dữ liệu gốc không ghi video thuộc kênh nào → suy ra từ tiêu đề (CHANNEL_RULES); level theo kênh / tiêu đề (B1/B2 …).
 *
 * Chạy riêng (an toàn chạy lại: bài đã có cùng tiêu đề thì bỏ qua):
 *     npx tsx prisma/seed/youtube-dictation.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CefrLevel } from '@prisma/client';
import { prisma, uuid, insertMany, log } from './lib';

type Raw = { id: string; title: string; youtubeId: string; segments: { start: number; end: number; text?: string; textVi?: string }[] };
type Channel = { id: string; label: string; description: string };
const DIR = path.join(__dirname, 'data', 'youtube-dictation');

/** Tiêu đề → kênh + cấp độ (theo thứ tự, luật đầu tiên khớp được dùng) */
const CHANNEL_RULES: { re: RegExp; channel: string; level: CefrLevel }[] = [
  { re: /English Listening Practice/i, channel: 'listening-time', level: 'B1' },
  { re: /6 Minute English/i, channel: 'bbc-learning-english', level: 'B2' },
  { re: /with Georgie/i, channel: 'bbc-learning-english', level: 'B1' },
  { re: /Easy English Conversations/i, channel: 'easy-english', level: 'A2' },
  { re: /\|\s*Netflix\s*$/i, channel: 'netflix', level: 'B2' },
  { re: /Fun Facts|Customs & Culture|Traditional Japanese culture/i, channel: 'pocket-passport', level: 'B1' },
  { re: /./, channel: 'vietnam-today', level: 'B2' },
];
const EXTRA_CHANNELS: Channel[] = [{ id: 'easy-english', label: 'Easy English', description: 'Luyện nghe hội thoại tiếng Anh đời thường, tốc độ chậm.' }];

export async function seedYoutubeDictation() {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  const channels = new Map<string, Channel>(
    [...(JSON.parse(fs.readFileSync(path.join(DIR, '_channels.json'), 'utf8')).channels as Channel[]), ...EXTRA_CHANNELS].map((c) => [c.id, c])
  );
  const have = new Set((await prisma.passage.findMany({ where: { purpose: 'DICTATION' }, select: { title: true } })).map((p) => p.title));
  const rows: any[] = [];
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && !f.startsWith('_')).sort()) {
    const d: Raw = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    if (!/^[\w-]{11}$/.test(d.youtubeId ?? '')) continue;
    const segs = d.segments.filter((s) => s.text?.trim() && s.end > s.start);
    if (!segs.length) continue;
    const title = d.title.trim().slice(0, 200);
    if (have.has(title)) continue;
    have.add(title);
    const rule = CHANNEL_RULES.find((r) => r.re.test(title))!;
    const ch = channels.get(rule.channel)!;
    const level = (title.match(/^(A1|A2|B1|B2|C1)\b/)?.[1] as CefrLevel | undefined) ?? rule.level;
    const segments = segs.map((s, index) => ({
      index,
      text: s.text!.replace(/\s+/g, ' ').trim(),
      textVi: s.textVi?.trim() || undefined,
      startMs: Math.round(s.start * 1000),
      endMs: Math.round(s.end * 1000),
    }));
    rows.push({
      id: uuid(),
      purpose: 'DICTATION',
      examType: null,
      part: null,
      level,
      title,
      contentMd: `${ch.label} — ${ch.description}`,
      transcript: segments.map((s) => s.text).join('\n'),
      segments,
      audioUrl: `https://www.youtube.com/watch?v=${d.youtubeId}`,
      isFree: true,
      status: 'PUBLISHED',
      authorId: admin?.id ?? null,
    });
  }
  await insertMany(prisma.passage, rows);
  log(`youtube dictation: thêm ${rows.length} bài`);
}

if (require.main === module) {
  seedYoutubeDictation()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
