/**
 * Câu chưa có lời giải (TOEIC Part 7 tiếng Anh, VSTEP Reading / Listening …): tìm CÂU BẰNG CHỨNG trong đoạn văn / transcript
 * — câu chứa nhiều từ khoá của đáp án đúng (và của câu hỏi) nhất, trừ điểm nếu khớp đáp án sai nhiều hơn.
 * Thuần thuật toán (không cần AI): TF-IDF trên các câu của chính đoạn văn + chuẩn hoá từ (bỏ đuôi -s/-ed/-ing…), bỏ từ dừng.
 * Trả về tối đa 2 câu kèm từ khoá khớp để giao diện tô đậm — học viên tự thấy "vì sao đúng" ngay trong bài.
 */
export interface Evidence {
  /** câu bằng chứng theo thứ tự xuất hiện trong bài */
  sentences: string[];
  /** từ (dạng gốc trong câu) khớp với đáp án đúng / câu hỏi — để tô đậm */
  keywords: string[];
  /** 0–1: độ chắc (thấp → giao diện ghi "đoạn liên quan" thay vì "bằng chứng") */
  confidence: number;
  /** CONTEXT: câu hỏi từ vựng / quy chiếu — câu chứa từ được hỏi · ANSWER: câu chứa ý của đáp án đúng */
  kind?: 'ANSWER' | 'CONTEXT';
}

const NUM: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20', thirty: '30', forty: '40', fifty: '50', hundred: '100' };
/** câu hỏi phủ định: đáp án đúng là ý KHÔNG có trong bài → không có câu bằng chứng */
const NEGATIVE_Q = /\b(NOT|EXCEPT|LEAST)\b|\bnot (true|mentioned|stated|included|correct|discussed|given|indicated)\b|\bexcept\b/;
/** "The word “X” in paragraph 3 …" / "… “X” refers to" → từ cần tìm */
const QUOTED = /["“']([^"”']{2,40})["”']/;

const STOP = new Set(
  'a an the and or but if of to in on at for from by with about as into over after before under between through during without within than then so such that this these those there here it its it\'s is are was were be been being am do does did done have has had having will would shall should can could may might must not no nor only own same too very just also more most other some any each few all both what which who whom whose when where why how i me my we our you your he him his she her they them their us one ones'
    .split(' '),
);

/** chuẩn hoá từ: chữ thường, bỏ đuôi số nhiều / quá khứ / tiếp diễn đơn giản */
export function stem(w: string): string {
  let x = w.toLowerCase().replace(/[’']/g, '');
  if (NUM[x]) return NUM[x];
  // 1) biến tố: số nhiều / quá khứ / tiếp diễn
  if (x.length > 5 && x.endsWith('ing')) x = x.slice(0, -3);
  else if (x.length > 4 && x.endsWith('ied')) x = x.slice(0, -3) + 'y';
  else if (x.length > 4 && x.endsWith('ed')) x = x.slice(0, -2);
  else if (x.length > 4 && x.endsWith('ies')) x = x.slice(0, -3) + 'y';
  else if (x.length > 3 && x.endsWith('es') && /(ss|sh|ch|x|z)es$/.test(x)) x = x.slice(0, -2);
  else if (x.length > 3 && x.endsWith('s') && !x.endsWith('ss')) x = x.slice(0, -1);
  // 2) phái sinh: information → inform, protection → protect (= protecting), tradition → tradit (= traditions), quickly → quick
  if (x.length > 8 && x.endsWith('ation')) x = x.slice(0, -5);
  else if (x.length > 6 && x.endsWith('tion')) x = x.slice(0, -3);
  else if (x.length > 5 && x.endsWith('ly') && !x.endsWith('ply')) x = x.slice(0, -2);
  if (x.length > 4 && x.endsWith('e')) x = x.slice(0, -1);
  return x;
}

const words = (t: string) => (t.match(/[A-Za-z][A-Za-z'’-]*|\d+/g) ?? []).filter((w) => w.length > 1 && !STOP.has(w.toLowerCase()));
const terms = (t: string) => new Set(words(t).map(stem));

/** tách câu: dấu chấm/hỏi/than + khoảng trắng, xuống dòng; bỏ dòng markdown trang trí, giữ câu ≥ 3 từ */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split(/\n+/)
    .flatMap((line) => line.replace(/^[>#*\-\s]+/, '').split(/(?<=[.!?])\s+(?=["'“A-Z0-9(])/))
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 3);
}

/** "paragraph 3" → chỉ đoạn thứ 3 (đoạn = khối cách nhau dòng trống); không có / vượt số đoạn → cả bài */
function scopeText(text: string, stem: string): string {
  const m = /paragraph\s+(\d+)/i.exec(stem);
  if (!m) return text;
  const paras = text.replace(/\r/g, '').split(/\n\s*\n/).map((x) => x.trim()).filter((x) => x && !/^#/.test(x));
  return paras[Number(m[1]) - 1] ?? text;
}

export function findEvidence(i: { text: string; stem: string; options: { key: string; text: string }[]; correctKey: string }): Evidence | null {
  if (NEGATIVE_Q.test(i.stem)) return null;
  const scoped = scopeText(i.text, i.stem);
  // câu hỏi từ vựng / quy chiếu: câu chứa đúng từ được hỏi là ngữ cảnh để đoán nghĩa
  const quoted = QUOTED.exec(i.stem)?.[1]?.trim();
  if (quoted && /\b(word|phrase|refers?|closest|meaning|means)\b/i.test(i.stem)) {
    const hit = splitSentences(scoped).find((s) => s.toLowerCase().includes(quoted.toLowerCase())) ?? splitSentences(i.text).find((s) => s.toLowerCase().includes(quoted.toLowerCase()));
    if (hit) return { sentences: [hit], keywords: [quoted], confidence: 0.9, kind: 'CONTEXT' };
  }
  const stemT = terms(i.stem);
  // bỏ câu chính là câu hỏi (Listening: audio đọc lại câu hỏi)
  const sents = splitSentences(scoped).filter((s) => {
    const st = terms(s);
    const shared = [...st].filter((t) => stemT.has(t)).length;
    return !(st.size && shared / st.size >= 0.75 && shared / Math.max(1, stemT.size) >= 0.75);
  });
  if (sents.length < 2) return null;
  const sentTerms = sents.map(terms);
  // IDF trong phạm vi bài: từ xuất hiện ở mọi câu (vd tên công ty) ít giá trị phân biệt
  const df = new Map<string, number>();
  for (const st of sentTerms) for (const t of st) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => Math.log(1 + sents.length / (df.get(t) ?? sents.length + 1));
  const correct = i.options.find((o) => o.key === i.correctKey);
  if (!correct) return null;
  const qT = terms(i.stem);
  const cT = terms(correct.text);
  const wrongT = new Set(i.options.filter((o) => o.key !== i.correctKey).flatMap((o) => [...terms(o.text)]).filter((t) => !cT.has(t)));

  const scored = sentTerms.map((st, k) => {
    let s = 0;
    for (const t of st) {
      if (cT.has(t)) s += 2 * idf(t);
      if (qT.has(t)) s += 1 * idf(t);
      if (wrongT.has(t)) s -= 0.6 * idf(t);
    }
    return { k, s };
  });
  const best = [...scored].sort((a, b) => b.s - a.s);
  if (best[0].s <= 0) return null;
  // câu thứ 2 chỉ lấy khi đủ mạnh (≥ 60% câu tốt nhất) và nằm gần (bằng chứng thường liền nhau)
  const pick = [best[0]];
  if (best[1] && best[1].s >= best[0].s * 0.6 && Math.abs(best[1].k - best[0].k) <= 2) pick.push(best[1]);
  pick.sort((a, b) => a.k - b.k);
  const chosen = pick.map((p) => sents[p.k]);
  const want = new Set([...cT, ...qT]);
  const keywords = [...new Set(chosen.flatMap((s) => words(s).filter((w) => want.has(stem(w)))))];
  // độ chắc: phần từ khoá của đáp án đúng có mặt trong câu bằng chứng + khoảng cách với câu xếp sau
  const covered = cT.size ? [...cT].filter((t) => pick.some((p) => sentTerms[p.k].has(t))).length / cT.size : 0;
  const margin = best[1] ? (best[0].s - best[1].s) / best[0].s : 1;
  const confidence = Math.round(Math.min(1, covered * 0.7 + margin * 0.3) * 100) / 100;
  return { sentences: chosen, keywords, confidence, kind: 'ANSWER' };
}
