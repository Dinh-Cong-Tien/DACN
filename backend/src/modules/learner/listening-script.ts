/**
 * Script nghe TOEIC = lời đọc trong chính file audio của câu (chỉ trả khi xem lại bài / đã có đáp án):
 *   Part 1/2 — questions.transcript (chép từ audio của câu): "Câu hỏi: …" (P2) + "(A) …" "(B) …" …
 *   Part 3/4 — passages.transcript (chép từ audio của đoạn): lời thoại + "Question 32: …" (phần đọc câu hỏi).
 * Câu chưa có bản chép audio → dựng tạm từ câu hỏi + phương án (là đúng những gì audio đọc) và đánh dấu source = 'text'.
 * Bản dịch lấy từ translation_vi (P1/P2). Transcript cũ dạng "[Bản dịch] …" (chỉ là bản dịch câu hỏi) bị bỏ qua.
 */
import type { ExamPart, Passage, Question } from '@prisma/client';

export type ScriptLine = { label?: string; en: string; vi?: string; kind?: 'question' | 'option' | 'talk' };

/** transcript thật (tiếng Anh) — loại bản dịch tạm "[Bản dịch] …" do dữ liệu nguồn không kèm lời thoại */
export const realTranscript = (t?: string | null) => (t && !t.trimStart().startsWith('[') ? t : null);

const SPEAKER = /^(Man|Woman|Men|Women|M|W|Speaker\s*\d*|Narrator|Announcer)\s*(\d*)\s*:\s*/i;
const QUESTION = /^(?:Question|Number)\s+(\d{1,3})\s*[:.]\s*/i;
const OPTION = /^\(([A-D])\)\s*/;
const ASK = /^Câu hỏi\s*:\s*/;

/** Mỗi dòng một câu; nhận nhãn: "Man:" / "Question 32:" / "(A)" / "Câu hỏi:" */
export function transcriptLines(t: string): ScriptLine[] {
  return t
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof)\.[ \t]*\n\s*/g, '$1. ') // dữ liệu nguồn hay xuống dòng sau danh xưng ("Ms.\nLarkin")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l): ScriptLine => {
      let m = QUESTION.exec(l);
      if (m) return { label: `Câu ${m[1]}`, en: l.slice(m[0].length).trim(), kind: 'question' };
      m = OPTION.exec(l);
      if (m) return { label: `(${m[1]})`, en: l.slice(m[0].length).trim(), kind: 'option' };
      m = ASK.exec(l);
      if (m) return { label: 'Câu hỏi', en: l.slice(m[0].length).trim(), kind: 'question' };
      m = SPEAKER.exec(l);
      if (m) return { label: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}${m[2] ? ` ${m[2]}` : ''}`, en: l.slice(m[0].length).trim(), kind: 'talk' };
      return { en: l, kind: 'talk' };
    });
}

/** "(A) …\n\n(B) …" / "Câu hỏi\n\n(A) …" → { head, byKey } */
function viLines(vi?: string | null) {
  const out: { head?: string; byKey: Record<string, string> } = { byKey: {} };
  if (!vi) return out;
  for (const raw of vi.split(/\n+/)) {
    const l = raw.trim();
    if (!l) continue;
    const m = /^\(?([A-D])[).]\s*(.+)$/.exec(l);
    if (m) out.byKey[m[1]] = m[2].trim();
    else if (!out.head) out.head = l;
  }
  return out;
}
const isEn = (t?: string) => !!t && !/[à-ỹđ]/i.test(t);

export type Script = { source: 'audio' | 'text'; lines: ScriptLine[] };

export function scriptOf(q: Pick<Question, 'part' | 'stem' | 'options' | 'translationVi'> & { transcript?: string | null; passage?: Pick<Passage, 'transcript'> | null }): Script | null {
  const part = q.part as ExamPart;
  const opts = (q.options as { key: string; text: string }[] | null) ?? [];
  if (part === 'TOEIC_P1' || part === 'TOEIC_P2') {
    const vi = viLines(q.translationVi);
    const viOf = (l: ScriptLine) => {
      const t = l.kind === 'question' ? vi.head : l.label ? vi.byKey[l.label.replace(/[()]/g, '')] : undefined;
      return isEn(t) ? undefined : t;
    };
    // 1) bản chép từ audio của câu
    if (q.transcript?.trim()) {
      const lines = transcriptLines(q.transcript).map((l) => ({ ...l, vi: viOf(l) }));
      if (lines.length) return { source: 'audio', lines };
    }
    // 2) chưa có bản chép audio → câu hỏi + phương án (đúng nội dung audio đọc)
    const qLine = /^Q:\s*(.+)$/.exec(vi.head ?? '');
    const lines: ScriptLine[] = part === 'TOEIC_P2' ? [qLine ? { label: 'Câu hỏi', en: qLine[1].trim(), kind: 'question' } : { label: 'Câu hỏi', en: q.stem, vi: vi.head, kind: 'question' }] : [];
    for (const o of opts) {
      const text = o.text?.trim();
      if (!text) continue;
      const alt = vi.byKey[o.key];
      const en = isEn(alt) && alt!.length > text.length && alt!.startsWith(text.replace(/[’']$/, '')) ? alt! : text;
      lines.push({ label: `(${o.key})`, en, vi: isEn(alt) ? undefined : alt, kind: 'option' });
    }
    return lines.length ? { source: 'text', lines } : null;
  }
  if (part === 'TOEIC_P3' || part === 'TOEIC_P4' || part.startsWith('VSTEP_L')) {
    const t = realTranscript(q.passage?.transcript);
    return t ? { source: 'audio', lines: transcriptLines(t) } : null;
  }
  return null;
}
