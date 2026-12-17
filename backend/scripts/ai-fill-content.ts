/**
 * Sinh lời giải + bản dịch tiếng Việt cho câu trắc nghiệm còn thiếu bằng Gemini — chạy tay ở máy dev (DB dùng chung production).
 *
 *   npx tsx scripts/ai-fill-content.ts --eval --parts TOEIC_P5 --limit 40     đo độ chính xác trên câu ĐÃ có lời giải (không ghi DB)
 *   npx tsx scripts/ai-fill-content.ts --dry --parts TOEIC_P7 --limit 10      chạy thử, ghi kết quả ra backups/ai-fill/dry-*.json (không ghi DB)
 *   npx tsx scripts/ai-fill-content.ts --parts TOEIC_P5,TOEIC_P7 --concurrency 6
 *   --thinking low|medium|high   mức suy nghĩ của model (flash-lite mặc định không suy nghĩ → nên dùng high)
 *   npx tsx scripts/ai-fill-content.ts --retry-mismatch --model gemini-3.5-flash   chạy lại các câu bị loại ở lượt trước bằng model mạnh hơn
 *   npx tsx scripts/ai-fill-content.ts --given-key --model gemini-3.6-flash         câu vẫn lệch: cho biết đáp án, chỉ ghi khi AI xác nhận câu hợp lệ; câu lỗi → flagged-*.jsonl
 *   npx tsx scripts/ai-fill-content.ts --revert backups/ai-fill/run-<thời điểm>.jsonl
 *
 * An toàn:
 * - Chỉ ĐIỀN chỗ trống (explanation_md / translation_vi rỗng), không ghi đè nội dung có sẵn (điều kiện nằm ngay trong câu UPDATE).
 * - AI giải "mù" (không được biết đáp án) → lời giải chỉ được nhận khi AI chọn TRÙNG đáp án trong DB.
 *   Lệch đáp án / câu trích không có trong bài / sai khuôn → không ghi, đưa vào backups/ai-fill/review.jsonl (lượt sau bỏ qua).
 * - Mỗi ô đã ghi được lưu vào backups/ai-fill/run-*.jsonl → --revert xoá đúng những gì công cụ đã ghi (ô đã bị sửa tay thì giữ nguyên).
 *
 * Key: GEMINI_API_KEYS=k1,k2,… (hoặc GEMINI_API_KEY) trong backend/.env — xoay vòng, key hết hạn mức thì tạm nghỉ / bỏ qua.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const argv = process.argv.slice(2);
const arg = (n: string) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const flag = (n: string) => argv.includes(`--${n}`);

const ALL_PARTS = ['TOEIC_P5', 'TOEIC_P6', 'TOEIC_P7', 'TOEIC_P3', 'TOEIC_P4', 'VSTEP_R1', 'VSTEP_R2', 'VSTEP_R3', 'VSTEP_R4', 'VSTEP_L1', 'VSTEP_L2', 'VSTEP_L3'];
const PARTS = arg('parts')?.split(',').map((s) => s.trim()) ?? ALL_PARTS;
const LIMIT = Number(arg('limit') ?? 0) || Infinity;
const MODEL = arg('model') ?? 'gemini-3.5-flash-lite';
const THINKING = arg('thinking'); // low | medium | high (model Gemini 3.x)
const CONC = Math.max(1, Number(arg('concurrency') ?? 5));
const DRY = flag('dry');
const EVAL = flag('eval');
const RETRY = flag('retry-mismatch');
// các câu AI giải mù vẫn lệch: cho biết đáp án của đề, AI chỉ giải thích khi câu hợp lệ, câu lỗi / đáp án nghi sai → flagged-*.jsonl để người kiểm tra
const GIVEN = flag('given-key');
const KEYS = (process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const OUT_DIR = path.resolve(__dirname, '..', 'backups', 'ai-fill');
const REVIEW_FILE = path.join(OUT_DIR, 'review.jsonl');
const STAMP = new Date().toISOString().replace(/[:.]/g, '-');
const RUN_FILE = path.join(OUT_DIR, `run-${STAMP}.jsonl`);
const FLAG_FILE = path.join(OUT_DIR, `flagged-${STAMP}.jsonl`);

const VERBOSE = flag('verbose');
const log = (m: string) => VERBOSE && console.log(m);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isListen = (part: string) => /^(TOEIC_P[1-4]|VSTEP_L\d)$/.test(part);
const VI = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;

// ---------------------------------------------------------------- Gemini (xoay vòng key)
type Key = { k: string; i: number; until: number; dead: boolean; last: number };
const pool: Key[] = KEYS.map((k, i) => ({ k, i: i + 1, until: 0, dead: false, last: 0 }));
let tokens = 0;

async function takeKey(): Promise<Key> {
  for (;;) {
    const alive = pool.filter((p) => !p.dead);
    if (!alive.length) throw new Error('Tất cả key đã hết hạn mức trong ngày');
    const now = Date.now();
    const ready = alive.filter((p) => p.until <= now).sort((a, b) => a.last - b.last)[0];
    if (ready) {
      ready.last = now;
      return ready;
    }
    await sleep(Math.min(...alive.map((p) => p.until)) - now + 50);
  }
}

async function gemini(system: string, prompt: string, schema: object, model = MODEL): Promise<unknown> {
  let lastErr = '';
  for (let attempt = 0; attempt < 8; attempt++) {
    const key = await takeKey();
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key.k },
        signal: AbortSignal.timeout(180_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: schema, ...(THINKING ? { thinkingConfig: { thinkingLevel: THINKING } } : {}) },
        }),
      });
      const body = (await res.json().catch(() => null)) as any;
      if (res.status === 429) {
        const raw = JSON.stringify(body?.error ?? '');
        const delay = Number(/"retryDelay":"(\d+)/.exec(raw)?.[1] ?? 30);
        if (/PerDay|per day|daily/i.test(raw)) {
          key.dead = true;
          console.log(`  · key ${key.i} hết hạn mức ngày`);
        } else key.until = Date.now() + (delay + 1) * 1000;
        lastErr = '429';
        log(`  · key ${key.i}: 429 hạn mức phút, nghỉ ${delay}s`);
        continue;
      }
      if (res.status >= 500) {
        lastErr = `${res.status}`;
        log(`  · key ${key.i}: ${res.status} ${String(body?.error?.message ?? '').slice(0, 60)} — thử lại lần ${attempt + 1}`);
        await sleep(1500 * 2 ** attempt);
        continue;
      }
      if (!res.ok) throw new Error(`Gemini ${res.status}: ${body?.error?.message ?? ''}`.slice(0, 300));
      tokens += body?.usageMetadata?.totalTokenCount ?? 0;
      const text = (body?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
      try {
        return JSON.parse(text);
      } catch {
        lastErr = `JSON hỏng (${body?.candidates?.[0]?.finishReason ?? '?'})`;
        continue;
      }
    } catch (e) {
      if ((e as Error).message.startsWith('Gemini ')) throw e;
      lastErr = (e as Error).message;
      log(`  · key ${key.i}: ${lastErr.slice(0, 80)} — thử lại lần ${attempt + 1}`);
      await sleep(1500 * 2 ** attempt);
    }
  }
  throw new Error(`Gemini thất bại sau nhiều lần thử: ${lastErr}`);
}

// ---------------------------------------------------------------- Dữ liệu
type Opt = { key: string; text: string };
type Q = { id: string; part: string; stem: string; options: Opt[]; key: string; passageId: string | null; needExpl: boolean; needTr: boolean };
type Unit = { part: string; text?: string; qs: Q[] };

const keyOf = (c: unknown): string | null => {
  if (typeof c === 'string') return c;
  const o = c as { key?: string; keys?: string[] } | null;
  return o?.key ?? o?.keys?.[0] ?? null;
};
const VI_ONLY_PREFIX = '> Bản dịch tiếng Việt'; // = reading-types.ts
const realTranscript = (t?: string | null) => (t && t.trim() && !t.trimStart().startsWith('[') ? t : null);

const idsIn = (file: string): Set<string> =>
  fs.existsSync(file)
    ? new Set(
        fs
          .readFileSync(file, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((l) => (JSON.parse(l) as { id: string }).id)
      )
    : new Set();
const reviewed = () => idsIn(REVIEW_FILE);
// câu dữ liệu hỏng (vd. câu tìm lỗi sai bị lệch phương án khi nhập) — không sinh lời giải ở mọi chế độ, chờ người sửa dữ liệu
const BROKEN_FILE = path.join(OUT_DIR, 'broken.jsonl');

async function load(): Promise<Unit[]> {
  const filled = `coalesce(btrim(q.explanation_md),'')`;
  const tr = `coalesce(btrim(q.translation_vi),'')`;
  const where = EVAL ? `length(${filled}) >= 20` : `(${filled} = '' OR ${tr} = '')`;
  const rows = await prisma.$queryRawUnsafe<
    { id: string; part: string; stem: string; options: Opt[] | null; correct_answer: unknown; passage_id: string | null; need_expl: boolean; need_tr: boolean; content_md: string | null; transcript: string | null }[]
  >(
    `SELECT q.id, q.part::text AS part, q.stem, q.options, q.correct_answer, q.passage_id,
            ${filled} = '' AS need_expl, ${tr} = '' AS need_tr, ps.content_md, ps.transcript
       FROM questions q LEFT JOIN passages ps ON ps.id = q.passage_id
      WHERE q.deleted_at IS NULL AND q.type = 'SINGLE_CHOICE'
        -- câu đang hiển thị, hoặc nằm trong đề đã xuất bản (đề VSTEP thật có câu còn "chờ duyệt" nhưng học viên vẫn làm)
        AND (q.status = 'PUBLISHED' OR EXISTS (SELECT 1 FROM mock_test_questions mq JOIN mock_tests t ON t.id = mq.test_id WHERE mq.question_id = q.id AND t.deleted_at IS NULL AND t.status = 'PUBLISHED')) AND q.part::text = ANY($1::text[]) AND ${where}
      ORDER BY q.part, q.passage_id NULLS FIRST, q.order_in_passage NULLS LAST, q.created_at, q.id`,
    PARTS
  );
  const seen = reviewed();
  const broken = idsIn(BROKEN_FILE);
  // câu đã bị AI (chế độ cho sẵn đáp án) đánh dấu lỗi ở lượt trước → không gửi lại, chờ người kiểm tra
  for (const f of fs.readdirSync(OUT_DIR).filter((f) => /^flagged-.*\.jsonl$/.test(f))) for (const id of idsIn(path.join(OUT_DIR, f))) broken.add(id);
  const units = new Map<string, Unit>();
  const list: Unit[] = [];
  let n = 0;
  for (const r of rows) {
    if (n >= LIMIT) break;
    if (broken.has(r.id)) continue;
    if (!EVAL && (RETRY || GIVEN ? !seen.has(r.id) : seen.has(r.id))) continue;
    const key = keyOf(r.correct_answer);
    const options = (r.options ?? []).filter((o) => o?.key && o.text?.trim());
    if (!key || options.length < 2) continue;
    const q: Q = { id: r.id, part: r.part, stem: r.stem, options, key, passageId: r.passage_id, needExpl: EVAL || r.need_expl, needTr: EVAL || r.need_tr }; // chế độ đánh giá: đo cả tỉ lệ bản dịch đạt (không ghi DB)
    // bài chỉ có bản dịch tiếng Việt (nguồn không kèm bản gốc) → không có câu tiếng Anh để trích dẫn
    const text = isListen(r.part) ? realTranscript(r.transcript) : r.content_md?.trim() && !r.content_md.startsWith(VI_ONLY_PREFIX) ? r.content_md.trim() : null;
    // câu bài đọc / bài nghe thiếu văn bản → không giải được, chỉ dịch
    if (r.part !== 'TOEIC_P5' && !text) q.needExpl = false;
    if (EVAL && !q.needExpl) continue;
    if (!q.needExpl && !q.needTr) continue;
    n++;
    if (r.part === 'TOEIC_P5' || !r.passage_id) {
      const last = list[list.length - 1];
      if (last && last.part === r.part && !last.text && last.qs.length < 8) last.qs.push(q);
      else list.push({ part: r.part, qs: [q] });
      continue;
    }
    let u = units.get(r.passage_id);
    if (!u || u.qs.length >= 12) {
      u = { part: r.part, text: text ?? undefined, qs: [] };
      units.set(r.passage_id, u);
      list.push(u);
    }
    u.qs.push(q);
  }
  return list;
}

// ---------------------------------------------------------------- Prompt
const SYSTEM = `Bạn là giáo viên luyện thi TOEIC / VSTEP người Việt. Viết tiếng Việt có dấu, chuẩn, ngắn gọn, dễ hiểu với học viên trình độ trung bình.
Tự giải từng câu (bạn KHÔNG được cho biết đáp án) rồi giải thích đáp án bạn chọn. Không bịa thông tin ngoài câu hỏi / bài đọc / lời thoại.
Khi trích tiếng Anh thì để trong ngoặc kép "…" và chép nguyên văn. Không dùng markdown (không **, không #), xuống dòng bằng \\n.`;

function guide(part: string) {
  if (part === 'TOEIC_P5')
    return `TOEIC Part 5 (điền từ vào câu). Với mỗi câu:
- explanation (khi được yêu cầu) theo đúng khuôn, mỗi tiêu đề một dòng riêng:
Bước 1: Xác định dạng câu hỏi
<một câu: từ loại / thì - thể / giới từ / liên từ / đại từ / từ vựng …, dựa vào điểm chung của 4 phương án>
Bước 2: Phân tích câu để biết chỗ trống cần gì
<vị trí chỗ trống, từ đứng trước / sau, nghĩa câu; loại TỪNG phương án sai, mỗi phương án một lý do cụ thể>
Bước 3: Chọn đáp án
<Chọn "…" (nghĩa tiếng Việt).>
Có thể thêm dòng cuối "Cấu trúc cần nhớ: …" nếu có cấu trúc / cụm cố định đáng nhớ.
- translation_stem: BẢN DỊCH TIẾNG VIỆT của toàn câu (đã điền đáp án bạn chọn). Phải là tiếng Việt, tuyệt đối không chép lại câu tiếng Anh.
- translation_options: với từng phương án ghi "<từ>: (<từ loại>) <nghĩa ngắn>", vd. "regulations: (danh từ) các quy định".`;
  const listen = isListen(part);
  const src = listen ? 'lời thoại' : 'bài đọc';
  const evidence = listen
    ? `Script: "<trích NGUYÊN VĂN câu trong lời thoại chứa đáp án>" (<dịch câu trích>)
Paraphrase: <cụm trong lời thoại> (<nghĩa>) = <phương án đúng> (<nghĩa>).`
    : `Dẫn chứng: "<trích NGUYÊN VĂN câu trong bài đọc chứa đáp án>"
(<dịch câu trích>)

Paraphrase:
Bài đọc: "<cụm trong bài>" (<nghĩa>)
Đáp án: "<phương án đúng>" (<nghĩa>)`;
  return `${part.startsWith('VSTEP') ? 'VSTEP' : 'TOEIC'} ${listen ? 'Listening' : 'Reading'} — câu hỏi dựa vào ${src} bên dưới. Với mỗi câu:
- explanation (khi được yêu cầu) theo khuôn:
${evidence}
Câu hỏi ý chính / mục đích / suy luận / NOT (không đúng) / từ vựng: thay phần Paraphrase bằng 1–3 câu lý giải ngắn (vd. phương án nào được nhắc ở đâu, phương án nào không có). Có thể thêm một dòng "Loại: (X) … vì …" cho phương án nhiễu dễ nhầm.
- quote: chép lại đúng câu trích trong phần Dẫn chứng / Script (NGUYÊN VĂN từ ${src}, không sửa chữ nào).
- translation_stem: BẢN DỊCH TIẾNG VIỆT của câu hỏi (không chép lại tiếng Anh)${part === 'TOEIC_P6' ? ' (câu hỏi dạng "Chọn đáp án đúng cho chỗ trống" thì để rỗng)' : ''}.
- translation_options: BẢN DỊCH TIẾNG VIỆT của từng phương án (giữ nguyên tên riêng, số liệu).`;
}

const SYSTEM_GIVEN = `Bạn là giáo viên luyện thi TOEIC / VSTEP người Việt, đang soát ngân hàng câu hỏi. Mỗi câu đã có "Đáp án của đề".
Trước tiên kiểm tra câu hỏi (field valid):
- Câu không có chỗ trống mà các phương án là những cụm từ nằm trong câu = dạng TÌM LỖI SAI (các phương án chính là phần được gạch chân): đáp án là cụm bị sai; giải thích lỗi và sửa lại thế nào. Đây là câu hợp lệ.
- valid=false nếu câu hỏi lỗi: thiếu dữ kiện, phương án không khớp câu hỏi (vd. câu tìm lỗi sai mà các phương án không có trong câu), có từ 2 phương án cùng đúng, hoặc đáp án của đề sai rõ ràng. Khi đó ghi reason (1 câu tiếng Việt, nêu đáp án đúng theo bạn nếu có) và để explanation rỗng.
- valid=true nếu đáp án của đề đúng và là phương án tốt nhất. Khi đó giải thích vì sao đáp án của đề đúng, answer = đáp án của đề.
Không bịa thông tin ngoài câu hỏi / bài đọc / lời thoại. Viết tiếng Việt có dấu, ngắn gọn, dễ hiểu.
Khi trích tiếng Anh thì để trong ngoặc kép "…" và chép nguyên văn. Không dùng markdown (không **, không #), xuống dòng bằng \\n.`;

function prompt(u: Unit) {
  const head = u.text ? `\n[${isListen(u.part) ? 'Lời thoại' : 'Bài đọc'}]\n"""\n${u.text}\n"""\n` : '';
  const qs = u.qs
    .map((q, i) => {
      const need = [q.needExpl && 'lời giải', q.needTr && 'bản dịch'].filter(Boolean).join(' + ');
      return `n=${i + 1} | cần: ${need}\nCâu hỏi: ${q.stem}\n${q.options.map((o) => `${o.key}. ${o.text}`).join('\n')}${GIVEN ? `\nĐáp án của đề: ${q.key}` : ''}`;
    })
    .join('\n\n');
  const g = GIVEN ? guide(u.part).replace('(điền từ vào câu)', '(điền từ vào câu; ngân hàng có lẫn câu ngữ pháp tổng hợp)').replace('đã điền đáp án bạn chọn', 'đã điền đáp án của đề') : guide(u.part);
  return `${g}\n${head}\nTrả về mảng items, mỗi câu một phần tử theo đúng số n. Trường không được yêu cầu thì để chuỗi rỗng (riêng answer luôn phải có).\n\n${qs}`;
}

const STR = { type: 'STRING' };
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          n: { type: 'INTEGER' },
          answer: { type: 'STRING', enum: ['A', 'B', 'C', 'D'] },
          quote: STR,
          explanation: STR,
          translation_stem: STR,
          translation_options: { type: 'OBJECT', properties: { A: STR, B: STR, C: STR, D: STR } },
          ...(GIVEN ? { valid: { type: 'BOOLEAN' }, reason: STR } : {}),
        },
        required: ['n', ...(GIVEN ? ['valid', 'reason'] : []), 'answer', 'explanation', 'translation_stem', 'translation_options'],
      },
    },
  },
  required: ['items'],
};

// ---------------------------------------------------------------- Kiểm tra kết quả
type Item = { n: number; answer: string; valid?: boolean; reason?: string; quote?: string; explanation?: string; translation_stem?: string; translation_options?: Record<string, string> };
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^a-z0-9']+/g, ' ')
    .trim();

/** câu trích có thật trong văn bản (bỏ qua dấu câu / hoa thường); trích dài cho phép lệch nhẹ: ≥ 85% cụm 4 từ liên tiếp khớp */
function quoteOk(quote: string | undefined, text: string) {
  const q = norm(quote ?? '');
  if (q.split(' ').length < 3) return false;
  const t = ` ${norm(text)} `;
  if (t.includes(` ${q} `) || t.includes(q)) return true;
  const w = q.split(' ');
  if (w.length < 8) return false;
  let hit = 0;
  for (let i = 0; i + 4 <= w.length; i++) if (t.includes(w.slice(i, i + 4).join(' '))) hit++;
  return hit / (w.length - 3) >= 0.85;
}

const clean = (s?: string) => (s ?? '').replace(/\*\*/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();

function explOk(q: Q, it: Item, text?: string): string | null {
  const e = clean(it.explanation);
  if (e.length < 40 || !VI.test(e)) return 'FORMAT';
  if (q.part === 'TOEIC_P5') return /Bước 1/.test(e) && /Bước 3/.test(e) ? null : 'FORMAT';
  if (!text) return 'FORMAT';
  return quoteOk(it.quote, text) ? null : 'QUOTE';
}

function translation(q: Q, it: Item): string | null {
  const opts = it.translation_options ?? {};
  const lines = q.options.map((o) => (opts[o.key]?.trim() ? `${o.key}. ${clean(opts[o.key]).replace(/\n+/g, ' ')}` : null));
  if (lines.some((l) => !l)) return null;
  const stem = clean(it.translation_stem).replace(/\n+/g, ' ');
  const p6Generic = q.part === 'TOEIC_P6' && /^Chọn đáp án/i.test(q.stem);
  if (!p6Generic && (!stem || !VI.test(stem))) return null;
  if (!VI.test(lines.join(' ')) && !VI.test(stem)) return null;
  return [p6Generic ? '' : stem, ...lines].filter(Boolean).join('\n\n');
}

// ---------------------------------------------------------------- Ghi DB + nhật ký
fs.mkdirSync(OUT_DIR, { recursive: true });
const append = (file: string, obj: object) => fs.appendFileSync(file, JSON.stringify(obj) + '\n');

async function write(q: Q, field: 'explanationMd' | 'translationVi', value: string) {
  if (DRY || EVAL) return true;
  const r = await prisma.question.updateMany({ where: { id: q.id, OR: [{ [field]: null }, { [field]: '' }] }, data: { [field]: value } });
  if (r.count) append(RUN_FILE, { id: q.id, part: q.part, field, value, model: MODEL, at: new Date().toISOString() });
  return r.count > 0;
}

const stat = { units: 0, qs: 0, expl: 0, tr: 0, match: 0, judged: 0, review: 0, failed: 0, flagged: 0, reasons: {} as Record<string, number> };
const samples: object[] = [];

async function run(u: Unit) {
  let out: { items?: Item[] };
  try {
    out = (await gemini(GIVEN ? SYSTEM_GIVEN : SYSTEM, prompt(u), SCHEMA)) as { items?: Item[] };
  } catch (e) {
    stat.failed += u.qs.length;
    console.log(`  ! ${u.part} (${u.qs.length} câu): ${(e as Error).message}`);
    if (/hết hạn mức/.test((e as Error).message)) throw e;
    return;
  }
  for (const [i, q] of u.qs.entries()) {
    stat.qs++;
    const it = out.items?.find((x) => x.n === i + 1) ?? out.items?.[i];
    const reason = (r: string) => {
      stat.reasons[r] = (stat.reasons[r] ?? 0) + 1;
      if (!DRY && !EVAL && !RETRY && !GIVEN) append(REVIEW_FILE, { id: q.id, part: q.part, reason: r, ai: it?.answer ?? null, key: q.key, model: MODEL, at: new Date().toISOString() });
      if (r !== 'TRANSLATION') stat.review++;
    };
    if (!it) {
      reason('MISSING');
      continue;
    }
    stat.judged++;
    // chế độ cho sẵn đáp án: "trùng" = AI xác nhận câu hợp lệ và đáp án của đề đúng
    const match = it.answer === q.key && (!GIVEN || it.valid === true);
    if (match) stat.match++;
    if (GIVEN && !match) {
      stat.flagged++;
      if (!DRY && !EVAL) append(FLAG_FILE, { id: q.id, part: q.part, key: q.key, ai: it.answer, valid: it.valid ?? null, reason: clean(it.reason), stem: q.stem, model: MODEL, at: new Date().toISOString() });
    }
    if (samples.length < 40) samples.push({ id: q.id, part: q.part, stem: q.stem, key: q.key, ...it });
    // bản dịch P5 điền đáp án AI chọn → chỉ nhận khi trùng; các dạng khác dịch câu hỏi / phương án, không phụ thuộc đáp án
    if (q.needTr) {
      const t = match || q.part !== 'TOEIC_P5' ? translation(q, it) : null;
      if (t) {
        if (await write(q, 'translationVi', t)) stat.tr++;
      } else if (match || !q.needExpl) reason(match ? 'TRANSLATION' : 'ANSWER');
    }
    if (q.needExpl) {
      if (!match) {
        reason('ANSWER');
        continue;
      }
      const bad = explOk(q, it, u.text);
      if (bad) {
        reason(bad);
        continue;
      }
      if (await write(q, 'explanationMd', clean(it.explanation))) stat.expl++;
    }
  }
}

async function revert(file: string) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
  let n = 0;
  for (const l of lines) {
    const { id, field, value } = JSON.parse(l) as { id: string; field: 'explanationMd' | 'translationVi'; value: string };
    const r = await prisma.question.updateMany({ where: { id, [field]: value }, data: { [field]: null } });
    n += r.count;
  }
  console.log(`Đã hoàn tác ${n}/${lines.length} ô (ô đã bị sửa tay sau đó được giữ nguyên).`);
}

async function main() {
  const rv = arg('revert');
  if (rv) return revert(path.resolve(rv));
  if (!KEYS.length) throw new Error('Thiếu GEMINI_API_KEYS / GEMINI_API_KEY trong backend/.env');
  const units = await load();
  const total = units.reduce((s, u) => s + u.qs.length, 0);
  console.log(`${EVAL ? 'ĐÁNH GIÁ' : DRY ? 'CHẠY THỬ' : 'GHI DB'}${GIVEN ? ' (cho sẵn đáp án)' : ''} · model ${MODEL}${THINKING ? ` (suy nghĩ ${THINKING})` : ''} · ${KEYS.length} key · ${units.length} lượt gọi · ${total} câu · ${CONC} luồng`);
  const t0 = Date.now();
  let next = 0;
  let stop = false;
  const worker = async () => {
    while (!stop && next < units.length) {
      const u = units[next++];
      try {
        await run(u);
      } catch {
        stop = true;
      }
      stat.units++;
      if (stat.units % (units.length > 200 ? 25 : 5) === 0 || stat.units === units.length) {
        const s = (Date.now() - t0) / 1000;
        const eta = (s / stat.units) * (units.length - stat.units);
        console.log(
          `  ${stat.units}/${units.length} lượt · ${stat.qs} câu · trùng đáp án ${stat.match}/${stat.judged} · ghi lời giải ${stat.expl} · bản dịch ${stat.tr} · cần xem lại ${stat.review}${GIVEN ? ` · câu nghi lỗi ${stat.flagged}` : ''} · lỗi ${stat.failed} · ${Math.round(tokens / 1000)}k token · còn ~${Math.round(eta / 60)} phút`
        );
      }
    }
  };
  await Promise.all(Array.from({ length: CONC }, worker));
  const acc = stat.judged ? ((stat.match / stat.judged) * 100).toFixed(1) : '-';
  console.log(`XONG sau ${Math.round((Date.now() - t0) / 1000)}s · độ trùng đáp án ${acc}% (${stat.match}/${stat.judged}) · lý do loại ${JSON.stringify(stat.reasons)} · ${tokens} token`);
  if (DRY || EVAL) {
    const f = path.join(OUT_DIR, `${EVAL ? 'eval' : 'dry'}-${STAMP}.json`);
    fs.writeFileSync(f, JSON.stringify(samples, null, 1));
    console.log(`Mẫu kết quả: ${f}`);
  } else if (fs.existsSync(RUN_FILE)) console.log(`Nhật ký ghi (dùng để hoàn tác): ${RUN_FILE}`);
  if (fs.existsSync(FLAG_FILE)) console.log(`Câu nghi lỗi / đáp án nghi sai (cần người kiểm tra): ${FLAG_FILE}`);
  if (stop) console.log('DỪNG SỚM: tất cả key đã hết hạn mức ngày — chạy lại lệnh vào ngày mai để làm tiếp (tự bỏ qua câu đã xong).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
