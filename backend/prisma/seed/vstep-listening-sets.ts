/**
 * Đề luyện Nghe VSTEP riêng (Listening NN) — nguồn: data/real_data/others/listening-NN.json (dạng {tasks: [part1, part2, part3]}),
 * chép nguyên vào prisma/seed/data/vstep-listening/. Các file dạng {segments} là bài nghe chép chính tả, không phải đề → bỏ qua.
 *
 * Mỗi bộ → MockTest kind MINI (đề 1 kỹ năng), slug vstep-listening-<nn>, tags ['Tổng hợp', 'Nghe'], 35 câu / 40 phút.
 * Passage + câu hỏi dựng bằng mcqPassage() của vstep-full-tests.ts (VSTEP_L1 B1 · L2 B2 · L3 C1, SINGLE_CHOICE).
 *
 * Chống trùng (nhiều bộ dùng lại cùng một phần nghe):
 *   - bộ có đúng 3 audio giống phần Nghe của một đề đã có (vd đề 4 kỹ năng vstep-de-thi-24) → bỏ qua, đề đó đã có trên web;
 *   - phần nghe đã có passage EXAM cùng audio + cùng đề bài/đáp án và mọi câu đều PUBLISHED → nối lại câu cũ, không tạo câu trùng
 *     trong ngân hàng luyện theo Part.
 * Audio: tải về uploads/vstep-media + đẩy lên kho file (B2 khi có B2_BUCKET) + thêm vào bảng ánh xạ (.map.json và
 * assets/vstep-media-map.json) → middleware media-mirror đổi link CDN thành /api/v1/static/vstep/... như các đề đã nhập.
 * DB giữ link CDN gốc giống các passage cũ.
 *
 * Chạy lại an toàn (slug đã có thì bỏ qua):  npx tsx prisma/seed/vstep-listening-sets.ts
 *   --no-media  bỏ bước tải / đẩy audio
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ExamPart } from '@prisma/client';
import { prisma, insertMany, log, uuid } from './lib';
import { mcqPassage, PART_NAME } from './vstep-full-tests';
import { download, localName, MAP_FILE, OUT, PUBLIC } from '../../scripts/mirror-vstep-media';
import { fileSize, putFile } from '../../src/lib/storage';

type Mcq = { id: string; question: string; options: string[]; answer: number };
type Task = Record<string, any> & { id: string; questions?: Mcq[]; media?: { audio?: string } };
type ListeningSet = { id: string; title: string; timeLimit?: number; totalQuestions?: number; tasks?: Task[] };

const DIR = path.join(__dirname, 'data', 'vstep-listening');
const ASSET_MAP = path.resolve(__dirname, '../../assets/vstep-media-map.json');
const BACKUP_DIR = path.resolve(__dirname, '../../backups/vstep-listening');
const LEVEL = ['B1', 'B2', 'C1'] as const;
const PARTS: ExamPart[] = ['VSTEP_L1', 'VSTEP_L2', 'VSTEP_L3'];

/** So khớp nội dung câu hỏi (đề bài + phương án + đáp án) giữa câu mới dựng và câu trong DB */
const sig = (qs: { stem: string; options: unknown; correctAnswer: unknown }[]) => JSON.stringify(qs.map((q) => [q.stem, q.options, q.correctAnswer]));

/** Passage EXAM đã có cùng audio + cùng nội dung, mọi câu PUBLISHED → id câu theo thứ tự; không có → null */
async function reusable(audioUrl: string, part: ExamPart, want: string): Promise<string[] | null> {
  const cands = await prisma.passage.findMany({
    where: { audioUrl, part, purpose: 'EXAM', examType: 'VSTEP', status: 'PUBLISHED', deletedAt: null },
    select: { questionPassages: { where: { deletedAt: null }, orderBy: { orderInPassage: 'asc' }, select: { id: true, status: true, stem: true, options: true, correctAnswer: true } } },
  });
  for (const c of cands) {
    const qs = c.questionPassages;
    if (qs.length && qs.every((q) => q.status === 'PUBLISHED') && sig(qs) === want) return qs.map((q) => q.id);
  }
  return null;
}

/** Bộ 3 audio phần Nghe của mọi đề VSTEP đã có → slug đề */
async function existingListeningTriples() {
  const rows = await prisma.$queryRaw<{ slug: string; audios: string }[]>`
    SELECT t.slug, string_agg(DISTINCT p.part::text || '|' || p.audio_url, ',' ORDER BY p.part::text || '|' || p.audio_url) AS audios
    FROM mock_tests t JOIN mock_test_questions m ON m.test_id = t.id JOIN questions q ON q.id = m.question_id JOIN passages p ON p.id = q.passage_id
    WHERE t.exam_type = 'VSTEP' AND t.deleted_at IS NULL AND p.audio_url IS NOT NULL
    GROUP BY t.slug`;
  return new Map(rows.map((r) => [r.audios, r.slug]));
}

/** Tải audio chưa có bản tự lưu, đẩy lên kho file, ghi bảng ánh xạ CDN → /api/v1/static/vstep/... */
async function mirrorAudio(urls: string[]) {
  const map: Record<string, string> = fs.existsSync(MAP_FILE) ? JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')) : {};
  const asset: Record<string, string> = fs.existsSync(ASSET_MAP) ? JSON.parse(fs.readFileSync(ASSET_MAP, 'utf8')) : {};
  fs.mkdirSync(OUT, { recursive: true });
  let fetched = 0;
  let pushed = 0;
  const failed: string[] = [];
  for (const u of [...new Set(urls)]) {
    const name = localName(u);
    const file = path.join(OUT, name);
    try {
      if (!fs.existsSync(file)) fetched += (await download(u, file)) ? 1 : 0;
      const key = `vstep-media/${name}`;
      if ((await fileSize(key)) !== fs.statSync(file).size) {
        await putFile(key, fs.readFileSync(file), 'audio/mpeg');
        pushed++;
      }
      map[u] = asset[u] = `${PUBLIC}/${name}`;
    } catch (e) {
      failed.push(`${u} — ${(e as Error).message}`);
    }
  }
  fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 1));
  fs.writeFileSync(ASSET_MAP, JSON.stringify(asset, null, 1));
  log(`audio: ${urls.length ? new Set(urls).size : 0} file · tải mới ${fetched} · đẩy lên kho ${pushed} · lỗi ${failed.length}`);
  failed.forEach((f) => log('  LỖI', f));
}

export async function seedVstepListeningSets(opts: { media?: boolean } = {}) {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
  const authorId = admin?.id ?? null;
  const tagId = (await prisma.skillTag.findUnique({ where: { slug: 'vstep-listening' }, select: { id: true } }))?.id;
  const triples = await existingListeningTriples();
  const files = fs.readdirSync(DIR).filter((f) => /^listening-\d+\.json$/.test(f)).sort();
  const created: { slug: string; testId: string; passageIds: string[]; questionIds: string[]; reusedQuestionIds: string[] }[] = [];
  const skipped: string[] = [];
  const audios: string[] = [];

  for (const file of files) {
    const s: ListeningSet = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    const tasks = (s.tasks ?? []).filter((t) => (t.questions ?? []).length && t.media?.audio).slice(0, 3);
    if (tasks.length !== 3) {
      skipped.push(`${file}: không đủ 3 phần có câu hỏi + audio`);
      continue;
    }
    // Số bộ lấy theo tên file (listening-28.json có title nhầm "Listening 20")
    const num = file.match(/\d+/)![0];
    const slug = `vstep-listening-${num}`;
    if (await prisma.mockTest.findUnique({ where: { slug }, select: { id: true } })) {
      skipped.push(`${slug}: đã có`);
      continue;
    }
    const key = tasks.map((t, i) => `${PARTS[i]}|${t.media!.audio}`).sort().join(',');
    if (triples.has(key)) {
      skipped.push(`${slug}: trùng phần Nghe của đề ${triples.get(key)}`);
      continue;
    }

    const testId = uuid();
    const passages: any[] = [];
    const questions: any[] = [];
    const links: { testId: string; questionId: string; part: ExamPart; questionNo: number }[] = [];
    const reused: string[] = [];
    for (const [i, t] of tasks.entries()) {
      const part = PARTS[i];
      const built = mcqPassage(t, part, 'LISTENING', LEVEL[i], authorId);
      audios.push(t.media!.audio!);
      const old = await reusable(t.media!.audio!, part, sig(built.questions));
      const ids = old ?? built.questions.map((q) => q.id);
      if (old) reused.push(...old);
      else {
        passages.push(built.passage);
        questions.push(...built.questions.map((q) => ({ ...q, examType: 'VSTEP', source: 'ORIGINAL', status: 'PUBLISHED', authorId, tagIds: tagId ? [tagId] : [] })));
      }
      ids.forEach((questionId) => links.push({ testId, questionId, part, questionNo: links.length + 1 }));
    }

    await prisma.$transaction(async (tx) => {
      await tx.mockTest.create({
        data: {
          id: testId, slug, title: `VSTEP — Listening ${num}`, examType: 'VSTEP', kind: 'MINI', level: 'B1–C1', year: 2026,
          durationMin: Number(s.timeLimit) || 40, totalQuestions: links.length,
          sections: PARTS.map((p, i) => ({ part: p, title: PART_NAME[p][0], skill: 'LISTENING', order: i + 1, questions: links.filter((l) => l.part === p).length })),
          isFree: true, tags: ['Tổng hợp', 'Nghe'], status: 'PUBLISHED', authorId,
        },
      });
      await insertMany(tx.passage, passages);
      await insertMany(tx.question, questions);
      await insertMany(tx.mockTestQuestion, links);
    }, { timeout: 60_000 });
    created.push({ slug, testId, passageIds: passages.map((p) => p.id), questionIds: questions.map((q) => q.id), reusedQuestionIds: reused });
    log(`${slug}: ${links.length} câu (mới ${questions.length}, dùng lại ${reused.length}) · ${passages.length} passage mới`);
  }

  // Danh sách id đã tạo — để đối chiếu / gỡ khi cần (chỉ thêm mới, không sửa dòng cũ)
  if (created.length) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    fs.writeFileSync(path.join(BACKUP_DIR, `created-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), JSON.stringify(created, null, 1));
  }
  skipped.forEach((x) => log('bỏ qua', x));
  log(`vstep listening: tạo mới ${created.length}/${files.length} đề · ${created.reduce((a, c) => a + c.passageIds.length, 0)} passage · ${created.reduce((a, c) => a + c.questionIds.length, 0)} câu mới`);

  if (opts.media !== false) {
    // audio của mọi bộ có trong DB (kể cả bộ đã nhập từ lần chạy trước) — file đã có thì bỏ qua
    const all = await prisma.passage.findMany({ where: { audioUrl: { contains: '/vstep/audio/listening/listening-' }, purpose: 'EXAM' }, select: { audioUrl: true } });
    await mirrorAudio([...audios, ...all.map((p) => p.audioUrl!)]);
  }
}

if (require.main === module) {
  seedVstepListeningSets({ media: !process.argv.includes('--no-media') })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
