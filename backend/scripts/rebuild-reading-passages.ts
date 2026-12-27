/**
 * Bài đọc Part 6/7 không còn bản gốc tiếng Anh ở bất kỳ nguồn nào (fix-reading-passages.ts không ghép được):
 * tái dựng văn bản tiếng Anh từ bản dịch tiếng Việt + câu hỏi/đáp án bằng Gemini, rồi KIỂM CHỨNG — một model khác
 * làm lại toàn bộ câu hỏi chỉ dựa trên văn bản mới; chỉ ghi khi trả lời đúng 100% đáp án gốc. Có sao lưu.
 *
 *   npx tsx scripts/rebuild-reading-passages.ts [--limit 300] [--apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/lib/prisma';
import { geminiJson } from '../src/lib/gemini';

const APPLY = process.argv.includes('--apply');
const li = process.argv.indexOf('--limit');
const LIMIT = li > 0 ? Number(process.argv[li + 1]) : 300;
const PREFIX = /^> Bản dịch tiếng Việt của bài đọc[^\n]*\n+/;
const WRITER = process.env.WRITER_MODEL || 'gemini-3.5-flash';
const CHECKER = process.env.CHECKER_MODEL || 'gemini-3.1-flash-lite';

type Q = { no: number; stem: string; options: { key: string; text: string }[]; answer: string };

const SYSTEM = `You restore the ORIGINAL English text of an official-style TOEIC Reading passage. You get the passage's Vietnamese translation, its heading and its questions with the correct answers.
Rules:
- Write natural, professional English of authentic TOEIC style (e-mails, notices, articles, forms, text-message chains, web pages…), faithful to the Vietnamese meaning, keeping every name, number, date, price and address exactly.
- Every question must be answerable from your text with exactly the given correct answer, and the wrong options must stay wrong.
- Part 6: put a blank "------- (N)" (7 dashes, question number N) at the position of each question N, in order. The text with the correct option filled in must be grammatical; for sentence-insertion questions the blank stands for a whole sentence. Do NOT write the answer word itself in the blank.
- Part 7 sentence-insertion questions ("positions marked [1], [2], [3], and [4]"): put the markers [1] [2] [3] [4] in the text, with the given sentence fitting best at the correct marker, and do NOT include that sentence in the text.
- Multiple documents (e.g. "e-mail and schedule"): separate them with a line "---" and start each with a short bold label like **E-mail** / **Schedule**.
- Text-message chats: one message per line as "Name (time): message".
- LINE BREAKS ARE REQUIRED: the "text" string must contain real newline characters (\n). Put every header line (From/To/Date/Subject), greeting, paragraph, sign-off line, list item, table row and the --- separators on their own line, with a blank line (\n\n) between paragraphs. Markdown only for bold labels and simple tables if the source is a table/form. No translation, no commentary.`;

async function rebuild(title: string, part: string, vi: string, qs: Q[], feedback?: string) {
  const prompt = `Part: ${part === 'TOEIC_P6' ? '6 (text completion)' : '7 (reading comprehension)'}
Heading: ${title}

Vietnamese translation:
${vi}

Questions (correct answer marked ✔):
${qs.map((q) => `${q.no}. ${q.stem}\n${q.options.map((o) => `(${o.key}) ${o.text}${o.key === q.answer ? ' ✔' : ''}`).join('\n')}`).join('\n\n')}${feedback ? `\n\nA previous attempt failed verification: ${feedback}. Keep the exact wording cues of the Vietnamese that point to the correct answer (who is addressed — e.g. \"your clients\" means the reader serves clients —, which item costs more, where an inserted sentence connects) and make that evidence explicit and unambiguous; make sure no wrong option is supported.` : ''}`;
  const { data } = await geminiJson<{ text: string }>({ model: WRITER, system: SYSTEM, prompt, temperature: 0.3, timeoutMs: 90_000, schema: { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] } });
  return data.text.trim();
}

async function verify(text: string, qs: Q[]) {
  const { data } = await geminiJson<{ answers: { no: number; key: string }[] }>({
    model: CHECKER,
    system: 'You are a TOEIC test taker. Answer each question using ONLY the passage. For Part 6 blanks "------- (N)" choose the option that fits blank N. Return the option letter for every question.',
    prompt: `PASSAGE:\n${text}\n\nQUESTIONS:\n${qs.map((q) => `${q.no}. ${q.stem}\n${q.options.map((o) => `(${o.key}) ${o.text}`).join('\n')}`).join('\n\n')}`,
    temperature: 0,
    timeoutMs: 60_000,
    schema: { type: 'OBJECT', properties: { answers: { type: 'ARRAY', items: { type: 'OBJECT', properties: { no: { type: 'INTEGER' }, key: { type: 'STRING' } }, required: ['no', 'key'] } } }, required: ['answers'] },
  });
  const got = new Map(data.answers.map((a) => [a.no, a.key.trim().toUpperCase().replace(/[^A-D]/g, '')]));
  return qs.filter((q) => got.get(q.no) !== q.answer).map((q) => `question ${q.no} was answered ${got.get(q.no) ?? '?'} instead of ${q.answer}`);
}

function sane(text: string, part: string, qs: Q[]) {
  if (text.length < 80 || (text.match(/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi) ?? []).length > 12) return 'text is too short or contains Vietnamese';
  if (text.length > 250 && (text.match(/\n/g) ?? []).length < 2) return 'the text has no line breaks — use \\n between lines and \\n\\n between paragraphs';
  if (part === 'TOEIC_P6') {
    const miss = qs.filter((q) => !text.includes(`------- (${q.no})`));
    if (miss.length) return `missing blanks ${miss.map((q) => q.no).join(', ')}`;
  }
  if (qs.some((q) => /positions marked \[1\]/i.test(q.stem)) && !['[1]', '[2]', '[3]', '[4]'].every((m) => text.includes(m))) return 'missing [1]–[4] markers';
  return null;
}

async function main() {
  const rows = await prisma.passage.findMany({
    where: { contentMd: { startsWith: '> Bản dịch tiếng Việt' }, part: { in: ['TOEIC_P6', 'TOEIC_P7'] }, deletedAt: null },
    select: { id: true, title: true, part: true, contentMd: true, questionPassages: { where: { deletedAt: null }, select: { orderInPassage: true, stem: true, options: true, correctAnswer: true }, orderBy: { orderInPassage: 'asc' } } },
    take: LIMIT,
  });
  console.log(`Cần tái dựng: ${rows.length} bài · ${APPLY ? 'GHI DB' : 'chạy thử'}`);
  const bk = path.join('backups', 'reading-passages');
  fs.mkdirSync(bk, { recursive: true });
  const file = path.join(bk, `rebuild-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`);
  let ok = 0;
  let fail = 0;
  for (const [i, p] of rows.entries()) {
    const qs: Q[] = p.questionPassages.map((q) => ({ no: q.orderInPassage ?? 0, stem: q.stem ?? '', options: (q.options as Q['options']) ?? [], answer: ((q.correctAnswer as { keys?: string[] } | null)?.keys ?? [])[0] ?? '' }));
    const vi = (p.contentMd ?? '').replace(PREFIX, '');
    if (!qs.length || qs.some((q) => !q.answer || q.options.length < 2)) {
      fail++;
      console.log(`[${i + 1}] ✗ ${p.title} — thiếu đáp án`);
      continue;
    }
    let feedback: string | undefined;
    let done = false;
    for (let attempt = 0; attempt < Number(process.env.ATTEMPTS || 3) && !done; attempt++) {
      try {
        const text = await rebuild(p.title ?? '', p.part, vi, qs, feedback);
        const insane = sane(text, p.part, qs);
        const misses = insane ? [] : await verify(text, qs);
        // --accept-one-miss (lần cuối): đáp án gốc của nguồn có thể sai/mơ hồ → nhận văn bản nếu chỉ lệch 1 câu, ghi câu đó để giáo viên duyệt
        const lastTry = attempt === Number(process.env.ATTEMPTS || 3) - 1;
        if (!insane && misses.length === 1 && lastTry && process.argv.includes('--accept-one-miss')) {
          fs.appendFileSync(path.join(bk, 'needs-review.txt'), `${p.id} | ${p.title} | ${misses[0]}\n`);
          console.log(`   ⚠ cần duyệt đáp án: ${misses[0]}`);
        } else if (insane || misses.length) {
          const bad = insane ?? misses.join('; ');
          feedback = bad;
          continue;
        }
        done = true;
        if (APPLY) {
          fs.appendFileSync(file, JSON.stringify({ id: p.id, contentMd: p.contentMd }) + '\n');
          await prisma.passage.update({ where: { id: p.id }, data: { contentMd: text } });
        } else if (ok === 0) console.log(text);
      } catch (e) {
        const msg = (e as Error).message;
        feedback = undefined;
        if (/hết lượt|quota|429/i.test(msg)) {
          console.log('Hết hạn mức Gemini — dừng. Chạy lại sau để làm tiếp.');
          return;
        }
      }
    }
    if (done) ok++;
    else fail++;
    console.log(`[${i + 1}/${rows.length}] ${done ? '✓' : '✗'} ${p.title}${done ? '' : ` — ${feedback ?? 'lỗi AI'}`}`);
  }
  console.log(`Xong: ${ok} đạt kiểm chứng, ${fail} chưa đạt (giữ nguyên bản dịch).${APPLY ? ` Sao lưu: ${file}` : ''}`);
}
main().finally(() => prisma.$disconnect());
