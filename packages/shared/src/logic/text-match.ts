/**
 * So khớp câu gõ với câu mẫu theo từ (dãy con chung có trọng số — weighted LCS), dùng cho luyện dịch.
 * Điểm = F1 giữa độ phủ câu mẫu (recall) và độ đúng của câu gõ (precision) → gõ thiếu hay thừa đều bị trừ.
 * Không phạt cách viết khác mà vẫn đúng:
 *   - hoa/thường, dấu câu, dạng viết tắt (don't = do not…)
 *   - chính tả Anh – Mỹ (behaviour = behavior, organise = organize, centre = center…)
 *   - từ đồng nghĩa thông dụng (big = large, buy = purchase, children = kids…) → tính đủ điểm, đánh dấu "đồng nghĩa"
 *   - khác dạng từ (develop / developed / development) → tính nửa điểm, đánh dấu "sai dạng từ"
 */
const CONTRACTIONS: [RegExp, string][] = [
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/n't\b/g, ' not'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
  [/'d\b/g, ' would'],
  [/'m\b/g, ' am'],
  [/\bit's\b/g, 'it is'],
  [/\bthat's\b/g, 'that is'],
  [/\bthere's\b/g, 'there is'],
  [/\bwhat's\b/g, 'what is'],
  [/\b(he|she)'s\b/g, '$1 is'],
];

export const wordsOf = (s: string) => {
  let t = s.toLowerCase().replace(/[’‘`]/g, "'");
  for (const [re, to] of CONTRACTIONS) t = t.replace(re, to);
  return t.replace(/[^a-z0-9'\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);
};

/** Chính tả Anh → Mỹ */
const SPELL: Record<string, string> = { programme: 'program', programmes: 'programs', centre: 'center', centres: 'centers', metre: 'meter', theatre: 'theater', travelling: 'traveling', travelled: 'traveled', traveller: 'traveler', cancelled: 'canceled', labelled: 'labeled', grey: 'gray', tyre: 'tire', cheque: 'check', enrol: 'enroll', fulfil: 'fulfill', ageing: 'aging', analyse: 'analyze', practise: 'practice', licence: 'license', defence: 'defense', offence: 'offense' };
const spell = (w: string) => SPELL[w] ?? w.replace(/our(s?)$/, 'or$1').replace(/is(e|es|ed|ing|ation|ations)$/, 'iz$1').replace(/yse(s|d)?$/, 'yze$1');

/** Nhóm từ đồng nghĩa thông dụng trong bài dịch VSTEP (mỗi từ quy về từ đầu nhóm) */
const SYN_GROUPS = [
  'big large huge',
  'small little tiny',
  'buy purchase',
  'children kids',
  'child kid',
  'begin start commence',
  'began started',
  'begun started',
  'end finish',
  'help assist aid',
  'helps assists',
  'helped assisted',
  'important significant crucial vital essential',
  'many numerous',
  'often frequently',
  'quick fast rapid',
  'quickly rapidly fast',
  'get obtain receive',
  'show demonstrate indicate',
  'shows demonstrates indicates',
  'think believe',
  'job occupation',
  'jobs occupations',
  'house home',
  'choose select pick',
  'chose selected picked',
  'maybe perhaps',
  'also additionally',
  'however nevertheless nonetheless',
  'because since',
  'so therefore thus hence',
  'increase rise grow',
  'increased rose grew',
  'reduce decrease lower cut',
  'reduced decreased lowered',
  'problem issue',
  'problems issues',
  'people individuals persons',
  'try attempt',
  'tried attempted',
  'need require',
  'needs requires',
  'enough sufficient',
  'whole entire',
  'nearly almost',
  'mainly mostly chiefly primarily',
  'approximately roughly around',
  'answer reply respond',
  'ask inquire',
  'allow permit let',
  'happen occur',
  'happened occurred',
  'student learner',
  'students learners',
  'teacher instructor',
  'teachers instructors',
  'firm company business',
  'companies firms businesses',
  'aim goal objective',
  'way method approach',
  'ways methods approaches',
  'benefit advantage',
  'benefits advantages',
  'drawback disadvantage downside',
  'drawbacks disadvantages downsides',
  'harmful damaging detrimental',
  'useful helpful beneficial',
  'modern contemporary',
  'old elderly',
  'rich wealthy',
  'poor impoverished',
  'large-scale extensive',
];
const SYN = new Map<string, string>();
for (const g of SYN_GROUPS) {
  const [head, ...rest] = g.split(' ');
  for (const w of rest) if (!SYN.has(w)) SYN.set(w, head);
}
/** Dạng gốc gần đúng để nhận ra cùng họ từ khác dạng (develop / developed / developing / development) */
const stemOf = (w: string) => (w.length <= 4 ? w : w.replace(/(ments?|ness|ations?|ions?|ingly|ing|edly|ed|ers?|ies|ily|ly|es|s|ive|al|ity)$/, '').replace(/(e|y|i)$/, ''));

type Tok = { raw: string; sp: string; canon: string; stem: string };
const tok = (w: string): Tok => {
  // sở hữu cách không tính là khác từ: children's = children, kids' = kids
  const sp = spell(w.replace(/'s$|'$/, ''));
  return { raw: w, sp, canon: SYN.get(sp) ?? sp, stem: stemOf(sp) };
};
/** 1 = cùng từ / đồng nghĩa · 0.5 = cùng họ từ khác dạng · 0 = khác */
const sim = (a: Tok, b: Tok) => (a.sp === b.sp || a.canon === b.canon ? 1 : a.stem.length >= 3 && a.stem === b.stem ? 0.5 : 0);

/** Dãy con chung có trọng số; trả về mức khớp của từng vị trí a, b */
function wlcs(a: Tok[], b: Tok[]) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) {
      const s = sim(a[i], b[j]);
      dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1], s ? dp[i + 1][j + 1] + s : 0);
    }
  const ma = new Array<number>(n).fill(0);
  const mb = new Array<number>(m).fill(0);
  for (let i = 0, j = 0; i < n && j < m; ) {
    const s = sim(a[i], b[j]);
    if (s && dp[i][j] === dp[i + 1][j + 1] + s) {
      ma[i] = mb[j] = s;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { ma, mb, len: dp[0][0] };
}

export type WordMark = 'ok' | 'synonym' | 'form' | 'missing';
export interface SentenceMatch {
  /** 0–100 */
  score: number;
  /** từ của câu mẫu (giữ chữ gốc) + mức khớp: ok (đúng) · synonym (bạn dùng từ đồng nghĩa) · form (sai dạng từ) · missing (thiếu / khác) */
  reference: { word: string; ok: boolean; mark: WordMark; yours?: string }[];
  /** từ của câu gõ không có trong câu mẫu */
  extra: string[];
}

export function matchSentence(model: string, typed: string): SentenceMatch {
  const shown = model.split(/\s+/).filter(Boolean);
  // so khớp theo từng từ hiển thị của câu mẫu (mỗi từ hiển thị có thể tách thành nhiều từ chuẩn hoá: don't → do not)
  const refUnits = shown.map((w) => wordsOf(w).map(tok));
  const ref = refUnits.flat();
  const got = wordsOf(typed).map(tok);
  const { ma, mb, len } = wlcs(ref, got);
  // vị trí khớp trong câu gõ của từng từ mẫu (để biết bạn đã dùng từ nào thay)
  const pairOf = new Map<number, number>();
  {
    let j = 0;
    ma.forEach((s, i) => {
      if (!s) return;
      while (j < got.length && !mb[j]) j++;
      pairOf.set(i, j++);
    });
  }
  let k = 0;
  const reference = shown.map((word, wi) => {
    const units = refUnits[wi];
    const idx = units.map((_, u) => k + u);
    k += units.length;
    if (!units.length) return { word, ok: true, mark: 'ok' as WordMark };
    const scores = idx.map((i) => ma[i]);
    if (scores.some((s) => !s)) return { word, ok: false, mark: 'missing' as WordMark };
    if (scores.some((s) => s < 1)) return { word, ok: false, mark: 'form' as WordMark, yours: idx.map((i) => got[pairOf.get(i)!]?.raw).join(' ') };
    const same = idx.every((i) => got[pairOf.get(i)!]?.sp === ref[i].sp);
    return same ? { word, ok: true, mark: 'ok' as WordMark } : { word, ok: true, mark: 'synonym' as WordMark, yours: idx.map((i) => got[pairOf.get(i)!]?.raw).join(' ') };
  });
  const extra = got.filter((_, j) => !mb[j]).map((t) => t.raw);
  const recall = ref.length ? len / ref.length : 0;
  const precision = got.length ? len / got.length : 0;
  const score = recall + precision ? Math.round(((2 * recall * precision) / (recall + precision)) * 100) : 0;
  return { score, reference, extra };
}

/** Chuẩn hoá đáp án tự gõ (câu điền / viết lại / sắp xếp): chữ thường, nháy cong → thẳng, gộp khoảng trắng, bỏ dấu câu cuối */
export function normalizeTypedAnswer(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?;:,\s]+$/g, '')
    .trim();
}

/** Đáp án gõ khớp một trong các đáp án chấp nhận ("a | b" hoặc mảng) */
export function typedAnswerMatches(given: string | null | undefined, accepted: string | string[]): boolean {
  if (!given?.trim()) return false;
  const list = (Array.isArray(accepted) ? accepted : accepted.split(' | ')).map(normalizeTypedAnswer).filter(Boolean);
  return list.includes(normalizeTypedAnswer(given));
}
