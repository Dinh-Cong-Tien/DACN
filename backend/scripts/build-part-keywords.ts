/**
 * Từ khoá đề thi theo Part: quét toàn bộ câu hỏi đã xuất bản (đề, phương án, transcript, đoạn văn)
 * của từng Part TOEIC / VSTEP → đếm từ / cụm từ có trong kho từ (words + dict_entries READY),
 * xếp theo độ phổ biến trong Part và độ đặc trưng so với các Part khác → bộ từ vựng `kw-<exam>-<part>`.
 *
 * Bộ từ dùng chung bảng vocab_topics / words nên học được ngay bằng Flashcard / trắc nghiệm.
 * Chạy lại được: cập nhật từ đã có, thêm từ mới, bỏ từ rớt hạng (giữ từ đã có thẻ ôn của học viên).
 *
 *   npx tsx scripts/build-part-keywords.ts            # ghi DB
 *   npx tsx scripts/build-part-keywords.ts --dry      # chỉ in top từ mỗi Part
 */
import { prisma } from '../prisma/seed/lib';
import { ExamType, Prisma } from '@prisma/client';

const DRY = process.argv.includes('--dry');

/** Part → bộ từ: slug, tên, số từ lấy */
const DECKS: { part: string; exam: ExamType; slug: string; name: string; icon: string; take: number }[] = [
  { part: 'TOEIC_P1', exam: 'TOEIC', slug: 'kw-toeic-part-1', name: 'TOEIC Part 1 · Mô tả tranh', icon: 'Image', take: 100 },
  { part: 'TOEIC_P2', exam: 'TOEIC', slug: 'kw-toeic-part-2', name: 'TOEIC Part 2 · Hỏi – Đáp', icon: 'MessagesSquare', take: 120 },
  { part: 'TOEIC_P3', exam: 'TOEIC', slug: 'kw-toeic-part-3', name: 'TOEIC Part 3 · Hội thoại ngắn', icon: 'Users', take: 150 },
  { part: 'TOEIC_P4', exam: 'TOEIC', slug: 'kw-toeic-part-4', name: 'TOEIC Part 4 · Bài nói ngắn', icon: 'Mic', take: 150 },
  { part: 'TOEIC_P5', exam: 'TOEIC', slug: 'kw-toeic-part-5', name: 'TOEIC Part 5 · Hoàn thành câu', icon: 'PencilLine', take: 150 },
  { part: 'TOEIC_P6', exam: 'TOEIC', slug: 'kw-toeic-part-6', name: 'TOEIC Part 6 · Hoàn thành đoạn văn', icon: 'FileText', take: 120 },
  { part: 'TOEIC_P7', exam: 'TOEIC', slug: 'kw-toeic-part-7', name: 'TOEIC Part 7 · Đọc hiểu', icon: 'BookOpen', take: 200 },
  { part: 'VSTEP_L1', exam: 'VSTEP', slug: 'kw-vstep-listening-1', name: 'VSTEP Nghe Part 1 · Thông báo, hướng dẫn', icon: 'Headphones', take: 80 },
  { part: 'VSTEP_L2', exam: 'VSTEP', slug: 'kw-vstep-listening-2', name: 'VSTEP Nghe Part 2 · Hội thoại', icon: 'Users', take: 80 },
  { part: 'VSTEP_L3', exam: 'VSTEP', slug: 'kw-vstep-listening-3', name: 'VSTEP Nghe Part 3 · Bài giảng, thảo luận', icon: 'Mic', take: 100 },
  { part: 'VSTEP_R1', exam: 'VSTEP', slug: 'kw-vstep-reading-1', name: 'VSTEP Đọc Bài 1', icon: 'BookOpen', take: 100 },
  { part: 'VSTEP_R2', exam: 'VSTEP', slug: 'kw-vstep-reading-2', name: 'VSTEP Đọc Bài 2', icon: 'BookOpen', take: 100 },
  { part: 'VSTEP_R3', exam: 'VSTEP', slug: 'kw-vstep-reading-3', name: 'VSTEP Đọc Bài 3', icon: 'BookOpen', take: 100 },
  { part: 'VSTEP_R4', exam: 'VSTEP', slug: 'kw-vstep-reading-4', name: 'VSTEP Đọc Bài 4', icon: 'BookOpen', take: 100 },
  { part: 'VSTEP_W1', exam: 'VSTEP', slug: 'kw-vstep-writing-1', name: 'VSTEP Viết Task 1 · Thư / email', icon: 'Mail', take: 60 },
  { part: 'VSTEP_W2', exam: 'VSTEP', slug: 'kw-vstep-writing-2', name: 'VSTEP Viết Task 2 · Bài luận', icon: 'PenLine', take: 60 },
  { part: 'VSTEP_S1', exam: 'VSTEP', slug: 'kw-vstep-speaking-1', name: 'VSTEP Nói Part 1 · Tương tác xã hội', icon: 'MessageCircle', take: 50 },
  { part: 'VSTEP_S2', exam: 'VSTEP', slug: 'kw-vstep-speaking-2', name: 'VSTEP Nói Part 2 · Thảo luận giải pháp', icon: 'Lightbulb', take: 50 },
  { part: 'VSTEP_S3', exam: 'VSTEP', slug: 'kw-vstep-speaking-3', name: 'VSTEP Nói Part 3 · Phát triển chủ đề', icon: 'Presentation', take: 50 },
];
const GRADIENTS = ['from-sky-400 to-indigo-500', 'from-emerald-400 to-teal-500', 'from-amber-400 to-orange-500', 'from-rose-400 to-pink-500', 'from-violet-400 to-purple-500'];

/** Từ chức năng / quá cơ bản: không tính là từ khoá */
const STOP = new Set(
  `a an the and or but nor so yet if then than that this these those there here where when what which who whom whose why how
  i me my mine you your yours he him his she her hers it its we us our ours they them their theirs myself yourself himself herself itself ourselves themselves
  be am is are was were been being have has had having do does did done doing will would shall should can could may might must ought
  not no yes all any some each every both either neither few many much more most less least other another such own same
  of in on at to for from by with about as into onto upon over under above below up down out off through during before after
  between among against within without around along across behind beyond near since until till via per
  get got go goes went gone come came make made take took give gave say said tell told see saw seen know knew think thought
  want look use find put let seem ask try call keep leave turn begin show hear play run move live believe bring happen write sit stand lose pay meet include continue set learn change lead understand watch follow stop
  one two three four five six seven eight nine ten first second third last next new old good great big small long little high low right left
  very just also only even still too well really quite now then today tomorrow yesterday soon already again ever never always often sometimes usually
  thing things way time times year years day days people person man men woman women child children world life hand part place case week weeks month months
  mr mrs ms dr okay ok oh hi hello yeah sure thanks thank please sorry let's i'm you're it's don't can't won't isn't aren't didn't doesn't
  answer question questions option mark sheet following refer according passage text article e-mail email letter
  paragraph infer indicate indicated mention mentioned meaning purpose likely conversation speaker speakers listener listeners respond response responses select statement statements essay reader educate educated directions blank`.split(/\s+/)
);

const IRREGULAR: Record<string, string> = {
  was: 'be', were: 'be', been: 'be', had: 'have', did: 'do', done: 'do', went: 'go', gone: 'go', made: 'make', took: 'take', taken: 'take', gave: 'give', given: 'give',
  got: 'get', gotten: 'get', saw: 'see', seen: 'see', knew: 'know', known: 'know', thought: 'think', brought: 'bring', bought: 'buy', sent: 'send', spent: 'spend',
  built: 'build', held: 'hold', kept: 'keep', left: 'leave', lent: 'lend', lost: 'lose', met: 'meet', paid: 'pay', said: 'say', sold: 'sell', told: 'tell',
  found: 'find', led: 'lead', ran: 'run', began: 'begin', begun: 'begin', wrote: 'write', written: 'write', drove: 'drive', driven: 'drive', rose: 'rise', risen: 'rise',
  chose: 'choose', chosen: 'choose', spoke: 'speak', spoken: 'speak', broke: 'break', broken: 'break', fell: 'fall', fallen: 'fall', grew: 'grow', grown: 'grow',
  drew: 'draw', drawn: 'draw', flew: 'fly', flown: 'fly', wore: 'wear', worn: 'wear', shown: 'show', hung: 'hang', laid: 'lay', lying: 'lie', sat: 'sit', stood: 'stand',
  understood: 'understand', taught: 'teach', caught: 'catch', fought: 'fight', sought: 'seek', felt: 'feel', meant: 'mean', heard: 'hear', dealt: 'deal', shut: 'shut',
  stacked: 'stack', children: 'child', people: 'person', men: 'man', women: 'woman', feet: 'foot', teeth: 'tooth', mice: 'mouse', analyses: 'analysis', criteria: 'criterion',
};

type Lex = { headword: string; pos: string; ipaUk: string | null; ipaUs: string | null; meaningVi: string; meaningEn: string | null; exampleEn: string | null; exampleVi: string | null; imageUrl: string | null; level: string | null; audioUrl: string | null };

const clean = (s: string | null | undefined) =>
  (s ?? '')
    .replace(/<[^>]+>/g, ' ')
    // nhãn nguồn kiểu "[English Listening Comprehension - … - Test 31]" / vị trí chèn câu [1]
    .replace(/\[[^\]\n]{0,200}\]/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;|’/g, "'")
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\(\s*[A-D]\s*\)/g, ' ')
    .replace(/^\s*\d+\.\s*$/gm, ' ')
    .replace(/^mark your answer.*$/gim, ' ')
    .replace(/\bOption [A-D]\b/g, ' ');

const splitSentences = (t: string) => t.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 0);
const tokens = (s: string) => s.toLowerCase().match(/[a-z]+(?:[-'][a-z]+)*/g) ?? [];

/** Viết tắt nghĩa: tách ; , → bỏ trùng → tối đa 3 nghĩa */
const viShort = (s: string) => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of s.split(/[;,/]/).map((x) => x.trim().replace(/\.$/, '')).map((x) => x.charAt(0).toLowerCase() + x.slice(1)).filter(Boolean)) {
    const k = p.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
    if (out.length >= 3) break;
  }
  return out.join(', ');
};

async function loadLexicon() {
  const lex = new Map<string, Lex>();
  // 1) từ điển chung (words): nghĩa ngắn gọn hợp flashcard — ưu tiên bản có ví dụ + IPA
  const ws = await prisma.word.findMany({ where: { createdById: null, NOT: { topic: { slug: { startsWith: 'kw-' } } } }, select: { headword: true, pos: true, ipaUk: true, ipaUs: true, meaningVi: true, meaningEn: true, exampleEn: true, exampleVi: true, imageUrl: true, level: true, audioUrl: true } });
  const rank = (w: (typeof ws)[number]) => (w.exampleEn ? 2 : 0) + (w.ipaUs || w.ipaUk ? 1 : 0) - w.meaningVi.length / 400;
  // mỗi bộ chủ đề chỉ ghi nghĩa theo ngữ cảnh của bộ (act = "tiết mục biểu diễn") → gom nghĩa mọi bản ghi
  const allVi = new Map<string, string[]>();
  for (const w of ws) {
    const k = w.headword.trim().toLowerCase();
    if (!k || !w.meaningVi?.trim()) continue;
    allVi.set(k, [...(allVi.get(k) ?? []), w.meaningVi]);
    const cur = lex.get(k);
    if (!cur || rank(w) > rank(cur as never)) lex.set(k, { ...w, headword: w.headword.trim(), meaningVi: '', level: w.level });
  }
  // 2) dict_entries READY: nghĩa xếp theo độ phổ biến (sense đầu = nghĩa chính) → đặt trước; từ chưa có trong words thì thêm mới
  const ds = await prisma.$queryRaw<{ headword: string; data: any; image_url: string | null }[]>`SELECT headword, data, image_url FROM dict_entries WHERE status = 'READY'`;
  for (const d of ds) {
    const k = d.headword.trim().toLowerCase();
    const defVi = (d.data?.senses ?? []).map((s: any) => s.defVi).filter(Boolean).join('; ');
    if (lex.has(k)) {
      if (defVi) allVi.set(k, [defVi, ...(allVi.get(k) ?? [])]);
      continue;
    }
    const s0 = d.data?.senses?.[0];
    if (!s0 || !defVi) continue;
    const ex = s0.examples?.[0];
    lex.set(k, {
      headword: d.headword.trim(),
      pos: String(s0.pos ?? '').slice(0, 12),
      ipaUk: d.data.ipaUk ?? null,
      ipaUs: d.data.ipaUs ?? null,
      meaningVi: viShort(defVi),
      meaningEn: s0.defEn ?? null,
      exampleEn: ex?.en ?? null,
      exampleVi: ex?.vi ?? null,
      imageUrl: d.image_url,
      level: s0.level ?? null,
      audioUrl: d.data.audioUs ?? null,
    });
  }
  for (const [k, e] of lex) {
    if (allVi.has(k)) e.meaningVi = viShort(allVi.get(k)!.join('; '));
    // "Delivery" (tên mục từ điển viết hoa) → "delivery"; giữ nguyên viết tắt / tên riêng (AI, HR…)
    if (/^[A-Z][a-z' -]+$/.test(e.headword)) e.headword = e.headword.toLowerCase();
  }
  return lex;
}

/** Dạng gốc có trong kho từ: plural / -ed / -ing / bất quy tắc */
function lemma(t: string, lex: Map<string, Lex>) {
  if (lex.has(t)) return t;
  if (IRREGULAR[t] && lex.has(IRREGULAR[t])) return IRREGULAR[t];
  const c: string[] = [];
  if (t.endsWith('ies')) c.push(t.slice(0, -3) + 'y');
  if (t.endsWith('es')) c.push(t.slice(0, -2));
  if (t.endsWith('s') && !t.endsWith('ss')) c.push(t.slice(0, -1));
  if (t.endsWith('ied')) c.push(t.slice(0, -3) + 'y');
  if (t.endsWith('ed')) c.push(t.slice(0, -2), t.slice(0, -1), t.slice(0, -3));
  if (t.endsWith('ing')) c.push(t.slice(0, -3), t.slice(0, -3) + 'e', t.slice(0, -4));
  if (t.endsWith('ly')) c.push(t.slice(0, -2));
  return c.find((x) => x.length > 2 && lex.has(x)) ?? null;
}

type Stat = { units: Set<string>; tests: Set<string>; example: string | null };

async function main() {
  const lex = await loadLexicon();
  const phrases = new Set([...lex.keys()].filter((k) => k.includes(' ') && k.split(' ').length <= 4));
  console.log(`Kho từ: ${lex.size} mục (${phrases.size} cụm)`);

  // Đề chứa câu hỏi (đếm số đề có từ)
  const links = await prisma.$queryRaw<{ question_id: string; test_id: string }[]>`
    SELECT mtq.question_id::text, mtq.test_id::text FROM mock_test_questions mtq JOIN mock_tests t ON t.id = mtq.test_id WHERE t.deleted_at IS NULL`;
  const testsOf = new Map<string, string[]>();
  for (const l of links) testsOf.set(l.question_id, [...(testsOf.get(l.question_id) ?? []), l.test_id]);

  const qs = await prisma.$queryRaw<{ id: string; part: string; passage_id: string | null; stem: string; options: any; transcript: string | null; task_config: any }[]>`
    SELECT id::text, part::text, passage_id::text, stem, options, transcript, task_config FROM questions WHERE status = 'PUBLISHED' AND deleted_at IS NULL AND part IS NOT NULL`;
  const psgIds = [...new Set(qs.map((q) => q.passage_id).filter(Boolean))] as string[];
  const psgs = psgIds.length ? await prisma.$queryRaw<{ id: string; content_md: string | null; transcript: string | null }[]>`SELECT id::text, content_md, transcript FROM passages WHERE id = ANY(${psgIds}::text[]::uuid[])` : [];
  const psgText = new Map(psgs.map((p) => [p.id, `${clean(p.content_md)}\n${clean(p.transcript)}`]));

  // Part → đơn vị (đoạn văn tính 1 lần, câu lẻ tính từng câu) → văn bản + đề chứa
  const units = new Map<string, Map<string, { text: string; tests: Set<string> }>>();
  for (const q of qs) {
    const byUnit = units.get(q.part) ?? new Map();
    units.set(q.part, byUnit);
    const key = q.passage_id ?? q.id;
    const u = byUnit.get(key) ?? { text: q.passage_id ? (psgText.get(q.passage_id) ?? '') : '', tests: new Set<string>() };
    const opts = Array.isArray(q.options) ? q.options.map((o: any) => o?.text ?? '').join('\n') : '';
    u.text += `\n${clean(q.stem)}\n${clean(opts)}\n${clean(q.transcript)}`;
    (testsOf.get(q.id) ?? []).forEach((t) => u.tests.add(t));
    byUnit.set(key, u);
  }

  // Đếm từ khoá theo Part
  const VI = /[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i;
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
  const stats = new Map<string, Map<string, Stat>>();
  for (const [part, byUnit] of units) {
    const m = new Map<string, Stat>();
    stats.set(part, m);
    // câu mẫu lặp ở nhiều đơn vị (hướng dẫn, "You should spend about 40 minutes…") → bỏ
    const freq = new Map<string, number>();
    for (const u of byUnit.values()) new Set(splitSentences(u.text).map(norm)).forEach((k) => freq.set(k, (freq.get(k) ?? 0) + 1));
    const tmplMin = Math.max(4, Math.ceil(byUnit.size * 0.015));
    for (const [uid, u] of byUnit) {
      const seen = new Set<string>();
      for (const sent of splitSentences(u.text)) {
        if (VI.test(sent) || (freq.get(norm(sent)) ?? 0) >= tmplMin) continue;
        const raw = tokens(sent);
        if (!raw.length) continue;
        const lem = raw.map((t) => lemma(t, lex));
        const hits: string[] = [];
        lem.forEach((l, i) => {
          if (l && !STOP.has(l) && !STOP.has(raw[i]) && l.length > 2) hits.push(l);
        });
        // cụm 2–4 từ: khớp nguyên dạng hoặc từ đầu đưa về gốc (carried out → carry out)
        for (let n = 2; n <= 4; n++)
          for (let i = 0; i + n <= raw.length; i++) {
            const a = raw.slice(i, i + n).join(' ');
            const b = [lem[i] ?? raw[i], ...raw.slice(i + 1, i + n)].join(' ');
            if (phrases.has(a)) hits.push(a);
            else if (phrases.has(b)) hits.push(b);
          }
        for (const h of hits) {
          const s = m.get(h) ?? { units: new Set(), tests: new Set(), example: null };
          if (!seen.has(h)) {
            s.units.add(uid);
            u.tests.forEach((t) => s.tests.add(t));
            seen.add(h);
          }
          // ví dụ: câu trong đề vừa độ dài, ưu tiên câu đủ chữ (không có chỗ trống ___) rồi tới câu ngắn
          const gap = (x: string) => (/_{2,}|\.{4,}|-{3,}/.test(x) ? 1 : 0);
          if (sent.length >= 25 && sent.length <= 170 && /^[A-Z"']/.test(sent) && (!s.example || gap(sent) < gap(s.example) || (gap(sent) === gap(s.example) && sent.length < s.example.length))) s.example = sent;
          m.set(h, s);
        }
      }
    }
  }

  const unitCount = (p: string) => units.get(p)?.size ?? 1;
  const result: { deck: (typeof DECKS)[number]; words: { key: string; df: number; tests: number; score: number; example: string | null }[] }[] = [];
  for (const deck of DECKS) {
    const m = stats.get(deck.part);
    if (!m) continue;
    const peers = DECKS.filter((d) => d.exam === deck.exam).map((d) => d.part);
    const n = unitCount(deck.part);
    const minDf = n >= 300 ? 4 : n >= 60 ? 3 : 2;
    const scored = [...m.entries()]
      .map(([key, s]) => {
        const e = lex.get(key)!;
        const df = s.units.size;
        const rate = df / n;
        const total = peers.reduce((a, p) => a + (stats.get(p)?.get(key)?.units.size ?? 0) / unitCount(p), 0);
        const spec = rate / Math.max(total, 1e-9); // 1/số Part … 1
        const isPhrase = key.includes(' ');
        // từ quá cơ bản (A1/A2) chỉ giữ khi rất đặc trưng cho Part (vd. Part 1: ladder, shelf…)
        const basic = e.level === 'A1' || (e.level === 'A2' && spec < 0.45);
        const score = Math.log(1 + df) * (0.35 + spec) * (isPhrase ? 1.25 : 1);
        return { key, df, tests: s.tests.size, score: basic ? 0 : score, example: s.example };
      })
      .filter((w) => w.score > 0 && w.df >= minDf)
      .sort((a, b) => b.score - a.score)
      .slice(0, deck.take);
    result.push({ deck, words: scored });
    console.log(`${deck.part.padEnd(9)} ${String(n).padStart(5)} đơn vị → ${scored.length} từ: ${scored.slice(0, 18).map((w) => `${w.key}(${w.df})`).join(', ')}`);
  }
  if (DRY) return;

  for (const [i, { deck, words }] of result.entries()) {
    if (!words.length) continue;
    const topic = await prisma.vocabTopic.upsert({
      where: { slug: deck.slug },
      create: { slug: deck.slug, name: deck.name, icon: deck.icon, themeGradient: GRADIENTS[i % GRADIENTS.length], examType: deck.exam, isFree: true, orderIndex: 200 + i },
      update: { name: deck.name, icon: deck.icon, examType: deck.exam, deletedAt: null, orderIndex: 200 + i },
    });
    const existing = await prisma.word.findMany({ where: { topicId: topic.id }, select: { id: true, headword: true, _count: { select: { srsCardWords: true } } } });
    const byHead = new Map(existing.map((w) => [w.headword.toLowerCase(), w]));
    const keep = new Set<string>();
    const creates: Prisma.WordCreateManyInput[] = [];
    for (const [idx, w] of words.entries()) {
      const e = lex.get(w.key)!;
      const data = {
        headword: e.headword.slice(0, 80),
        pos: (e.pos || '').slice(0, 12),
        ipaUk: e.ipaUk?.slice(0, 80) ?? null,
        ipaUs: e.ipaUs?.slice(0, 80) ?? null,
        meaningVi: e.meaningVi,
        meaningEn: e.meaningEn,
        // ví dụ lấy từ chính đề thi; không có thì dùng ví dụ trong kho từ (kèm bản dịch)
        exampleEn: w.example ?? e.exampleEn,
        exampleVi: w.example ? null : e.exampleVi,
        audioUrl: e.audioUrl,
        imageUrl: e.imageUrl,
        level: (e.level && /^(A1|A2|B1|B2|C1|C2)$/.test(e.level) ? e.level : null) as never,
        orderInTopic: idx + 1,
      };
      const old = byHead.get(e.headword.toLowerCase());
      if (old) {
        keep.add(old.id);
        await prisma.word.update({ where: { id: old.id }, data });
      } else creates.push({ ...data, topicId: topic.id });
    }
    if (creates.length) await prisma.word.createMany({ data: creates });
    // rớt hạng: xoá nếu chưa ai học, còn thẻ ôn thì giữ ở cuối bộ
    const drop = existing.filter((w) => !keep.has(w.id));
    const del = drop.filter((w) => w._count.srsCardWords === 0).map((w) => w.id);
    if (del.length) await prisma.word.deleteMany({ where: { id: { in: del } } });
    const count = await prisma.word.count({ where: { topicId: topic.id } });
    await prisma.vocabTopic.update({ where: { id: topic.id }, data: { wordsCount: count } });
    console.log(`✓ ${deck.slug}: ${count} từ (+${creates.length}, −${del.length})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
