/**
 * Hiển thị lời giải dễ đọc (dùng chung: làm bài / xem lại / sổ lỗi sai). Nhận dạng các mẫu lời giải trong ngân hàng câu hỏi:
 *   "Bước 1: …" (Part 5/6)      → tiêu đề bước in đậm + số thứ tự, nội dung thụt vào dưới
 *   "Script: "…" (dịch)" / "Dẫn chứng [Bài đọc 2]: "…"" → khung trích dẫn, bản dịch tiếng Việt in nhạt bên dưới
 *   "Paraphrase: A (…) = B (…)" → hai vế A → B
 *   "Cấu trúc cần nhớ / Mẹo / Lưu ý: …" → ô ghi nhớ
 * Văn bản không khớp mẫu nào hiển thị như đoạn văn thường.
 */
import React from 'react';
import { ArrowRight, Lightbulb, Quote } from 'lucide-react';
import { cn } from '@/shared/utils';

type Block =
  | { kind: 'step'; n: string; title: string; body: string[] }
  | { kind: 'quote'; label: string; en: string; vi?: string }
  | { kind: 'para'; label?: string; pairs: [string, string][]; rest: string[] }
  | { kind: 'tip'; label: string; text: string }
  | { kind: 'text'; text: string };

const QUOTE = /^(Script|Dẫn chứng(?:\s*\[[^\]]+\])?|Câu hỏi|Transcript)\s*:\s*["“](.+?)["”]\s*(?:\((.+)\))?\s*$/i;
const TIP = /^(Cấu trúc cần nhớ|Mẹo|Lưu ý|Ghi nhớ|Từ vựng)\s*:\s*(.*)$/i;

export function parseExplanation(text: string): Block[] {
  // lời giải viết liền một đoạn "Bước 1: … Bước 2: … Mẹo: …" → mỗi phần một dòng
  const flat = text.replace(/\r/g, '').replace(/[ \t]+(?=(?:Bước \d+|Mẹo|Lưu ý|Cấu trúc cần nhớ)\s*:)/g, '\n');
  const lines = flat.split('\n').map((l) => l.trim());
  const out: Block[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l) continue;
    const step = /^Bước\s*(\d+)\s*[:.]\s*(.*)$/i.exec(l);
    if (step) {
      out.push({ kind: 'step', n: step[1], title: step[2], body: [] });
      continue;
    }
    const q = QUOTE.exec(l);
    if (q) {
      let vi = q[3];
      // bản dịch nằm ở dòng kế tiếp: "(…)"
      if (!vi && /^\(.+\)$/.test(lines[i + 1] ?? '')) vi = lines[++i].slice(1, -1);
      out.push({ kind: 'quote', label: q[1], en: q[2], vi });
      continue;
    }
    const para = /^Paraphrase\s*:\s*(.*)$/i.exec(l);
    if (para) {
      const blk: Extract<Block, { kind: 'para' }> = { kind: 'para', pairs: [], rest: [] };
      const add = (s: string) => {
        const eq = s.split(/\s+=\s+/);
        if (eq.length === 2) blk.pairs.push([eq[0], eq[1]]);
        else if (s) blk.rest.push(s);
      };
      add(para[1]);
      // dạng nhiều dòng: "Bài đọc: …" / "Đáp án: …"
      let src = '';
      while (/^(Bài đọc|Đoạn văn|Script|Đáp án)\s*:/i.test(lines[i + 1] ?? '')) {
        const nx = lines[++i];
        if (/^Đáp án/i.test(nx) && src) {
          blk.pairs.push([src, nx.replace(/^Đáp án\s*:\s*/i, '')]);
          src = '';
        } else src = nx.replace(/^[^:]+:\s*/, '');
      }
      if (src) blk.rest.push(src);
      out.push(blk);
      continue;
    }
    const tip = TIP.exec(l);
    if (tip) {
      out.push({ kind: 'tip', label: tip[1], text: tip[2] });
      continue;
    }
    const last = out[out.length - 1];
    if (last?.kind === 'step') last.body.push(l);
    else out.push({ kind: 'text', text: l });
  }
  return out;
}

/** "abc" (nghĩa) → phần tiếng Anh đậm, phần dịch nhạt */
const Side: React.FC<{ s: string }> = ({ s }) => {
  const m = /^(.*?)\s*\(([^()]+)\)\s*\.?$/.exec(s);
  return m ? (
    <span>
      <b className="font-semibold text-slate-900">{m[1].replace(/^["“]|["”]$/g, '')}</b> <span className="text-slate-500">({m[2]})</span>
    </span>
  ) : (
    <b className="font-semibold text-slate-900">{s.replace(/^["“]|["”]$/g, '')}</b>
  );
};

export const ExplanationText: React.FC<{ text: string; className?: string }> = ({ text, className }) => {
  const blocks = parseExplanation(text);
  return (
    <div className={cn('space-y-2.5 text-[15px] leading-relaxed text-slate-700', className)}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'step':
            return (
              <div key={i} className="flex gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">{b.n}</span>
                <div className="min-w-0">
                  <p className="font-bold text-slate-900">
                    Bước {b.n}: {b.title}
                  </p>
                  {b.body.map((t, k) => (
                    <p key={k} className="mt-0.5">
                      {t}
                    </p>
                  ))}
                </div>
              </div>
            );
          case 'quote':
            return (
              <div key={i} className="rounded-lg border-l-4 border-indigo-400 bg-indigo-500/[0.06] px-3 py-2">
                <p className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                  <Quote className="h-3 w-3" /> {b.label}
                </p>
                <p className="font-medium italic text-slate-900">“{b.en}”</p>
                {b.vi && <p className="mt-1 text-sm text-slate-600">{b.vi}</p>}
              </div>
            );
          case 'para':
            return (
              <div key={i}>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700">Paraphrase (diễn đạt lại)</p>
                <ul className="space-y-1">
                  {b.pairs.map(([a, c], k) => (
                    <li key={k} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-emerald-500/[0.07] px-3 py-1.5 text-sm">
                      <Side s={a} />
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <Side s={c} />
                    </li>
                  ))}
                  {b.rest.map((t, k) => (
                    <li key={`r${k}`} className="text-sm">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            );
          case 'tip':
            return (
              <p key={i} className="flex gap-2 rounded-lg bg-amber-400/15 px-3 py-2 text-sm">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <b className="font-bold text-slate-900">{b.label}:</b> {b.text}
                </span>
              </p>
            );
          default:
            return <p key={i}>{b.text}</p>;
        }
      })}
    </div>
  );
};
