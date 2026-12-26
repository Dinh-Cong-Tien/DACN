/**
 * Nghe chép chính tả TOEIC theo đề ETS — nguồn: data/real_data/others/ets-<năm>-test-<n>-part-<p>.json (50 bài),
 * chép vào prisma/seed/data/toeic-ets-dictation/*.json → { id, title, format: 'segment-audio', segments: [{ audio, en, vi, canSkip }] }.
 *
 * Mỗi câu có file nghe RIÊNG → passages (purpose DICTATION, exam_type TOEIC, part TOEIC_P1..P4):
 *   segments [{ index, text, textVi, audioUrl, startMs: null, endMs: null }], audio_url = null (không có file cả bài).
 *   - Link audio giữ nguyên CDN gốc như bài VSTEP: backend đổi sang bản tự lưu (B2, /api/v1/static/vstep/...) khi trả JSON
 *     theo bảng ánh xạ của scripts/mirror-vstep-media.ts.
 *   - Câu canSkip bỏ qua; level = cấp độ đầu tiêu đề (A2/B1/B2). isPremium bỏ qua (chép chính tả chưa có giới hạn VIP).
 *
 * Chạy riêng (an toàn chạy lại: bài đã có cùng tiêu đề thì bỏ qua):
 *     npx tsx prisma/seed/toeic-ets-dictation.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CefrLevel, ExamPart } from '@prisma/client';
import { prisma, uuid, insertMany, log } from './lib';

type Raw = { id: string; title: string; segments: { audio?: string; en?: string; vi?: string; canSkip?: boolean }[] };
const DIR = path.join(__dirname, 'data', 'toeic-ets-dictation');
const PART_TITLE: Record<string, string> = { '1': 'Mô tả tranh', '2': 'Hỏi – đáp', '3': 'Hội thoại', '4': 'Bài nói ngắn' };

export async function seedToeicEtsDictation() {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  const have = new Set((await prisma.passage.findMany({ where: { purpose: 'DICTATION', examType: 'TOEIC' }, select: { title: true } })).map((p) => p.title));
  const rows: any[] = [];
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const m = file.match(/^ets-(\d{4})-test-(\d+)-part-(\d)\.json$/);
    if (!m) continue;
    const [, year, test, partNo] = m;
    const d: Raw = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    const segs = d.segments.filter((s) => !s.canSkip && s.en?.trim() && s.audio);
    if (!segs.length) continue;
    const level = (d.title.match(/^(A1|A2|B1|B2|C1)\b/)?.[1] ?? null) as CefrLevel | null;
    const topic = d.title.replace(/^(A1|A2|B1|B2|C1)\s+/, '').trim();
    const title = `ETS ${year} Test ${test} Part ${partNo} · ${topic}`.slice(0, 200);
    if (have.has(title)) continue;
    have.add(title);
    const segments = segs.map((s, index) => ({ index, text: s.en!.trim(), textVi: s.vi?.trim() || undefined, audioUrl: s.audio, startMs: null, endMs: null }));
    rows.push({
      id: uuid(),
      purpose: 'DICTATION',
      examType: 'TOEIC',
      part: `TOEIC_P${partNo}` as ExamPart,
      level,
      title,
      contentMd: `Chép lại từng câu Part ${partNo} (${PART_TITLE[partNo]}) — đề ETS ${year}, Test ${test}.`,
      transcript: segments.map((s) => s.text).join('\n'),
      segments,
      audioUrl: null,
      isFree: true,
      status: 'PUBLISHED',
      authorId: admin?.id ?? null,
    });
  }
  await insertMany(prisma.passage, rows);
  log(`toeic ets dictation: thêm ${rows.length} bài`);
}

if (require.main === module) {
  seedToeicEtsDictation()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
