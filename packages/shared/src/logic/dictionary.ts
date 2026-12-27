/**
 * Tra từ chịu lỗi (dùng chung FE + BE):
 *  - lemmasOf: các dạng gốc có thể (elevators → elevator, went → go, studied → study);
 *  - rankCorrections: xếp hạng ứng viên sửa lỗi gõ kiểu "Có phải bạn muốn tìm" của Google:
 *    ít lỗi gõ (Damerau) > đọc giống nhau (metaphone) > giống chuỗi (trigram) > từ thông dụng.
 */
import { editDistance } from './fuzzy-search';

/** Động từ / danh từ bất quy tắc hay gặp trong TOEIC / VSTEP → dạng gốc */
const IRREGULAR: Record<string, string> = {
  went: 'go', gone: 'go', was: 'be', were: 'be', been: 'be', am: 'be', is: 'be', are: 'be', had: 'have', has: 'have', did: 'do', done: 'do', does: 'do',
  made: 'make', took: 'take', taken: 'take', gave: 'give', given: 'give', got: 'get', gotten: 'get', came: 'come', saw: 'see', seen: 'see',
  knew: 'know', known: 'know', thought: 'think', told: 'tell', said: 'say', found: 'find', left: 'leave', felt: 'feel', kept: 'keep', held: 'hold',
  brought: 'bring', bought: 'buy', built: 'build', sent: 'send', spent: 'spend', lent: 'lend', meant: 'mean', met: 'meet', paid: 'pay', sold: 'sell',
  stood: 'stand', understood: 'understand', wrote: 'write', written: 'write', spoke: 'speak', spoken: 'speak', chose: 'choose', chosen: 'choose',
  began: 'begin', begun: 'begin', ran: 'run', drove: 'drive', driven: 'drive', rode: 'ride', ridden: 'ride', ate: 'eat', eaten: 'eat', drank: 'drink',
  drunk: 'drink', flew: 'fly', flown: 'fly', grew: 'grow', grown: 'grow', drew: 'draw', drawn: 'draw', threw: 'throw', thrown: 'throw', wore: 'wear',
  worn: 'wear', forgot: 'forget', forgotten: 'forget', fell: 'fall', fallen: 'fall', rose: 'rise', risen: 'rise', led: 'lead', lost: 'lose', won: 'win',
  taught: 'teach', caught: 'catch', fought: 'fight', sought: 'seek', slept: 'sleep', swept: 'sweep', hung: 'hang', shot: 'shoot', struck: 'strike',
  broke: 'break', broken: 'break', woke: 'wake', woken: 'wake', hid: 'hide', hidden: 'hide', bit: 'bite', bitten: 'bite', shook: 'shake', shaken: 'shake',
  overtook: 'overtake', undertook: 'undertake', withdrew: 'withdraw', withdrawn: 'withdraw', forbade: 'forbid', forbidden: 'forbid', arose: 'arise',
  arisen: 'arise', sank: 'sink', sunk: 'sink', sang: 'sing', sung: 'sing', swam: 'swim', swum: 'swim', rang: 'ring', rung: 'ring', dealt: 'deal',
  children: 'child', men: 'man', women: 'woman', people: 'person', feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose', analyses: 'analysis',
  crises: 'crisis', criteria: 'criterion', phenomena: 'phenomenon', data: 'datum', better: 'good', best: 'good', worse: 'bad', worst: 'bad',
  further: 'far', farther: 'far', less: 'little', least: 'little', more: 'many', most: 'many',
};

/** Dạng gốc bất quy tắc (went → go, children → child); không có → undefined */
export const irregularRoot = (w: string): string | undefined => IRREGULAR[w.toLowerCase().trim()];

/** Các dạng gốc có thể của một từ (bản thân từ đứng đầu) */
export function lemmasOf(word: string): string[] {
  const w = word.toLowerCase().trim();
  const out = [w];
  const add = (x: string) => x.length > 1 && !out.includes(x) && out.push(x);
  if (IRREGULAR[w]) add(IRREGULAR[w]);
  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ves')) {
    add(w.slice(0, -3) + 'f');
    add(w.slice(0, -3) + 'fe');
  }
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ed')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    if (/(.)\1ed$/.test(w)) add(w.slice(0, -3));
  }
  if (w.endsWith('ing')) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + 'e');
    if (/(.)\1ing$/.test(w)) add(w.slice(0, -4));
    if (w.endsWith('ying')) add(w.slice(0, -4) + 'ie');
  }
  if (w.endsWith('ier')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('iest')) add(w.slice(0, -4) + 'y');
  if (w.endsWith('er')) add(w.slice(0, -2));
  if (w.endsWith('est')) add(w.slice(0, -3));
  if (w.endsWith('ily')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ly')) add(w.slice(0, -2));
  return out;
}

/** Có ký tự tiếng Việt (dấu / đ) → coi là tra nghĩa tiếng Việt */
export const isVietnameseQuery = (q: string) => /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(q);

/** Chuẩn hoá từ khoá tra: chữ thường, bỏ ký tự lạ ở 2 đầu, gộp khoảng trắng */
export const normalizeLookup = (q: string) =>
  q
    .toLowerCase()
    .replace(/[“”"'`’‘]/g, "'")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Chuẩn hoá theo âm để so lỗi gõ "viết theo cách đọc": ph→f, ck/c(a,o,u)→k, chữ đôi → chữ đơn… (fone ≈ phone, adress ≈ address) */
export function phoneticKey(w: string): string {
  return w
    .toLowerCase()
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/c(?=[aou])/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/wh/g, 'w')
    .replace(/gh(?=t)/g, '')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/(?<=.)e$/, '');
}

export interface CorrectionCandidate {
  word: string;
  /** độ giống pg_trgm 0–1 */
  similarity?: number;
  /** đọc giống từ khoá (double metaphone trùng) */
  soundsLike?: boolean;
  /** độ thông dụng: số bộ từ / số lần xuất hiện */
  frequency?: number;
}

/**
 * Xếp hạng ứng viên sửa lỗi gõ; trả về danh sách đã lọc rác, tốt nhất trước.
 * Cho phép tối đa 1 lỗi (từ ≤ 4 chữ), 2 lỗi (5–8 chữ), 3 lỗi (≥ 9 chữ) — riêng ứng viên đọc giống được nới thêm 1.
 */
export function rankCorrections(query: string, cands: CorrectionCandidate[]): { word: string; distance: number; score: number }[] {
  const q = normalizeLookup(query);
  const budget = q.length <= 4 ? 1 : q.length <= 8 ? 2 : 3;
  const seen = new Set<string>();
  return cands
    .filter((c) => {
      const k = c.word.toLowerCase();
      if (seen.has(k) || k === q) return false;
      seen.add(k);
      return true;
    })
    .map((c) => {
      const w = c.word.toLowerCase();
      // lỗi gõ theo âm (fone → phone) tính như gõ gần đúng: lấy khoảng cách nhỏ hơn giữa chữ viết và khoá âm
      const distance = Math.min(editDistance(q, w, budget + 2), editDistance(phoneticKey(q), phoneticKey(w), budget + 2));
      const allow = budget + (c.soundsLike ? 1 : 0);
      if (distance > allow) return { word: c.word, distance, score: -1 };
      const score =
        (allow + 1 - distance) * 10 + // ít lỗi gõ nhất quan trọng nhất
        (c.soundsLike ? 6 : 0) +
        (c.similarity ?? 0) * 5 +
        (w[0] === q[0] ? 2 : 0) + // hiếm khi gõ sai chữ đầu
        Math.min(3, Math.log2(1 + (c.frequency ?? 0))) -
        Math.abs(w.length - q.length) * 0.3;
      return { word: c.word, distance, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}
