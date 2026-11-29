/**
 * Nghe chép chính tả VSTEP — nguồn: data/real_data/others của dự án (115 bài có audio + phụ đề từng câu),
 * chép vào prisma/seed/data/vstep-dictation/*.json → { id, title, media.audio, segments: [{ start, end, en, vi, canSkip }] }.
 *
 * Mỗi bài → passages (purpose DICTATION, exam_type VSTEP) theo đúng định dạng bài chép chính tả đang có:
 *   segments [{ index, text, textVi, startMs, endMs }] + transcript (cả bài) + audio_url (file nghe gốc).
 *   - Câu canSkip (lời dẫn "Questions 21 to 25…") bỏ qua.
 *   - Bài theo cấp độ A1–C1: level = cấp độ trong tên; bài cắt từ đề VSTEP (listening-XX/partN): part = VSTEP_L1..L3.
 *
 * Chạy riêng (an toàn chạy lại: bài đã có cùng tiêu đề thì bỏ qua):
 *     npx tsx prisma/seed/vstep-dictation.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CefrLevel, ExamPart } from '@prisma/client';
import { prisma, uuid, insertMany, log } from './lib';

type Raw = { id: string; title: string; media: { audio: string }; duration?: number; segments: { start?: number; end?: number; en?: string; vi?: string; canSkip?: boolean }[] };
const DIR = path.join(__dirname, 'data', 'vstep-dictation');
const PART_TITLE: Record<string, string> = { VSTEP_L1: 'Part 1 · Thông báo, chỉ dẫn', VSTEP_L2: 'Part 2 · Hội thoại', VSTEP_L3: 'Part 3 · Bài giảng, bài nói' };

export async function seedVstepDictation() {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  const have = new Set((await prisma.passage.findMany({ where: { purpose: 'DICTATION', examType: 'VSTEP' }, select: { title: true } })).map((p) => p.title));
  const rows: any[] = [];
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()) {
    const d: Raw = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    const segs = d.segments.filter((s) => !s.canSkip && s.en?.trim());
    if (!segs.length || !d.media?.audio) continue;
    // listening-07/part1-3.mp3 → Part 3 của đề VSTEP; còn lại theo cấp độ trong tên (A1 … C1)
    const partNo = file.startsWith('listening-') ? d.media.audio.match(/part\d-(\d)\.mp3$/)?.[1] : undefined;
    const part = partNo ? (`VSTEP_L${partNo}` as ExamPart) : null;
    const level = (d.title.match(/^(A1|A2|B1|B2|C1)\b/)?.[1] ?? (part ? (partNo === '1' ? 'B1' : partNo === '2' ? 'B2' : 'C1') : null)) as CefrLevel | null;
    const title = part ? `VSTEP ${d.title} · ${PART_TITLE[part]}` : d.title;
    if (have.has(title)) continue;
    have.add(title);
    const segments = segs.map((s, index) => ({
      index,
      text: s.en!.trim(),
      textVi: s.vi?.trim() || undefined,
      startMs: s.start !== undefined ? Math.round(s.start * 1000) : null,
      endMs: s.end !== undefined ? Math.round(s.end * 1000) : null,
    }));
    rows.push({
      id: uuid(),
      purpose: 'DICTATION',
      examType: 'VSTEP',
      part,
      level,
      title,
      contentMd: part ? `Chép lại từng câu của ${PART_TITLE[part]} trong đề VSTEP.` : `Bài nghe trình độ ${level ?? ''} — hội thoại, bài nói đời sống.`,
      transcript: segments.map((s) => s.text).join('\n'),
      segments,
      audioUrl: d.media.audio,
      isFree: true,
      status: 'PUBLISHED',
      authorId: admin?.id ?? null,
    });
  }
  await insertMany(prisma.passage, rows);
  log(`vstep dictation: thêm ${rows.length} bài`);
}

if (require.main === module) {
  seedVstepDictation()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
