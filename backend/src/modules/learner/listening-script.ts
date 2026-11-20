/**
 * Script nghe TOEIC theo từng câu được đọc trong audio (chỉ trả khi xem lại bài / đã có đáp án):
 *   Part 1 — 4 câu mô tả (A–D) · Part 2 — câu hỏi + 3 câu đáp · Part 3/4 — lời thoại / bài nói (passages.transcript).
 * Bản dịch lấy từ translation_vi (P1/P2); transcript cũ dạng "[Bản dịch] …" (chỉ là bản dịch câu hỏi) bị bỏ qua.
 */
import type { ExamPart, Passage, Question } from '@prisma/client';

export type ScriptLine = { label?: string; en: string; vi?: string };

/** transcript thật (tiếng Anh) — loại bản dịch tạm "[Bản dịch] …" do dữ liệu nguồn không kèm lời thoại */
export const realTranscript = (t?: string | null) => (t && !t.trimStart().startsWith('[') ? t : null);

const SPEAKER = /^(Man|Woman|Men|Women|M|W|Speaker\s*\d*|Narrator|Announcer)\s*(\d*)\s*:\s*/i;

/** "Man: Hello…\n\nWoman: Hi…" → [{label:'Man', en:'Hello…'}, …] */
export function transcriptLines(t: string): ScriptLine[] {
  return t
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = SPEAKER.exec(l);
      return m ? { label: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}${m[2] ? ` ${m[2]}` : ''}`, en: l.slice(m[0].length).trim() } : { en: l };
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

export function scriptOf(q: Pick<Question, 'part' | 'stem' | 'options' | 'translationVi'> & { passage?: Pick<Passage, 'transcript'> | null }): ScriptLine[] | null {
  const part = q.part as ExamPart;
  const opts = (q.options as { key: string; text: string }[] | null) ?? [];
  if (part === 'TOEIC_P1' || part === 'TOEIC_P2') {
    const vi = viLines(q.translationVi);
    // Một số câu nguồn lỗi: stem là câu hướng dẫn chung, câu hỏi thật + phương án tiếng Anh nằm trong translation_vi ("Q: …")
    const qLine = /^Q:\s*(.+)$/.exec(vi.head ?? '');
    const isEn = (t?: string) => !!t && !/[à-ỹđ]/i.test(t);
    const lines: ScriptLine[] = part === 'TOEIC_P2' ? [qLine ? { label: 'Câu hỏi', en: qLine[1].trim() } : { label: 'Câu hỏi', en: q.stem, vi: vi.head }] : [];
    for (const o of opts) {
      const text = o.text?.trim();
      if (!text) continue;
      const alt = vi.byKey[o.key];
      // phương án bị cắt ở dấu nháy ("No, he won") → lấy bản đầy đủ tiếng Anh trong translation_vi nếu có
      const en = isEn(alt) && alt!.length > text.length && alt!.startsWith(text.replace(/[’']$/, '')) ? alt! : text;
      lines.push({ label: `(${o.key})`, en, vi: isEn(alt) ? undefined : alt });
    }
    return lines.length ? lines : null;
  }
  if (part === 'TOEIC_P3' || part === 'TOEIC_P4' || part.startsWith('VSTEP_L')) {
    const t = realTranscript(q.passage?.transcript);
    return t ? transcriptLines(t) : null;
  }
  return null;
}
