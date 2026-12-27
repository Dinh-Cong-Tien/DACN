/**
 * Chấm shadowing: so câu mẫu với lời nhận dạng được (Web Speech API) theo từng từ — dãy con chung dài nhất (LCS),
 * bỏ dấu câu / hoa thường, coi số viết bằng chữ và chữ số là một ("7" = "seven"), viết tắt = dạng đầy đủ ("I'm" = "I am").
 */
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const CONTRACT: Record<string, string> = { "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are', "it's": 'it is', "that's": 'that is', "there's": 'there is', "what's": 'what is', "he's": 'he is', "she's": 'she is', "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'can not', cannot: 'can not', "won't": 'will not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "i've": 'i have', "we've": 'we have', "you've": 'you have', "i'll": 'i will', "you'll": 'you will', "we'll": 'we will', "i'd": 'i would', "let's": 'let us', gonna: 'going to', wanna: 'want to' };

/** Tách câu thành từ chuẩn hoá để so (giữ vị trí từ gốc để tô màu) */
export function tokens(text: string): { raw: string; norm: string[] }[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      const w = raw.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']/g, '').replace(/^'+|'+$/g, '');
      const full = CONTRACT[w] ?? w;
      return { raw, norm: full ? full.split(' ').map((x) => (/^\d+$/.test(x) && NUM[+x] ? NUM[+x] : x)) : [] };
    });
}

export interface ShadowResult {
  /** 0–100: tỉ lệ từ của câu mẫu nói đúng */
  score: number;
  /** theo từng từ gốc của câu mẫu: true = nói đúng */
  words: { raw: string; ok: boolean }[];
}

export function scoreShadow(reference: string, spoken: string): ShadowResult {
  const ref = tokens(reference);
  const flat: { w: string; i: number }[] = ref.flatMap((t, i) => t.norm.map((w) => ({ w, i })));
  const said = tokens(spoken).flatMap((t) => t.norm);
  const n = flat.length;
  const m = said.length;
  // LCS
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = flat[i].w === said[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Set<number>();
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (flat[i].w === said[j]) (hit.add(i), i++, j++);
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  // từ gốc đúng khi mọi phần chuẩn hoá của nó khớp
  const words = ref.map((t, i) => ({ raw: t.raw, ok: t.norm.length === 0 || flat.every((f, k) => f.i !== i || hit.has(k)) }));
  return { score: n ? Math.round((hit.size / n) * 100) : 0, words };
}
