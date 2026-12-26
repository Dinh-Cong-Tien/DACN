/**
 * 58 chuyên đề luyện tập (ngữ pháp T*, thì TH*, Viết W*, Nói S*) — nguồn: data/real_data/exams/{t,th,w,s}*.json của dự án.
 * Mỗi file: meta {code, title, level, category}, intro, summary[] (công thức), notes[], mistakes[], examSentences[], questions[40].
 *
 * - Chuyên đề trùng chủ điểm ngữ pháp đã có (MERGE) → gắn câu vào tag của chủ điểm đó + thêm mục "Ghi chú & lỗi thường gặp".
 * - Chuyên đề mới → tạo SkillTag + GrammarTopic (rules dựng từ summary / notes / mistakes / examSentences).
 * - Câu hỏi: skill GRAMMAR, part TOEIC_P5 (như ngân hàng ngữ pháp hiện có — phiên luyện theo Part chỉ lấy câu LISTENING/READING nên không lẫn):
 *     mcq → SINGLE_CHOICE · error (tìm lỗi sai A–D) → SINGLE_CHOICE · fill / rewrite / order → FILL_IN_BLANK (correctAnswer.text = các đáp án chấp nhận)
 *
 * An toàn chạy lại: câu đã có (theo taskConfig.sourceId) bỏ qua; chủ điểm đã có theo slug thì không tạo lại.
 *     npx tsx prisma/seed/vstep-topic-sets.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CefrLevel, Prisma } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';

const DIR = path.resolve(__dirname, '../../../../data/real_data/exams');

type Q = {
  id: string;
  type: 'mcq' | 'error' | 'fill' | 'rewrite' | 'order';
  sentence?: string;
  options?: string[];
  answer?: number | string;
  answers?: string[];
  cue?: string;
  instruction?: string;
  source?: string;
  starter?: string;
  chunks?: string[];
  segments?: { text: string; mark?: string }[];
  correction?: string;
  fullCorrect?: string;
  explanation?: string;
  trap?: string;
};
type TopicFile = {
  id: string;
  meta: { code: string; title: string; level: string; category: string; order?: number };
  intro: string;
  summary: { label: string; formula?: string; usage?: string; example?: string }[];
  notes: string[];
  mistakes: { wrong: string; right: string; why?: string }[];
  examSentences: { skill?: string; en: string; vi?: string }[];
  questions: Q[];
};

/** Chuyên đề → chủ điểm đã có (cùng nội dung) */
const MERGE: Record<string, string> = {
  T01: 'thi-hien-tai-don',
  T02: 'hien-tai-hoan-thanh',
  TH02: 'thi-hien-tai-tiep-dien-present-continuous',
  TH06: 'thi-qua-khu-tiep-dien-past-continuous',
  TH07: 'thi-qua-khu-hoan-thanh-past-perfect',
  TH08: 'thi-qua-khu-hoan-thanh-tiep-dien-past-perfect-continuous',
  TH09: 'thi-tuong-lai-don-future-simple',
  TH11: 'thi-tuong-lai-hoan-thanh-future-perfect',
  TH12: 'thi-tuong-lai-hoan-thanh-tiep-dien-future-perfect-continuous',
  T09: 'dai-tu-pronouns',
  T12: 'cau-truc-cau-so-sanh-comparison',
  T13: 'gioi-tu-prepositions',
  T14: 'tinh-tu-adjectives',
  T16: 'cau-truc-cau-bi-dong-passive-voice',
  T17: 'cau-truc-cau-dieu-kien-conditionals',
  T18: 'menh-de-tinh-tu',
  T19: 'cau-truc-cau-gian-tiep-reported-speech',
  T22: 'cau-truc-cau-uoc-wish',
  T26: 'tu-loai-trong-toeic-parts-of-speech',
  T27: 'cau-truc-cau-dao-ngu-inversion',
  T29: 'cau-truc-cau-song-song-parallel-structure',
  T47: 'menh-de-danh-tu',
  T49: 'cau-truc-cau-gia-dinh-subjunctive-mood',
};
const CATEGORY: Record<string, string> = {
  tense: 'Thì động từ',
  sentence: 'Cấu trúc câu',
  noun: 'Từ loại',
  verb: 'Từ loại',
  modifier: 'Từ loại',
  clause: 'Mệnh đề',
  advanced: 'Nâng cao',
  letter: 'Viết thư & bài luận',
  essay: 'Viết thư & bài luận',
  speaking: 'Nói',
};
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const levelOf = (s: string) => (LEVELS.find((l) => s.toUpperCase().startsWith(l)) ?? 'B1') as CefrLevel;
const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);
const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
/** Câu tự luận ngắn (FILL_IN_BLANK) cần bản web có ô nhập đáp án → mặc định DRAFT; deploy xong chạy lại với --publish-fill */
const PUBLISH_FILL = process.argv.includes('--publish-fill');
const fillStatus = () => (PUBLISH_FILL ? ('PUBLISHED' as const) : ('DRAFT' as const));

/** Trộn cố định theo id (thứ tự mảnh câu không lộ đáp án nhưng ổn định giữa các lần chạy) */
function shuffle<T>(arr: T[], seed: string): T[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  // tránh trùng đúng thứ tự gốc
  if (a.length > 1 && a.every((x, i) => x === arr[i])) a.push(a.shift()!);
  return a;
}

function explain(q: Q) {
  const parts = [q.explanation, q.trap ? `**Bẫy:** ${q.trap}` : '', q.correction ? `**Sửa:** ${q.correction}` : '', q.fullCorrect ? `**Câu đúng:** ${q.fullCorrect}` : ''].filter(Boolean);
  return parts.join('\n\n') || null;
}

/** Câu hỏi của chuyên đề → dữ liệu bảng questions (null = định dạng không dùng được) */
function toQuestion(q: Q, f: TopicFile, tagId: string): Prisma.QuestionCreateManyInput | null {
  const base = {
    examType: 'TOEIC' as const,
    part: 'TOEIC_P5' as const,
    skill: 'GRAMMAR' as const,
    level: levelOf(f.meta.level),
    tagIds: [tagId],
    explanationMd: explain(q),
    source: 'IMPORT',
    status: 'PUBLISHED' as const,
    taskConfig: { sourceId: q.id, topicCode: f.meta.code, kind: q.type } as Prisma.InputJsonValue,
  };
  switch (q.type) {
    case 'mcq': {
      if (!q.sentence || !q.options?.length || typeof q.answer !== 'number') return null;
      return { ...base, type: 'SINGLE_CHOICE', stem: q.sentence, options: q.options.map((t, i) => ({ key: KEYS[i], text: t })), correctAnswer: { keys: [KEYS[q.answer]] } };
    }
    case 'error': {
      const marks = (q.segments ?? []).filter((s) => s.mark);
      if (marks.length < 2 || typeof q.answer !== 'string') return null;
      const stem = `Tìm lỗi sai: ${(q.segments ?? []).map((s) => (s.mark ? `${s.text} (${s.mark})` : s.text)).join('')}`;
      return { ...base, type: 'SINGLE_CHOICE', stem, options: marks.map((s) => ({ key: s.mark!, text: s.text })), correctAnswer: { keys: [q.answer.toUpperCase()] } };
    }
    case 'fill': {
      if (!q.sentence || !q.answers?.length) return null;
      return { ...base, type: 'FILL_IN_BLANK', status: fillStatus(), stem: `Điền vào chỗ trống: ${q.sentence}${q.cue ? ` ${q.cue}` : ''}`, options: [], correctAnswer: { text: q.answers } };
    }
    case 'rewrite': {
      if (!q.source || !q.answers?.length) return null;
      const stem = `${q.instruction ?? 'Viết lại câu sao cho nghĩa không đổi.'}\n${q.source}${q.starter ? `\n→ ${q.starter} …` : ''}`;
      return { ...base, type: 'FILL_IN_BLANK', status: fillStatus(), stem, options: [], correctAnswer: { text: q.answers } };
    }
    case 'order': {
      if (!q.chunks?.length || q.chunks.length < 2) return null;
      const answer = q.chunks.join(' ').replace(/\s+([,.!?;:])/g, '$1');
      return { ...base, type: 'FILL_IN_BLANK', status: fillStatus(), stem: `Sắp xếp thành câu đúng:\n${shuffle(q.chunks, q.id).join('  /  ')}`, options: [], correctAnswer: { text: [answer] } };
    }
    default:
      return null;
  }
}

const notesRule = (f: TopicFile) => ({
  title: 'Ghi chú & lỗi thường gặp',
  detailMd: f.notes.map((n) => `- ${n}`).join('\n'),
  example: f.examSentences
    .slice(0, 3)
    .map((s) => `${s.en}${s.vi ? ` → ${s.vi}` : ''}`)
    .join(' · '),
  commonErrors: f.mistakes.map((m) => `${m.wrong} → ${m.right}${m.why ? ` (${m.why})` : ''}`),
});

function newRules(f: TopicFile) {
  const rules = f.summary.map((s) => ({
    title: s.label,
    detailMd: [s.formula ? `**Công thức:** \`${s.formula}\`` : '', s.usage ?? ''].filter(Boolean).join('\n\n'),
    example: s.example ?? '',
    commonErrors: [] as string[],
  }));
  rules.push(notesRule(f));
  return rules;
}

export async function seedVstepTopicSets() {
  const files = fs
    .readdirSync(DIR)
    .filter((n) => /^(t|th|w|s)\d+\.json$/.test(n))
    .sort();
  const have = new Set(
    (await prisma.$queryRaw<{ sid: string }[]>`SELECT task_config->>'sourceId' AS sid FROM questions WHERE task_config ? 'topicCode'`).map((r) => r.sid)
  );
  const fsBackup: unknown[] = [];
  let created = 0;
  let topicsNew = 0;
  let merged = 0;
  for (const name of files) {
    const f = JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8')) as TopicFile;
    const code = f.meta.code.toUpperCase();
    let tagId: string;
    const mergeSlug = MERGE[code];
    if (mergeSlug) {
      const t = await prisma.grammarTopic.findUnique({ where: { slug: mergeSlug } });
      if (!t?.tagId) throw new Error(`Thiếu chủ điểm ${mergeSlug} cho ${code}`);
      tagId = t.tagId;
      const rules = (t.rules ?? []) as { title: string }[];
      if (!rules.some((r) => r.title === 'Ghi chú & lỗi thường gặp')) {
        fsBackup.push({ slug: t.slug, rules: t.rules });
        await prisma.grammarTopic.update({ where: { id: t.id }, data: { rules: [...rules, notesRule(f)] as Prisma.InputJsonValue } });
      }
      merged++;
    } else {
      const slug = `chuyen-de-${code.toLowerCase()}-${slugify(f.meta.title)}`.slice(0, 120);
      let t = await prisma.grammarTopic.findUnique({ where: { slug } });
      if (!t) {
        const tag = await prisma.skillTag.upsert({
          where: { slug: `topic-${code.toLowerCase()}` },
          create: { slug: `topic-${code.toLowerCase()}`, name: f.meta.title.slice(0, 160), skill: 'GRAMMAR' },
          update: {},
        });
        t = await prisma.grammarTopic.create({
          data: {
            slug,
            title: f.meta.title.slice(0, 160),
            category: CATEGORY[f.meta.category] ?? 'Cấu trúc câu',
            level: levelOf(f.meta.level),
            summary: f.intro,
            rules: newRules(f) as Prisma.InputJsonValue,
            tagId: tag.id,
            orderIndex: 100 + (f.meta.order ?? 0) / 10,
            status: 'PUBLISHED',
          },
        });
        topicsNew++;
      }
      tagId = t.tagId!;
    }
    const rows = f.questions.filter((q) => !have.has(q.id)).map((q) => toQuestion(q, f, tagId)).filter((x): x is Prisma.QuestionCreateManyInput => !!x);
    if (rows.length) {
      await prisma.question.createMany({ data: rows });
      created += rows.length;
    }
    await prisma.$executeRaw`UPDATE skill_tags SET questions_count = (SELECT count(*) FROM questions q WHERE ${tagId}::uuid = ANY(q.tag_ids) AND q.status = 'PUBLISHED' AND q.deleted_at IS NULL) WHERE id = ${tagId}::uuid`;
    console.log(`${code.padEnd(5)} ${mergeSlug ? 'gộp → ' + mergeSlug : 'mới'} · +${rows.length} câu`);
  }
  if (fsBackup.length) {
    const dir = path.resolve(__dirname, '../../backups/grammar');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `topic-sets-rules-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`), JSON.stringify(fsBackup, null, 2));
  }
  if (PUBLISH_FILL) {
    const n = await prisma.$executeRaw`UPDATE questions SET status = 'PUBLISHED' WHERE status = 'DRAFT' AND type = 'FILL_IN_BLANK' AND task_config ? 'topicCode' AND deleted_at IS NULL`;
    console.log('published fill', n);
    await prisma.$executeRaw`UPDATE skill_tags t SET questions_count = (SELECT count(*) FROM questions q WHERE t.id = ANY(q.tag_ids) AND q.status = 'PUBLISHED' AND q.deleted_at IS NULL) WHERE t.id IN (SELECT DISTINCT unnest(tag_ids) FROM questions WHERE task_config ? 'topicCode')`;
  }
  console.log({ files: files.length, topicsNew, merged, created });
}

if (require.main === module)
  seedVstepTopicSets()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
