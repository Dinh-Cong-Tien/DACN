/**
 * Gắn audio + hình cho 10 đề "TEST n 2027" (import-zenlish-2027 chỉ nạp chữ).
 * Đầu vào: plan.json do z27_plan.py lập từ Data/zenlish_2027_full (audio từng câu/nhóm, ảnh trích từ PDF).
 *  - Part 1/2: questions.audio_url (+ image_url Part 1) — mapper tự tạo passage ảo cho câu.
 *  - Part 3/4 (nhóm 3 câu, có thể kèm graphic) và Part 6/7 (đoạn văn dạng ảnh): tạo passage, gắn passage_id + order_in_passage.
 * File lên kho `listening-media/<tên>` → /api/v1/static/listening/<tên>.
 * Idempotent: câu đã có passage / audio thì bỏ qua. Sao lưu trạng thái cũ vào backups/zenlish2027/.
 *
 *   npx tsx scripts/attach-zenlish-2027-media.ts <plan.json> [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient, type ExamPart } from '@prisma/client';
import { fileSize, putFile } from '../src/lib/storage';

const prisma = new PrismaClient();
const planFile = process.argv[2];
const DRY = process.argv.includes('--dry');
const URL = (name: string) => `/api/v1/static/listening/${name}`;
const TYPE: Record<string, string> = { mp3: 'audio/mpeg', jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png' };

type Plan = Record<string, { test: number; title: string; questions: Record<string, { audio?: string; image?: string }>; groups: { nos: number[]; audio: string | null; image: string | null }[]; files: Record<string, string> }>;

async function upload(name: string, file: string) {
  const key = `listening-media/${name}`;
  if ((await fileSize(key)) !== null) return false;
  const type = TYPE[name.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
  for (let i = 1; ; i++) {
    try {
      await putFile(key, fs.readFileSync(file), type);
      return true;
    } catch (e) {
      if (i >= 6) throw e; // mạng chập chờn (ECONNABORTED) → thử lại, chờ tăng dần
      await new Promise((r) => setTimeout(r, 3000 * i));
    }
  }
}

async function main() {
  if (!planFile) throw new Error('Thiếu đường dẫn plan.json');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8')) as Plan;
  const backup: unknown[] = [];
  const dir = path.resolve(__dirname, '../backups/zenlish2027');
  fs.mkdirSync(dir, { recursive: true });
  const bak = path.join(dir, `before-${Date.now()}.json`);

  for (const t of Object.values(plan).sort((a, b) => a.test - b.test)) {
    const test = await prisma.mockTest.findFirst({ where: { title: t.title, deletedAt: null }, select: { id: true } });
    if (!test) {
      console.log(`⚠ không thấy đề ${t.title}`);
      continue;
    }
    const links = await prisma.mockTestQuestion.findMany({ where: { testId: test.id }, include: { question: { select: { id: true, part: true, audioUrl: true, imageUrl: true, passageId: true } } } });
    const byNo = new Map(links.map((l) => [l.questionNo, l.question]));
    backup.push({ test: t.title, questions: links.map((l) => ({ no: l.questionNo, ...l.question })) });
    fs.writeFileSync(bak, JSON.stringify(backup)); // sao lưu trước khi ghi

    // 1) file lên kho (song song 4)
    const names = Object.entries(t.files);
    let up = 0;
    if (!DRY)
      for (let i = 0; i < names.length; i += 4)
        up += (await Promise.all(names.slice(i, i + 4).map(([n, f]) => upload(n, f)))).filter(Boolean).length;

    // 2) Part 1/2: audio + ảnh của từng câu
    let qDone = 0;
    for (const [no, m] of Object.entries(t.questions)) {
      const q = byNo.get(Number(no));
      if (!q || q.audioUrl || q.passageId) continue;
      if (!DRY) await prisma.question.update({ where: { id: q.id }, data: { audioUrl: m.audio ? URL(m.audio) : null, imageUrl: m.image ? URL(m.image) : null } });
      qDone++;
    }

    // 3) nhóm Part 3/4/6/7 → passage
    let gDone = 0;
    for (const g of t.groups) {
      const qs = g.nos.map((n) => byNo.get(n)).filter((q): q is NonNullable<typeof q> => !!q);
      if (!qs.length || qs.some((q) => q.passageId)) continue;
      if (!DRY)
        await prisma.$transaction(async (tx) => {
          const p = await tx.passage.create({
            data: {
              purpose: 'EXAM',
              examType: 'TOEIC',
              part: qs[0].part as ExamPart,
              title: `Questions ${g.nos[0]}-${g.nos[g.nos.length - 1]}`,
              audioUrl: g.audio ? URL(g.audio) : null,
              imageUrl: g.image ? URL(g.image) : null,
              status: 'PUBLISHED',
            },
          });
          for (const [i, q] of qs.entries()) await tx.question.update({ where: { id: q.id }, data: { passageId: p.id, orderInPassage: i + 1 } });
        });
      gDone++;
    }
    console.log(`${t.title}: upload ${up}/${names.length} · câu P1/P2 ${qDone} · nhóm ${gDone}/${t.groups.length}${DRY ? ' (dry)' : ''}`);
  }

}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
