/**
 * Tạo / cập nhật các khoá học bổ sung từ prisma/seed/data/new-courses/*.ts (mỗi file export COURSE: NcCourse).
 *
 *  - Khoá, chương, bài giữ id khi chạy lại (tìm theo slug / thứ tự); bài thừa so với dữ liệu → xoá mềm.
 *  - Bài tập = câu soạn tay + câu ngân hàng (PUBLISHED, không nằm trong đề thi thử, chưa dùng ở khoá nào)
 *    + (bài video ít câu) câu sinh từ kiến thức của bài. Câu trùng với khoá khác / đề kiểm tra khác bị loại.
 *  - Video để trống cho giáo viên đăng; mỗi bài có "Kiến thức trong bài" kèm mục Kỹ năng (phương pháp học).
 *
 * Chạy:
 *   npx tsx prisma/seed/new-courses.ts --check [slug]   kiểm tra file dữ liệu (không cần CSDL ghi)
 *   npx tsx prisma/seed/new-courses.ts --dry [slug]     chạy thử, in số câu từng bài, không ghi
 *   npx tsx prisma/seed/new-courses.ts [slug]           ghi vào CSDL
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Prisma, type Question } from '@prisma/client';
import { prisma } from './lib';
import { NEW_COURSE_SLUGS } from './new-course-slugs';
import type { NcCourse, NcItem, NcLesson } from './data/new-courses/types';
import { parseKnowledgeText, type LessonKnowledge } from '../../src/modules/catalog/lesson-knowledge';
import { authoredChoice, buildExercises, poolOf, toExercises, type LessonExercise } from '../../src/modules/catalog/lesson-exercises';
import { classPrefix } from '../../src/modules/catalog/class-track';

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const DRY = args.includes('--dry');
const ONLY = args.find((a) => !a.startsWith('--'));

const DIR = path.join(__dirname, 'data', 'new-courses');
async function loadCourses(): Promise<NcCourse[]> {
  // mỗi khoá một file <slug>.ts
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.ts') && f !== 'types.ts' && (!ONLY || f === `${ONLY}.ts`));
  const out: NcCourse[] = [];
  for (const f of files) {
    // đường dẫn Windows phải đổi sang file:// (thư mục có dấu tiếng Việt)
    const m = (await import(pathToFileURL(path.join(DIR, f)).href)) as { COURSE?: NcCourse };
    if (m.COURSE) out.push(m.COURSE);
  }
  return out.filter((c) => !ONLY || c.slug === ONLY).sort((a, b) => NEW_COURSE_SLUGS.indexOf(a.slug) - NEW_COURSE_SLUGS.indexOf(b.slug));
}

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
};
const norm = (s?: string) => (s ?? '').toLowerCase().replace(/^\([a-d]\)\s*/, '').replace(/_+/g, '_').replace(/\s+/g, ' ').trim();
/** Khoá so trùng (giống course-tests.ts): nội dung câu + phương án + đoạn văn / lời đọc + media */
const keyOf = (e: LessonExercise) => [norm(e.text), [...e.options].map(norm).sort().join('|'), norm(e.passage?.content), norm(e.passage?.speak), e.passage?.audioUrl ?? '', e.passage?.imageUrl ?? ''].join('#');
const isTest = (t: string) => t === 'QUIZ' || t === 'CHECKPOINT';
const LISTEN_TYPES = new Set(['listening', 'toeic-p2']);

// ---------- kiểm tra dữ liệu ----------
function validate(c: NcCourse): string[] {
  const err: string[] = [];
  const at = (l: NcLesson, msg: string) => err.push(`${c.slug} / ${l.title}: ${msg}`);
  if (!NEW_COURSE_SLUGS.includes(c.slug)) err.push(`${c.slug}: slug chưa khai báo trong new-course-slugs.ts`);
  if (classPrefix({ slug: c.slug, track: c.track }) !== c.classPrefix) err.push(`${c.slug}: classPrefix ${c.classPrefix} chưa khai báo trong CLASS_PREFIX (class-track.ts)`);
  const titles = new Set<string>();
  const seen = new Map<string, string>();
  for (const s of c.sections) {
    if (!s.lessons.length) err.push(`${c.slug} / chương "${s.title}" không có bài`);
    for (const l of s.lessons) {
      if (titles.has(l.title)) at(l, 'trùng tên bài trong khoá');
      titles.add(l.title);
      if (l.title.length > 200) at(l, 'tên bài quá 200 ký tự');
      if (!l.summary || l.summary.length > 300) at(l, 'tóm tắt trống hoặc quá 300 ký tự');
      if (!isTest(l.type)) {
        if (!l.knowledge) at(l, 'thiếu knowledge');
        else {
          try {
            const k = parseKnowledgeText(l.knowledge);
            if (!k?.tips.length) at(l, 'knowledge thiếu mục "# Kỹ năng" (phương pháp học)');
          } catch (e) {
            at(l, `knowledge sai định dạng: ${(e as Error).message}`);
          }
        }
      }
      const n = (l.items?.length ?? 0) + (l.bank ?? []).reduce((t, b) => t + (b.source === 'P7' ? b.passages * 3 : b.count), 0);
      const want = l.type === 'CHECKPOINT' ? 15 : l.type === 'QUIZ' ? 10 : 5;
      if (n < want) at(l, `ít câu (${n} < ${want})`);
      (l.items ?? []).forEach((it, i) => {
        const type = it.type ?? l.itemType;
        const where = `câu ${i + 1}`;
        if (!type) at(l, `${where}: thiếu type`);
        if (!(it.prompt ?? l.prompt)) at(l, `${where}: thiếu prompt`);
        if (it.options.length < 3 || it.options.length > 4) at(l, `${where}: cần 3–4 phương án`);
        if (new Set(it.options.map((o) => o.trim().toLowerCase())).size !== it.options.length) at(l, `${where}: phương án trùng nhau`);
        if (it.options.some((o) => !o.trim())) at(l, `${where}: phương án trống`);
        if (!it.explain?.trim()) at(l, `${where}: thiếu giải thích`);
        if (type && LISTEN_TYPES.has(type) && !it.speak) at(l, `${where}: câu nghe thiếu speak`);
        if (!it.text && !it.passage && !it.speak) at(l, `${where}: không có nội dung câu (text / passage / speak)`);
        const key = [norm(it.text), [...it.options].map(norm).sort().join('|'), norm(it.passage?.content), norm(it.speak)].join('#');
        if (seen.has(key)) at(l, `${where}: trùng câu ở "${seen.get(key)}"`);
        seen.set(key, l.title);
      });
    }
  }
  const last = c.sections.at(-1)?.lessons.at(-1);
  if (last?.type !== 'CHECKPOINT') err.push(`${c.slug}: bài cuối khoá phải là CHECKPOINT`);
  return err;
}

// ---------- ngân hàng ----------
type Opt = { key: string; text: string };
const optsOf = (q: Question) => ((q.options as Opt[] | null) ?? []).filter((o) => o && o.key && o.text);
const keyOfQ = (q: Question) => ((q.correctAnswer as { keys?: string[]; key?: string } | null)?.keys ?? []).concat((q.correctAnswer as { key?: string } | null)?.key ?? []).filter(Boolean);
const BAD_OPT = /^\s*[-–.]?\s*$|&|\bboth\b|\ball (of )?(the )?(above|answers)|none of|answers? (is|are) correct|^\s*[a-d]\s*(and|,)\s*[a-d]\b/i;
const VI = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i;
function usable(q: Question, gap = true) {
  const o = optsOf(q);
  const k = keyOfQ(q);
  if (o.length !== 4 || k.length !== 1 || !o.some((x) => x.key === k[0])) return false;
  if (new Set(o.map((x) => x.text.trim().toLowerCase())).size !== 4 || o.some((x) => BAD_OPT.test(x.text))) return false;
  if (/^QA\b|kiểm thử/i.test(q.stem) || q.stem.length > 260) return false;
  return !gap || (/_{2,}|\.{3,}|…|-{4,}/.test(q.stem) && !VI.test(q.stem));
}
function p5ex(q: Question, toeic: boolean): LessonExercise {
  const o = optsOf(q);
  const answer = o.findIndex((x) => x.key === keyOfQ(q)[0]);
  const explain = q.explanationMd?.trim() || `Đáp án đúng: “${o[answer].text}”.${q.translationVi ? ` Dịch: ${q.translationVi}` : ''}`;
  const text = q.stem
    .replace(/\s*(?:_{2,}|\.{3,}|…+|-{4,})[_.…-]*(?:\s*(?:_{2,}|\.{3,}|…+|-{4,})[_.…-]*)*\s*/g, ' _____ ')
    .replace(/\s+([.,?!])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return toeic
    ? { id: `sgk-bank-${q.id}`, type: 'toeic-p5', prompt: 'Choose the word or phrase that best completes the sentence.', text, options: o.map((x) => `(${x.key}) ${x.text}`), answer, explain }
    : { id: `sgk-bank-${q.id}`, type: 'grammar-gap', prompt: 'Chọn đáp án đúng để hoàn thành câu', text, options: o.map((x) => x.text), answer, explain };
}
function p1ex(q: Question, no: number): LessonExercise | null {
  const o = optsOf(q);
  const k = keyOfQ(q)[0];
  if (o.length < 3 || !k || !q.imageUrl || !q.audioUrl) return null;
  const right = o.find((x) => x.key === k);
  return {
    id: `sgk-bank-${q.id}`,
    type: 'toeic-p1',
    prompt: 'Look at the picture and listen to the four statements. Choose the one that best describes the picture.',
    text: `Question ${no}`,
    options: o.map((x) => `(${x.key})`),
    answer: o.findIndex((x) => x.key === k),
    explain: `Lời thoại:\n${o.map((x) => `(${x.key}) ${x.text}`).join('\n')}\n\nĐáp án: (${k}) ${right?.text ?? ''}`,
    passage: { id: `q-${q.id}`, content: '', imageUrl: q.imageUrl, audioUrl: q.audioUrl },
  };
}

/** Câu soạn tay → LessonExercise (id cố định theo khoá + bài + nội dung) */
function fromItem(c: NcCourse, l: NcLesson, it: NcItem): LessonExercise {
  const type = (it.type ?? l.itemType)!;
  const id = `sgk-nc-${hash(`${c.slug}|${l.title}|${it.text ?? ''}|${it.options[0]}|${it.speak ?? ''}`)}`;
  const passage = it.speak
    ? { id: `nc-${hash(it.speak)}`, title: it.passage?.title ?? (type === 'toeic-p2' ? 'Question' : 'Audio'), content: it.passage?.content ?? '', speak: it.speak }
    : it.passage
      ? { id: `nc-${hash(`${it.passage.title ?? ''}|${it.passage.content}`)}`, ...(it.passage.title ? { title: it.passage.title } : {}), content: it.passage.content }
      : undefined;
  return authoredChoice(id, { type: type as LessonExercise['type'], prompt: it.prompt ?? l.prompt!, ...(it.text ? { text: it.text } : {}), options: it.options, explain: it.explain, ...(passage ? { passage } : {}) });
}

async function main() {
  const courses = await loadCourses();
  if (!courses.length) throw new Error(`Không có dữ liệu khoá trong ${DIR}${ONLY ? ` (slug ${ONLY})` : ''}`);
  const errors = courses.flatMap(validate);
  for (const c of courses) {
    const ls = c.sections.flatMap((s) => s.lessons);
    console.log(`${c.slug}: ${c.sections.length} chương, ${ls.length} bài (${ls.filter((l) => isTest(l.type)).length} kiểm tra), ${ls.reduce((t, l) => t + (l.items?.length ?? 0), 0)} câu soạn tay`);
  }
  if (errors.length) {
    console.log(`\n${errors.length} lỗi:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
    process.exitCode = 1;
    return;
  }
  if (CHECK) return console.log('Dữ liệu hợp lệ.');

  // 1) câu đã dùng ở các khoá khác (cả bài tập lẫn đề kiểm tra) + câu ngân hàng đã dùng
  const others = await prisma.lesson.findMany({ where: { deletedAt: null, section: { course: { slug: { notIn: courses.map((c) => c.slug) } } } }, select: { exercises: true, title: true } });
  const used = new Map<string, string>();
  const usedBank = new Set<string>();
  for (const l of others)
    for (const e of toExercises(l.exercises)) {
      used.set(keyOf(e), l.title);
      const m = /^sgk-bank-([0-9a-f-]{36})$/.exec(e.id);
      if (m) usedBank.add(m[1]);
    }
  const inMock = new Set((await prisma.mockTestQuestion.findMany({ select: { questionId: true } })).map((x) => x.questionId));
  const free = (q: Question) => !inMock.has(q.id) && !usedBank.has(q.id);
  const byHash = <T extends { id: string }>(xs: T[]) => xs.sort((a, b) => hash(a.id).localeCompare(hash(b.id)));

  const tagRows = await prisma.skillTag.findMany({ select: { id: true, slug: true } });
  const slugOf = new Map(tagRows.map((t) => [t.id, t.slug]));
  const p5all = byHash((await prisma.question.findMany({ where: { part: 'TOEIC_P5', status: 'PUBLISHED', deletedAt: null } })).filter((q) => free(q) && usable(q)));
  const p5ByTag = new Map<string, Question[]>();
  p5all.forEach((q) => q.tagIds.forEach((t) => p5ByTag.set(slugOf.get(t) ?? '', [...(p5ByTag.get(slugOf.get(t) ?? '') ?? []), q])));
  const p1all = byHash((await prisma.question.findMany({ where: { part: 'TOEIC_P1', status: 'PUBLISHED', deletedAt: null, imageUrl: { not: null }, audioUrl: { not: null } } })).filter(free));
  const p7q = (await prisma.question.findMany({ where: { part: 'TOEIC_P7', status: 'PUBLISHED', deletedAt: null, passageId: { not: null } }, include: { passage: true }, orderBy: { orderInPassage: 'asc' } })).filter(free);
  const p7ByPassage = new Map<string, typeof p7q>();
  p7q.forEach((q) => p7ByPassage.set(q.passageId!, [...(p7ByPassage.get(q.passageId!) ?? []), q]));
  const kindOf = (title: string) => (/^Questions \d/.test(title) ? 'business' : /^Advanced Reading/.test(title) ? 'b2' : /^(Pre-Inter|Intermediate) Reading/.test(title) ? 'b1' : null);
  const passagesOf = (kind: string) => byHash([...p7ByPassage.entries()].filter(([, qs]) => qs[0].passage && kindOf(qs[0].passage.title ?? '') === kind && qs.length >= 2 && qs.every((q) => usable(q, false))).map(([id, qs]) => ({ id, qs })));
  const taken = new Set<string>();

  // kho phương án nhiễu cho câu sinh từ kiến thức
  const allKnowledge = courses.flatMap((c) => c.sections.flatMap((s) => s.lessons.map((l) => (l.knowledge ? parseKnowledgeText(l.knowledge) : null)))).filter((k): k is LessonKnowledge => !!k);
  const pool = poolOf(allKnowledge);

  const report: string[] = [];
  for (const c of courses) {
    const toeic = c.track === 'TOEIC';
    const plan: { s: number; l: number; lesson: NcLesson; exercises: LessonExercise[]; knowledge: LessonKnowledge | null }[] = [];
    for (const [si, s] of c.sections.entries())
      for (const [li, l] of s.lessons.entries()) {
        const qs: LessonExercise[] = [];
        const own = new Set<string>();
        let dup = 0;
        const add = (e: LessonExercise | null) => {
          if (!e) return false;
          const k = keyOf(e);
          if (used.has(k) || own.has(k)) return (dup++, false);
          own.add(k);
          qs.push(e);
          return true;
        };
        (l.items ?? []).forEach((it) => add(fromItem(c, l, it)));
        let p1no = qs.filter((e) => e.type === 'toeic-p1').length;
        for (const b of l.bank ?? []) {
          if (b.source === 'P1') {
            for (const q of p1all) {
              if (qs.filter((e) => e.type === 'toeic-p1').length >= p1no + b.count) break;
              if (!taken.has(q.id) && add(p1ex(q, qs.filter((e) => e.type === 'toeic-p1').length + 1))) taken.add(q.id);
            }
            p1no = qs.filter((e) => e.type === 'toeic-p1').length;
          } else if (b.source === 'P5') {
            let n = 0;
            const cands = b.tags.flatMap((t) => p5ByTag.get(t) ?? []);
            for (const q of cands) {
              if (n >= b.count) break;
              if (!taken.has(q.id) && add(p5ex(q, toeic))) (taken.add(q.id), n++);
            }
          } else {
            let n = 0;
            for (const p of passagesOf(b.kind)) {
              if (n >= b.passages) break;
              if (taken.has(p.id)) continue;
              taken.add(p.id);
              n++;
              const ps = p.qs[0].passage!;
              const passage = { id: `p-${ps.id}`, title: (ps.title ?? '').replace(/\s+—\s+.*$/, ''), content: ps.contentMd ?? '' };
              for (const q of p.qs) {
                const o = optsOf(q);
                const answer = o.findIndex((x) => x.key === keyOfQ(q)[0]);
                add({ id: `sgk-bank-${q.id}`, type: 'reading', prompt: 'Read the text and choose the best answer.', text: q.stem, options: o.map((x) => x.text), answer, explain: q.explanationMd?.trim() || `Đáp án đúng: “${o[answer].text}”. Tìm câu trong đoạn có ý tương ứng với đáp án.`, passage });
              }
            }
          }
        }
        const knowledge = l.knowledge ? parseKnowledgeText(l.knowledge) : null;
        // bài giảng ít câu → bổ sung câu từ kiến thức của bài (từ vựng / ngữ pháp)
        if (!isTest(l.type) && knowledge && qs.length < 6)
          for (const e of buildExercises(`nc-${c.slug}-${l.title}`, knowledge, pool)) {
            if (qs.length >= 8) break;
            add({ ...e, id: `sgk-nc-k-${hash(`${c.slug}|${l.title}|${e.id}`)}` });
          }
        qs.forEach((e) => used.set(keyOf(e), `${l.title} (${c.slug})`));
        const want = l.type === 'CHECKPOINT' ? 15 : l.type === 'QUIZ' ? 10 : 5;
        report.push(`${qs.length < want ? '!' : ' '} ${c.slug.padEnd(20)} ${l.type.padEnd(10)} ${String(qs.length).padStart(2)} câu${dup ? ` (bỏ ${dup} trùng)` : ''} | ${l.title}`);
        plan.push({ s: si, l: li, lesson: l, exercises: qs, knowledge });
      }

    if (DRY) continue;
    await write(c, plan);
  }
  console.log(report.join('\n'));
  console.log(DRY ? '(chạy thử, chưa ghi)' : '(đã ghi)');
}

async function write(c: NcCourse, plan: { s: number; l: number; lesson: NcLesson; exercises: LessonExercise[]; knowledge: LessonKnowledge | null }[]) {
  const base = await prisma.course.findFirst({ where: { slug: c.track === 'TOEIC' ? 'luyen-thi-toeic' : 'luyen-thi-vstep', deletedAt: null }, select: { authorId: true, departmentId: true, examType: true } });
  const order = NEW_COURSE_SLUGS.filter((s) => s.startsWith(c.track.toLowerCase())).indexOf(c.slug) + 2;
  const lessons = plan.map((p) => p.lesson);
  const data = {
    title: c.title,
    description: c.description,
    category: 'EXAM_PREP' as const,
    examType: c.track === 'TOEIC' ? ('TOEIC' as const) : ('VSTEP' as const),
    track: c.track,
    trackGroup: c.trackGroup,
    trackOrder: order,
    level: c.level,
    coverUrl: c.coverUrl,
    isSequential: true,
    isFree: true,
    status: 'PUBLISHED' as const,
    authorId: base?.authorId ?? null,
    departmentId: base?.departmentId ?? null,
    lessonsCount: lessons.length,
    durationMin: lessons.reduce((t, l) => t + l.durationMin, 0),
  };
  await prisma.$transaction(
    async (tx) => {
      const cur = await tx.course.findFirst({ where: { slug: c.slug, deletedAt: null } });
      const course = cur ? await tx.course.update({ where: { id: cur.id }, data }) : await tx.course.create({ data: { ...data, slug: c.slug, publishedAt: new Date() } });
      const sections = await tx.courseSection.findMany({ where: { courseId: course.id } });
      for (const [si, s] of c.sections.entries()) {
        const sd = { title: s.title, partNo: si + 1, partTitle: `Chương ${si + 1} · ${s.title}` };
        const sec = sections.find((x) => x.orderIndex === si + 1);
        const row = sec ? await tx.courseSection.update({ where: { id: sec.id }, data: sd }) : await tx.courseSection.create({ data: { ...sd, courseId: course.id, orderIndex: si + 1 } });
        const existing = await tx.lesson.findMany({ where: { sectionId: row.id } });
        for (const p of plan.filter((x) => x.s === si)) {
          const l = p.lesson;
          const ld = {
            title: l.title,
            type: l.type,
            skill: l.skill ?? null,
            summary: l.summary,
            contentMd: l.contentMd ?? null,
            knowledge: p.knowledge ? (p.knowledge as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
            exercises: p.exercises.length ? (p.exercises as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
            passScorePct: isTest(l.type) ? (l.passScorePct ?? 70) : null,
            durationMin: l.durationMin,
            isFreePreview: si === 0 && p.l < 2,
            status: 'PUBLISHED' as const,
            deletedAt: null,
          };
          const ex = existing.find((x) => x.orderIndex === p.l + 1);
          if (ex) await tx.lesson.update({ where: { id: ex.id }, data: ld });
          else await tx.lesson.create({ data: { ...ld, sectionId: row.id, orderIndex: p.l + 1 } });
        }
        // bài thừa (dữ liệu bớt bài) → xoá mềm
        const n = c.sections[si].lessons.length;
        await tx.lesson.updateMany({ where: { sectionId: row.id, orderIndex: { gt: n }, deletedAt: null }, data: { deletedAt: new Date() } });
      }
      // chương thừa → xoá mềm các bài trong chương
      const extra = sections.filter((x) => x.orderIndex > c.sections.length).map((x) => x.id);
      if (extra.length) await tx.lesson.updateMany({ where: { sectionId: { in: extra }, deletedAt: null }, data: { deletedAt: new Date() } });
    },
    { timeout: 60_000 }
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
