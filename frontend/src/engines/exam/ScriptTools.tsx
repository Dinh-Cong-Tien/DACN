/**
 * Công cụ học trên script nghe (sau khi đã chọn đáp án): 3 công tắc Tra từ · Phân tích câu · Dịch tiếng Việt.
 * Bật công tắc nào thì rê chuột vào từ / câu trong script sẽ tự làm việc đó:
 *   Tra từ        — rê vào một từ ~0.3s → ô nghĩa (từ điển OrbiLingo, lưu được vào sổ từ)
 *   Phân tích câu — rê vào một câu ~0.4s → cấu trúc câu (chủ ngữ / động từ / mệnh đề…), thì, điểm ngữ pháp (AI, có cache)
 *   Dịch tiếng Việt — rê vào câu → hiện bản dịch (có sẵn trong script, không có thì dịch máy)
 * Lựa chọn công tắc được nhớ trong trình duyệt.
 */
import React, { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useQuery } from '@tanstack/react-query';
import { Languages, Loader2, Microscope, Search, Volume2 } from 'lucide-react';
import { api } from '@/shared/api/client';
import { cn } from '@/shared/utils';

type Tools = { lookup: boolean; analyze: boolean; translate: boolean; speak: boolean };
export const useScriptTools = create<Tools & { toggle: (k: keyof Tools) => void }>()(
  persist((set) => ({ lookup: false, analyze: false, translate: true, speak: false, toggle: (k) => set((s) => ({ [k]: !s[k] }) as Partial<Tools>) }), {
    name: 'orbi.script-tools',
    partialize: ({ toggle: _t, ...rest }) => rest,
  }),
);

const Toggle: React.FC<{ on: boolean; onClick: () => void; icon: React.ReactNode; label: string; hint: string }> = ({ on, onClick, icon, label, hint }) => (
  <button type="button" role="switch" aria-checked={on} onClick={onClick} title={hint} className="group inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
    <span className={cn('relative h-5 w-9 rounded-full transition-colors', on ? 'bg-indigo-600' : 'bg-slate-300')}>
      <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', on ? 'left-[18px]' : 'left-0.5')} />
    </span>
    <span className={cn('inline-flex items-center gap-1', on ? 'text-slate-900' : 'text-slate-500')}>
      {icon} {label}
    </span>
  </button>
);

/** target: 'script' (lời nghe) / 'text' (đoạn đọc, câu hỏi, đáp án) — chỉ đổi câu hướng dẫn; extra: nút thêm (vd. Nghe cả đoạn) */
export const ScriptToolbar: React.FC<{ target?: 'script' | 'text'; extra?: React.ReactNode }> = ({ target = 'script', extra }) => {
  const t = useScriptTools();
  const active = [t.lookup && 'tra nghĩa từ', t.analyze && 'phân tích câu', t.translate && 'xem bản dịch'].filter(Boolean);
  const where = target === 'script' ? 'script' : 'câu trong bài';
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg bg-slate-500/[0.05] px-3 py-2">
      <Toggle on={t.lookup} onClick={() => t.toggle('lookup')} icon={<Search className="h-3.5 w-3.5" />} label="Tra từ" hint="Rê chuột vào một từ để xem nghĩa" />
      <Toggle on={t.analyze} onClick={() => t.toggle('analyze')} icon={<Microscope className="h-3.5 w-3.5" />} label="Phân tích câu" hint="Rê chuột vào một câu để xem cấu trúc ngữ pháp" />
      <Toggle on={t.translate} onClick={() => t.toggle('translate')} icon={<Languages className="h-3.5 w-3.5" />} label="Dịch tiếng Việt" hint="Rê chuột vào một câu để xem bản dịch" />
      {target === 'text' && <Toggle on={t.speak} onClick={() => t.toggle('speak')} icon={<Volume2 className="h-3.5 w-3.5" />} label="Đọc" hint="Bấm vào một câu để nghe phát âm" />}
      {extra}
      <span className="text-[11px] text-slate-400">
        {active.length ? `Rê chuột vào ${where} để ${active.join(', ')}` : `Bật một công tắc rồi rê chuột vào ${where}`}
        {target === 'text' && t.speak ? ' · bấm vào câu để nghe' : ''}
      </span>
    </div>
  );
};

export interface SentenceAnalysis {
  text: string;
  translation: string;
  tense: string;
  chunks: { text: string; role: string }[];
  notes: string[];
}

const ROLE_TONE: [RegExp, string][] = [
  [/chủ ngữ/i, 'bg-sky-500/15 text-sky-800 border-sky-400/50'],
  [/động từ|trợ động/i, 'bg-rose-500/15 text-rose-800 border-rose-400/50'],
  [/tân ngữ|bổ ngữ/i, 'bg-emerald-500/15 text-emerald-800 border-emerald-400/50'],
  [/mệnh đề/i, 'bg-violet-500/15 text-violet-800 border-violet-400/50'],
  [/trạng|giới từ/i, 'bg-amber-500/15 text-amber-800 border-amber-400/50'],
];
const toneOf = (role: string) => ROLE_TONE.find(([re]) => re.test(role))?.[1] ?? 'bg-slate-500/10 text-slate-700 border-slate-300';

export const AnalysisCard: React.FC<{ text: string }> = ({ text }) => {
  const q = useQuery({
    queryKey: ['analyze-sentence', text],
    queryFn: () => api.post<SentenceAnalysis>('/learner/analyze-sentence', { text }),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
  });
  if (q.isLoading)
    return (
      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang phân tích câu…
      </p>
    );
  if (q.isError || !q.data) return <p className="mt-2 text-xs text-rose-600">{(q.error as Error)?.message || 'Chưa phân tích được câu này.'}</p>;
  const a = q.data;
  return (
    <div className="mt-2 space-y-2 rounded-lg border border-violet-300/60 bg-violet-500/[0.04] p-2.5">
      <div className="flex flex-wrap gap-1.5">
        {a.chunks.map((c, i) => (
          <span key={i} className={cn('inline-flex flex-col rounded-md border px-1.5 py-0.5', toneOf(c.role))}>
            <span className="text-[13px] font-semibold">{c.text}</span>
            <span className="text-[10px] font-bold uppercase tracking-wide opacity-80">{c.role}</span>
          </span>
        ))}
      </div>
      {a.tense && (
        <p className="text-xs text-slate-700">
          <b className="text-slate-900">Thì:</b> {a.tense}
        </p>
      )}
      {a.notes.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-700">
          {a.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Translation: React.FC<{ en: string; vi?: string }> = ({ en, vi }) => {
  const q = useQuery({
    queryKey: ['translate', en],
    queryFn: () => api.get<{ meaningVi: string | null }>('/learner/translate', { q: en.slice(0, 320) }),
    enabled: !vi,
    staleTime: Infinity,
    retry: false,
  });
  const text = vi ?? q.data?.meaningVi;
  return <span className="mt-0.5 block text-[13px] text-slate-600">{text ?? (q.isLoading ? 'Đang dịch…' : 'Chưa dịch được câu này.')}</span>;
};

/** Một dòng script theo công tắc đang bật. onWord: mở ô tra nghĩa tại vị trí từ */
export const ScriptLineText: React.FC<{ en: string; vi?: string; onWord: (word: string, sentence: string, rect: DOMRect) => void }> = ({ en, vi, onWord }) => {
  const t = useScriptTools();
  const [hover, setHover] = useState(false);
  const [dwell, setDwell] = useState(false);
  const timer = useRef<number>();
  const wordTimer = useRef<number>();
  useEffect(() => () => (window.clearTimeout(timer.current), window.clearTimeout(wordTimer.current)), []);
  const enter = () => {
    setHover(true);
    timer.current = window.setTimeout(() => setDwell(true), 400);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    window.clearTimeout(wordTimer.current);
    setHover(false);
    setDwell(false);
  };
  const words = t.lookup
    ? en.split(/(\s+)/).map((tok, i) => {
        const w = tok.toLowerCase().replace(/[^a-z'-]/g, '').replace(/^'+|'+$/g, '');
        if (!w || w.length < 2) return <React.Fragment key={i}>{tok}</React.Fragment>;
        return (
          <span
            key={i}
            className="cursor-help rounded-sm decoration-indigo-400 decoration-dotted underline-offset-4 hover:bg-amber-200 hover:underline"
            onMouseEnter={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              window.clearTimeout(wordTimer.current);
              wordTimer.current = window.setTimeout(() => onWord(w, en, rect), 300);
            }}
            onMouseLeave={() => window.clearTimeout(wordTimer.current)}
            onClick={(e) => onWord(w, en, e.currentTarget.getBoundingClientRect())}
          >
            {tok}
          </span>
        );
      })
    : en;
  return (
    <span className="block min-w-0" onMouseEnter={enter} onMouseLeave={leave}>
      <span className={cn('text-slate-800', (t.analyze || t.translate) && hover && 'rounded bg-indigo-500/10')}>{words}</span>
      {t.translate && hover && <Translation en={en} vi={vi} />}
      {t.analyze && dwell && <AnalysisCard text={en} />}
    </span>
  );
};
