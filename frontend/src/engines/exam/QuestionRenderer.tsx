import React, { useEffect, useState } from 'react';
import { lemmasOf } from '@toeic-vstep/shared';
import { createPortal } from 'react-dom';
import { IQuestion } from '@toeic-vstep/shared';
import { BookmarkPlus, CheckCircle2, ChevronDown, MinusCircle, XCircle, FileText, Flag, Lightbulb, Image as ImageIcon, Volume2, Headphones, Languages, Square } from 'lucide-react';
import { cn, getCorrectKey, isAnswerCorrect } from '@/shared/utils';
import { AudioPlayer } from '@/shared/components/media/AudioPlayer';
import { SpeakPlayer } from '@/shared/components/media/SpeakPlayer';
import { Badge, Button } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';
import { useAuthStore } from '@/shared/stores/authStore';
import { api, apiUrl, errorMessage } from '@/shared/api/client';
import { EvidenceNote } from './EvidenceNote';
import { ExplanationText } from './ExplanationText';
import { ScriptLineText, ScriptToolbar } from './ScriptTools';
import { BLANK_SPLIT, HoverText, ReadingText, blankNo, parseQuestionTranslation, speak, speakSupported } from './ReadingTools';
import './QuestionRenderer.css';

/** Nhãn chủ điểm dạng chữ; bỏ id kỹ thuật (UUID của skill_tags) trả về từ API */
const readableTags = (tags?: string[]) => (tags ?? []).filter((t) => !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(t));

export interface QuestionRendererProps {
  question: IQuestion;
  index?: number;
  selectedAnswer?: string;
  onSelectAnswer: (key: string) => void;
  showExplanation?: boolean;
  isReadOnly?: boolean;
  examMode?: boolean; // audio chỉ phát 1 lần, không tua
  hidePassage?: boolean; // khi passage đã render ở ngoài (nhóm câu)
  /** hiện thanh công cụ đọc (Tra từ / Dịch / Phân tích) trên câu hỏi — mặc định chỉ khi câu không có đoạn văn / script */
  showToolbar?: boolean;
  allowFlagReport?: boolean;
  /** plain: viền mảnh, không bóng cứng (trang marketing); bare: không khung (đặt trong khung có sẵn — trang xem lại bài);
   *  mặc định giữ kiểu của khu luyện tập */
  variant?: 'default' | 'plain' | 'bare';
  /** Nhãn trạng thái ở góc phải dòng câu hỏi (trang xem lại: Đúng / Sai / Chưa trả lời) */
  status?: React.ReactNode;
  /** Ẩn nhãn Part/level (khi tiêu đề Part đã hiện ở ngoài) */
  hideMeta?: boolean;
  /** Ẩn thanh phát audio (đề thi thật không cho nghe lại — cả khi xem lại bài) */
  hideAudio?: boolean;
  /** Khung Script nghe (khi hiện lời giải) mở sẵn — trang xem lại có nút Ẩn/Hiện tất cả */
  scriptOpen?: boolean;
  /** Phòng thi: nút cờ "đánh dấu xem lại" ngay trên câu (đồng bộ với Bảng câu hỏi) */
  flagged?: boolean;
  onToggleFlag?: () => void;
  className?: string;
}

const PART_LABEL: Record<string, string> = {
  PART_1: 'Part 1 · Mô tả tranh',
  PART_2: 'Part 2 · Hỏi đáp',
  PART_3: 'Part 3 · Hội thoại',
  PART_4: 'Part 4 · Bài nói',
  PART_5: 'Part 5 · Hoàn thành câu',
  PART_6: 'Part 6 · Hoàn thành đoạn',
  PART_7: 'Part 7 · Đọc hiểu',
  VSTEP_READING: 'VSTEP · Đọc hiểu',
  VSTEP_LISTENING: 'VSTEP · Nghe hiểu',
  VSTEP_WRITING: 'VSTEP · Viết',
  VSTEP_SPEAKING: 'VSTEP · Nói',
  READING_PART_1: 'VSTEP Reading',
  LISTENING_PART_1: 'VSTEP Listening 1',
  LISTENING_PART_2: 'VSTEP Listening 2',
};

/** hideAudio: phòng thi tự phát audio ẩn (ExamRunner), không hiện thanh phát.
 *  full: dùng ở cột trái của bố cục chia đôi — ảnh lớn hơn, đoạn văn không giới hạn chiều cao (cột tự cuộn) */
/** Đoạn văn Reading: văn bản ngăn bằng dòng '---' (đoạn kép / ba Part 7) → tab "Văn bản 1 / 2 / 3"; dòng **Nhãn** đầu văn bản
 *  làm tên tab; chỗ trống Part 6 "-- (1) --" hiện thành ô đánh số */
const DOC_SPLIT = /\n\s*---\s*\n/;
/**
 * Tra từ trong đoạn văn Reading: bôi đen / nhấp đúp một từ → nghĩa (từ điển OrbiLingo) → lưu vào sổ từ kèm câu chứa từ.
 * Từ chưa có trong từ điển: học viên nhập nghĩa để lưu.
 */

const WordLookup: React.FC<{ word: string; sentence: string; x: number; y: number; onClose: () => void }> = ({ word, sentence, x, y, onClose }) => {
  const [entry, setEntry] = useState<{ word: string; ipa?: string; pos?: string; meaningVi?: string; meaningEn?: string } | null | undefined>(undefined);
  const [meaning, setMeaning] = useState('');
  const [saving, setSaving] = useState(false);
  React.useEffect(() => {
    let alive = true;
    // thử lần lượt từ gốc → dạng gốc (elevators → elevator, scheduled → schedule)
    (async () => {
      for (const w of lemmasOf(word)) {
        const hits = await api.get<{ word: string; ipa?: string; pos?: string; meaningVi?: string; meaningEn?: string }[]>('/catalog/dictionary', { q: w, limit: 5 }).catch(() => []);
        const hit = hits.find((h) => h.word.toLowerCase() === w);
        if (hit) return hit;
      }
      // không có trong từ điển (thường là từ chức năng: how, which…) → dịch máy
      const mt = await api.get<{ meaningVi: string | null; ipa?: string | null; pos?: string | null }>('/learner/translate', { q: word, ctx: sentence.slice(0, 400) }).catch(() => null);
      return mt?.meaningVi ? { word, ipa: mt.ipa ?? undefined, pos: mt.pos ?? undefined, meaningVi: mt.meaningVi } : null;
    })().then((hit) => alive && setEntry(hit));
    return () => {
      alive = false;
    };
  }, [word, sentence]);
  const save = () => {
    setSaving(true);
    api
      .post('/learner/reading/words', { word: entry?.word ?? word, sentence, meaning: entry ? undefined : meaning.trim() || undefined })
      .then(() => {
        toast.success('Đã lưu vào sổ từ', `"${word}" sẽ xuất hiện trong lịch ôn, kèm câu trong đoạn văn.`);
        onClose();
      })
      .catch((e) => toast.error('Chưa lưu được từ', errorMessage(e)))
      .finally(() => setSaving(false));
  };
  return (
    <div role="dialog" aria-label={`Nghĩa của ${word}`} className="fixed z-[120] w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl" style={{ left: Math.max(8, Math.min(x, window.innerWidth - 296)), top: Math.min(y + 10, window.innerHeight - 260) }}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold leading-tight text-slate-900">{word}</p>
          {entry && (entry.ipa || entry.pos) && (
            <p className="mt-0.5 text-xs text-slate-500">
              {entry.ipa} {entry.pos && <i>· {entry.pos}</i>}
            </p>
          )}
        </div>
        <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Đóng">
          <XCircle className="h-4 w-4" />
        </button>
      </div>
      {entry === undefined ? (
        <p className="mt-2 text-sm text-slate-500">Đang tra từ…</p>
      ) : entry ? (
        <>
          <p className="mt-2 text-sm font-semibold text-slate-800">{entry.meaningVi}</p>
          {entry.meaningEn && <p className="text-xs text-slate-500">{entry.meaningEn}</p>}
          <a href={`/dictionary/${encodeURIComponent((entry.word).toLowerCase())}`} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline">Xem đầy đủ trong Từ điển →</a>
        </>
      ) : (
        <input autoFocus value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="Chưa có trong từ điển — nhập nghĩa để lưu" className="mt-2 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-slate-400" />
      )}
      {sentence && <p className="mt-2 border-l-2 border-indigo-300 pl-2 text-xs italic text-slate-600">{sentence}</p>}
      <Button size="xs" variant="soft" fullWidth className="mt-3" leftIcon={<BookmarkPlus className="h-3.5 w-3.5" />} loading={saving} disabled={entry === undefined || (!entry && !meaning.trim())} onClick={save}>
        Lưu vào sổ từ vựng
      </Button>
    </div>
  );
};

/** Câu chứa vị trí bôi đen trong một đoạn chữ */
const sentenceAt = (text: string, offset: number) => {
  const start = Math.max(text.lastIndexOf('.', offset - 1), text.lastIndexOf('?', offset - 1), text.lastIndexOf('!', offset - 1), text.lastIndexOf('\n', offset - 1)) + 1;
  const ends = ['.', '?', '!', '\n'].map((c) => text.indexOf(c, offset)).filter((i) => i >= 0);
  const end = ends.length ? Math.min(...ends) + 1 : text.length;
  return text.slice(start, end).replace(/\s+/g, ' ').trim().slice(0, 300);
};

/** Nghe cả đoạn (máy đọc) — bấm lần nữa để dừng */
const SpeakAllButton: React.FC<{ text: string }> = ({ text }) => {
  const [on, setOn] = useState(false);
  useEffect(() => () => void (speakSupported() && window.speechSynthesis.cancel()), []);
  useEffect(() => {
    if (speakSupported()) window.speechSynthesis.cancel();
    setOn(false);
  }, [text]);
  if (!speakSupported()) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (on) {
          window.speechSynthesis.cancel();
          return setOn(false);
        }
        setOn(true);
        speak(text, () => setOn(false));
      }}
      className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors', on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400')}
    >
      {on ? <Square className="h-3 w-3" /> : <Volume2 className="h-3.5 w-3.5" />} {on ? 'Dừng đọc' : 'Nghe cả đoạn'}
    </button>
  );
};

/** tools: xem lại bài — đoạn văn theo câu (rê chuột: dịch / phân tích / tra từ, bấm: đọc); fills: chỗ trống Part 6 → đáp án đúng */
const PassageText: React.FC<{ content: string; full?: boolean; lookup?: boolean; tools?: boolean; title?: string | null; fills?: Record<string, string> }> = ({ content, full, lookup, tools, title, fills }) => {
  const [pop, setPop] = useState<{ word: string; sentence: string; x: number; y: number } | null>(null);
  const onPick = () => {
    if (!lookup) return;
    const sel = window.getSelection();
    const raw = sel?.toString().trim() ?? '';
    const word = raw.toLowerCase().replace(/[^a-z'-]/g, '');
    // chỉ tra 1 từ tiếng Anh (bôi đen nhiều từ thì bỏ qua)
    if (!sel || !word || /\s/.test(raw) || word.length < 2 || word.length > 30) return;
    const node = sel.anchorNode;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setPop({ word, sentence: node?.textContent ? sentenceAt(node.textContent, sel.anchorOffset) : '', x: rect.left, y: rect.bottom });
  };
  const docs = content.split(DOC_SPLIT).map((d) => {
    const m = /^\s*\*\*(.+?)\*\*\s*\n/.exec(d);
    return { label: m?.[1], body: m ? d.slice(m[0].length).trim() : d.trim() };
  });
  const [tab, setTab] = useState(0);
  const cur = docs[Math.min(tab, docs.length - 1)];
  const render = (t: string) =>
    t.split(BLANK_SPLIT).map((part, i) => {
      const n = i % 2 === 1 ? blankNo(part) : undefined;
      return n ? (
        <span key={i} className="mx-0.5 inline-flex min-w-[2.5rem] items-center justify-center rounded-md border border-dashed border-indigo-500/60 bg-indigo-500/10 px-1.5 text-xs font-bold text-indigo-700">
          ({n})
        </span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      );
    });
  const body = (t: string) =>
    tools ? (
      <>
        <ScriptToolbar target="text" extra={<SpeakAllButton text={t} />} />
        <ReadingText
          body={t}
          title={title ?? undefined}
          fills={fills}
          onWord={(word, sentence, r) => setPop({ word, sentence, x: r.left, y: r.bottom })}
          className={cn('mt-3 text-[15px] md:text-base text-slate-700 leading-relaxed font-medium', !full && 'max-h-72 overflow-y-auto pr-2')}
        />
      </>
    ) : (
      <div onMouseUp={onPick} onDoubleClick={onPick} className={cn('text-[15px] md:text-base text-slate-700 leading-relaxed whitespace-pre-line font-medium', !full && 'max-h-72 overflow-y-auto pr-2', lookup && 'selection:bg-amber-200 selection:text-slate-900')}>
        {render(t)}
      </div>
    );
  // portal ra body: khung đoạn văn có cuộn + hiệu ứng (transform) làm ô nghĩa bị cắt
  const popup = pop && createPortal(<WordLookup {...pop} onClose={() => setPop(null)} />, document.body);
  if (docs.length < 2)
    return (
      <>
        {cur.label && <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{cur.label}</p>}
        {body(cur.body)}
        {lookup && <p className="text-[11px] text-slate-400">Bôi đen hoặc nhấp đúp một từ để xem nghĩa và lưu vào sổ từ.</p>}
        {popup}
      </>
    );
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Các văn bản">
        {docs.map((d, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === tab} onClick={() => setTab(i)} className={cn('rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors', i === tab ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400')}>
            Văn bản {i + 1}
            {d.label ? ` · ${d.label}` : ''}
          </button>
        ))}
      </div>
      {body(cur.body)}
      <p className="mt-2 text-[11px] text-slate-400">
        Đoạn {docs.length === 3 ? 'ba' : 'kép'}: có câu cần đối chiếu thông tin giữa các văn bản.{lookup && ' Bôi đen một từ để xem nghĩa và lưu vào sổ từ.'}
      </p>
      {popup}
    </div>
  );
};

export const PassageBlock: React.FC<{ passage: NonNullable<IQuestion['passage']>; examMode?: boolean; className?: string; full?: boolean; hideAudio?: boolean; lookup?: boolean; bare?: boolean; tools?: boolean; fills?: Record<string, string> }> = ({ passage, examMode, className, full, hideAudio, lookup, bare, tools, fills }) => (
  <div className={cn(bare ? 'space-y-3' : 'rounded-2xl border border-slate-200 bg-slate-50/70 p-4 md:p-5 space-y-3 animate-fade-in', className)}>
    {passage.title && (
      <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
        <FileText className="w-4 h-4 text-indigo-600" />
        {passage.title}
      </h4>
    )}
    {/* Audio đặt trên ảnh — nghe trước, nhìn ảnh để chọn đáp án */}
    {hideAudio && (passage.audioUrl || passage.speakText) && !passage.imageUrl && !passage.content && (
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <Volume2 className="h-4 w-4 shrink-0" /> Nghe audio và chọn đáp án cho các câu hỏi.
      </p>
    )}
    {hideAudio ? null : passage.audioUrl ? <AudioPlayer src={passage.audioUrl} examMode={examMode} /> : passage.speakText ? <SpeakPlayer text={passage.speakText} /> : null}
    {passage.imageUrl && (
      <div className="relative flex justify-center rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
        {/* Hiện trọn ảnh (không cắt) — Part 1 cần nhìn đủ chi tiết để chọn đáp án */}
        <StimulusImage src={passage.imageUrl} className={cn('block h-auto w-auto', full ? 'max-h-[68vh]' : 'max-h-[520px]', 'max-w-full object-contain')} />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/50 text-white text-[10px] font-bold">
          <ImageIcon className="w-3 h-3" /> Hình minh hoạ
        </span>
      </div>
    )}
    {passage.content && <PassageText key={passage.id} content={passage.content} full={full} lookup={lookup} tools={tools} title={passage.title} fills={fills} />}
  </div>
);

/** Các đoạn trích script trong lời giải ("Script: \"…\"") → dùng tô dòng căn cứ trong khung script */
const quotesOf = (text?: string | null) => [...(text ?? '').matchAll(/["“]([^"”]{10,})["”]/g)].map((m) => m[1].toLowerCase());
const wordsOf = (t: string) => t.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
const isEvidence = (line: string, quotes: string[]) => {
  const lw = wordsOf(line);
  if (lw.length < 3) return false;
  return quotes.some((q) => {
    const qw = new Set(wordsOf(q));
    const hit = lw.filter((w) => qw.has(w)).length;
    return hit / lw.length >= 0.6 || (qw.size >= 4 && hit / qw.size >= 0.7);
  });
};

/** Độ giống nhau (tỉ lệ từ chung) giữa dòng đọc câu hỏi trong audio và đề câu hỏi */
const overlap = (a: string, b: string) => {
  const A = wordsOf(a);
  const B = new Set(wordsOf(b));
  return A.length ? A.filter((w) => B.has(w)).length / Math.max(A.length, B.size) : 0;
};

/**
 * Script = lời đọc trong chính file audio của câu (P1: 4 câu mô tả · P2: câu hỏi + 3 câu đáp · P3/P4: lời thoại + phần đọc câu hỏi).
 * Mỗi câu có nút Mở / Ẩn riêng. Tô nổi: dòng đáp án đúng (P1/P2), câu được trích làm căn cứ trong lời giải và dòng đọc câu hỏi đang xem (P3/P4).
 */
const ScriptPanel: React.FC<{ question: IQuestion; correctKey: string; index?: number; open?: boolean }> = ({ question, correctKey, index, open: openProp = false }) => {
  const [open, setOpen] = useState(openProp);
  const [pop, setPop] = useState<{ word: string; sentence: string; x: number; y: number } | null>(null);
  React.useEffect(() => setOpen(openProp), [openProp]);
  const script = question.script;
  if (!script?.lines.length) return null;
  const quotes = quotesOf(question.explanation);
  const conversation = /^PART_[34]$/.test(question.partOrSkill);
  const talk = script.lines.filter((l) => l.kind !== 'question' || !conversation);
  const asks = conversation ? script.lines.filter((l) => l.kind === 'question') : [];
  // dòng đọc câu hỏi khớp nhất với câu đang xem
  let mine = -1;
  let best = 0.45;
  asks.forEach((l, i) => {
    const o = overlap(l.en, question.stem);
    if (o > best) [best, mine] = [o, i];
  });
  const row = (l: NonNullable<IQuestion['script']>['lines'][number], i: number, current = false) => {
    const correctLine = l.label === `(${correctKey})`;
    const evidence = !correctLine && conversation && l.kind !== 'question' && isEvidence(l.en, quotes);
    return (
      <li key={i} className={cn('flex gap-3 rounded-lg px-2 py-1.5 text-sm leading-relaxed', correctLine && 'qr-ok qr-tint', evidence && 'qr-warn qr-tint', current && 'qr-info qr-tint')}>
        {l.label ? (
          <span className={cn('w-14 shrink-0 pt-0.5 text-xs font-semibold sm:w-16', correctLine ? 'qr-ink' : current ? 'qr-ink' : 'text-slate-500')}>{l.label}</span>
        ) : (
          <span className="w-6 shrink-0 pt-0.5 text-right text-xs tabular-nums text-slate-400">{i + 1}</span>
        )}
        <span className="min-w-0">
          <ScriptLineText en={l.en} vi={l.vi} onWord={(word, sentence, r) => setPop({ word, sentence, x: r.left, y: r.bottom })} />
          {evidence && <span className="qr-ink mt-0.5 block text-[11px] font-semibold">Căn cứ trong lời giải</span>}
          {current && <span className="qr-ink mt-0.5 block text-[11px] font-semibold">Câu bạn đang xem</span>}
        </span>
      </li>
    );
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white" data-script-panel>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800">
          <Headphones className="h-4 w-4 shrink-0 text-indigo-600" /> Script audio{index !== undefined ? ` · câu ${index + 1}` : ''}
          <span className="font-normal text-slate-400 max-sm:hidden">· {script.source === 'audio' ? 'chép từ file nghe' : 'theo câu hỏi và đáp án'}</span>
        </span>
        <Button size="xs" variant={open ? 'soft' : 'outline'} onClick={() => setOpen((o) => !o)} aria-expanded={open} rightIcon={<ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />}>
          {open ? 'Ẩn script' : 'Mở script'}
        </Button>
      </div>
      {open && (
        <div className="border-t border-slate-100 px-3 py-3">
          <div className="mb-2">
            <ScriptToolbar />
          </div>
          <ol className="space-y-1">{talk.map((l, i) => row(l, i))}</ol>
          {asks.length > 0 && (
            <>
              <p className="mb-1 mt-3 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Phần đọc câu hỏi trong audio</p>
              <ol className="space-y-1">{asks.map((l, i) => row(l, 100 + i, i === mine))}</ol>
            </>
          )}
        </div>
      )}
      {pop && createPortal(<WordLookup key={pop.word + pop.x} {...pop} onClose={() => setPop(null)} />, document.body)}
    </div>
  );
};

/** Ảnh đề — ảnh lỗi thì báo rõ thay vì hiện alt "vỡ" */
const StimulusImage: React.FC<{ src: string; className?: string }> = ({ src, className }) => {
  const [broken, setBroken] = React.useState(false);
  React.useEffect(() => setBroken(false), [src]);
  if (broken)
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center gap-2 px-4 text-center text-sm text-slate-500">
        <ImageIcon className="h-8 w-8 text-slate-400" />
        <p className="font-semibold text-slate-700">Không tải được hình của câu này</p>
        <p className="text-xs">Hãy báo lỗi câu hỏi để đội ngũ bổ sung hình.</p>
      </div>
    );
  return <img src={apiUrl(src)} alt="Hình minh hoạ của câu hỏi" className={className} loading="lazy" onError={() => setBroken(true)} />;
};

/** "-- (1) --" / "------- (1)" trong câu hỏi Part 6 → ô số giống trong đoạn văn */
const withBlanks = (t: string): React.ReactNode =>
  BLANK_SPLIT.test(t)
    ? t.split(BLANK_SPLIT).map((part, i) => {
        const n = i % 2 === 1 ? blankNo(part) : undefined;
        return n ? (
          <span key={i} className="mx-0.5 inline-flex min-w-[2.5rem] items-center justify-center rounded-md border border-dashed border-indigo-500/60 bg-indigo-500/10 px-1.5 text-sm font-bold text-indigo-700">
            ({n})
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        );
      })
    : t;

export const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  question,
  index,
  selectedAnswer,
  onSelectAnswer,
  showExplanation = false,
  isReadOnly = false,
  examMode = false,
  hidePassage = false,
  showToolbar,
  allowFlagReport = true,
  variant = 'default',
  hideMeta = false,
  hideAudio = false,
  scriptOpen = false,
  status,
  flagged,
  onToggleFlag,
  className,
}) => {
  const bare = variant === 'bare';
  const plain = variant === 'plain' || bare;
  const correctKey = getCorrectKey(question);
  const isCorrect = isAnswerCorrect(question, selectedAnswer);
  // câu tự gõ: điền từ / viết lại câu / sắp xếp câu → ô nhập + nút Kiểm tra (onSelectAnswer nhận cả câu trả lời)
  const typed = question.type === 'FILL_IN_BLANK' && !question.options?.length;
  const [draft, setDraft] = useState('');
  useEffect(() => setDraft(''), [question.id]);
  const [reported, setReported] = useState(false);
  const loggedIn = useAuthStore((s) => !!s.user);

  /** Báo lỗi câu hỏi → tạo khiếu nại học thuật (tickets ACADEMIC) cho trưởng bộ môn xử lý */
  const report = () => {
    if (!loggedIn) return toast.info('Cần đăng nhập', 'Đăng nhập để gửi báo lỗi câu hỏi tới trưởng bộ môn.');
    setReported(true);
    api
      .post<{ ticketId: string; duplicated: boolean }>(`/learner/questions/${question.id}/report`, { issue: 'WRONG_KEY' })
      .then((r) => toast.success(r.duplicated ? 'Bạn đã báo lỗi câu này' : 'Đã gửi phản hồi', 'Trưởng bộ môn sẽ xem xét câu hỏi này. Cảm ơn đóng góp của bạn!'))
      .catch((e) => {
        setReported(false);
        toast.error('Chưa gửi được', errorMessage(e));
      });
  };

  // Part 1/2 có audio (phòng thi lẫn luyện tập): như đề thật — câu hỏi và các lựa chọn chỉ nghe, không in chữ; chọn xong mới hiện script
  const listenOnly = !showExplanation && !isReadOnly && /^PART_[12]$/.test(question.partOrSkill) && !!(question.passage?.audioUrl || question.passage?.speakText || (question as { audioUrl?: string | null }).audioUrl);
  // xem lại / đã trả lời: câu hỏi + phương án rê chuột là dịch (bản dịch có sẵn, thiếu thì tự dịch); Part 1/2 đã có trong script
  const tools = showExplanation && !typed && !/^PART_[12]$/.test(question.partOrSkill);
  const tr = React.useMemo(() => parseQuestionTranslation(question.translationVi, question.options.map((o) => o.key)), [question.translationVi, question.options]);
  const [qPop, setQPop] = useState<{ word: string; sentence: string; x: number; y: number } | null>(null);
  const onWord = (word: string, sentence: string, r: DOMRect) => setQPop({ word, sentence, x: r.left, y: r.bottom });

  return (
    <div className={cn(bare ? 'space-y-4' : plain ? 'bg-white rounded-xl border border-slate-200 p-5 md:p-6 space-y-5' : 'bg-white rounded-3xl border-2 border-slate-900 p-5 md:p-7 shadow-hard space-y-5', className)} key={question.id}>
      {!hidePassage && question.passage && <PassageBlock passage={question.passage} examMode={examMode} hideAudio={hideAudio} bare={bare} tools={tools} />}
      {/* câu không có đoạn đọc / script (Part 5…): công tắc đặt ngay trên câu hỏi */}
      {tools && (showToolbar ?? (!question.passage?.content && !question.script?.lines?.length)) && <ScriptToolbar target="text" />}

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {index !== undefined && (plain ? <span className="pt-1.5 text-[17px] md:text-xl font-semibold tabular-nums text-slate-400 shrink-0">{index + 1}.</span> : <span className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 font-black text-sm flex items-center justify-center shrink-0 border-2 border-slate-900">{index + 1}</span>)}
          <h3 className="text-[17px] md:text-xl font-bold text-slate-900 leading-snug pt-1.5 whitespace-pre-line">{listenOnly ? 'Mark your answer on your answer sheet.' : tools ? <HoverText text={question.stem} vi={tr.stem} onWord={onWord} render={withBlanks} /> : withBlanks(question.stem)}</h3>
        </div>
        {status && <div className="shrink-0 pt-1">{status}</div>}
        {onToggleFlag && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFlag();
            }}
            aria-pressed={!!flagged}
            title={flagged ? 'Bỏ đánh dấu (phím F)' : 'Đánh dấu để xem lại (phím F)'}
            className={cn(
              'mt-0.5 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors',
              flagged ? 'border-amber-300 bg-amber-100 text-amber-800' : 'border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:text-amber-700'
            )}
          >
            <Flag className={cn('h-3.5 w-3.5', flagged && 'fill-amber-500')} />
            <span className="max-sm:hidden">{flagged ? 'Đã đánh dấu' : 'Đánh dấu'}</span>
          </button>
        )}
        {!hideMeta && !status && <div className="flex flex-col items-end gap-1.5 shrink-0">
          <Badge tone="indigo" size="xs">
            {PART_LABEL[question.partOrSkill] ?? question.partOrSkill}
          </Badge>
          {question.level && (
            <Badge tone="slate" size="xs">
              {question.level}
            </Badge>
          )}
        </div>}
      </div>

      {typed && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!isReadOnly && !showExplanation && draft.trim()) onSelectAnswer(draft.trim());
          }}
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={showExplanation || isReadOnly ? selectedAnswer ?? draft : draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={isReadOnly || showExplanation}
              placeholder="Nhập câu trả lời rồi bấm Enter"
              autoComplete="off"
              spellCheck={false}
              className={cn(
                'min-w-0 flex-1 rounded-xl border-2 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500',
                showExplanation ? (isCorrect ? 'border-emerald-500' : 'border-rose-500') : 'border-slate-300'
              )}
            />
            {!showExplanation && !isReadOnly && (
              <button type="submit" disabled={!draft.trim()} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">
                Kiểm tra
              </button>
            )}
          </div>
          {showExplanation && (
            <p className="text-sm text-slate-700">
              <b>Đáp án đúng:</b> {correctKey.split(' | ').join(' · ')}
            </p>
          )}
        </form>
      )}

      {/* phương án của câu chưa trả lời: không cho bôi đen tra nghĩa (tránh lộ đáp án câu từ vựng) */}
      <div className="space-y-2.5" data-vocab-skip={!showExplanation && !isReadOnly ? '' : undefined}>
        {question.options.map((opt, i) => {
          const isSelected = selectedAnswer === opt.key;
          let style = 'border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-700 hover:translate-x-0.5';
          let circle = 'bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-700';
          if (plain) {
            style = 'border-slate-200 hover:border-slate-400 text-slate-800';
            circle = 'border border-slate-300 text-slate-600';
          }
          if (isSelected) {
            style = plain ? 'border-indigo-600 bg-indigo-50 text-slate-900' : 'border-slate-900 bg-amber-100 text-slate-900 font-semibold shadow-hard-sm';
            circle = plain ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-amber-300';
          }
          if (showExplanation) {
            // đáp án đúng: viền + nền xanh; đáp án học viên chọn sai: viền + nền đỏ, có dấu X; còn lại: giữ chữ đọc được
            if (opt.key === correctKey) {
              style = 'qr-ok qr-tint border-2 text-slate-900 font-semibold';
              circle = 'qr-dot';
            } else if (isSelected && !isCorrect) {
              style = 'qr-bad qr-tint border-2 text-slate-900';
              circle = 'qr-dot';
            } else {
              style = 'border-slate-200 text-slate-600';
              circle = plain ? 'border border-slate-300 text-slate-500' : 'bg-slate-100 text-slate-500';
            }
          }
          return (
            <button
              key={opt.key}
              disabled={isReadOnly}
              onClick={() => onSelectAnswer(opt.key)}
              className={cn('group w-full flex items-center justify-between gap-3 text-[15px] md:text-base text-left transition-all duration-300 ease-spring animate-fade-up disabled:cursor-default', plain ? 'px-3.5 py-3 rounded-lg border' : 'p-3.5 md:p-4 rounded-2xl border-2', style)}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={cn('rounded-full flex items-center justify-center text-xs shrink-0 transition-all duration-300', plain ? 'w-7 h-7 font-semibold' : 'w-8 h-8 font-black', circle)}>{opt.key}</span>
                <span className="leading-snug">{listenOnly ? null : tools ? <HoverText text={opt.text} vi={tr.options[opt.key]} onWord={onWord} /> : opt.text}</span>
              </div>
              {showExplanation && opt.key === correctKey && (
                <span className="qr-ink flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                  <span className="max-sm:hidden">{isSelected ? 'Bạn chọn · Đúng' : 'Đáp án đúng'}</span>
                  <CheckCircle2 className="h-5 w-5" />
                </span>
              )}
              {showExplanation && isSelected && !isCorrect && (
                <span className="qr-ink flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                  <span className="max-sm:hidden">Bạn chọn</span>
                  <XCircle className="h-5 w-5" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {qPop && createPortal(<WordLookup key={qPop.word + qPop.x} {...qPop} onClose={() => setQPop(null)} />, document.body)}
      {showExplanation && !!question.script?.lines?.length && <ScriptPanel question={question} correctKey={correctKey} index={index} open={scriptOpen} />}

      {showExplanation && (
        <div className={cn('qr-edge rounded-xl border border-slate-200 bg-slate-50 p-4 md:p-5 text-sm', isCorrect ? 'qr-ok' : selectedAnswer ? 'qr-bad' : 'qr-warn')}>
          <div className="flex items-center justify-between gap-3 mb-2">
            <p className="qr-ink font-bold flex items-center gap-2">
              <Lightbulb className="w-4 h-4" />
              {isCorrect ? 'Chính xác · Giải thích' : typed ? (selectedAnswer ? 'Chưa đúng · Giải thích' : 'Bạn chưa trả lời · Giải thích') : selectedAnswer ? `Bạn chọn ${selectedAnswer} · Đáp án đúng là ${correctKey}` : `Bạn chưa trả lời · Đáp án đúng là ${correctKey}`}
            </p>
            {allowFlagReport && (
              <button onClick={report} disabled={reported} className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 disabled:opacity-60 transition">
                <Flag className="w-3.5 h-3.5" />
                {reported ? 'Đã báo cáo' : 'Báo lỗi câu hỏi'}
              </button>
            )}
          </div>
          {question.explanation ? (
            <ExplanationText text={question.explanation} />
          ) : question.evidence ? (
            <EvidenceNote evidence={question.evidence} correctKey={correctKey} />
          ) : (
            <p className="leading-relaxed text-slate-800">Chưa có lời giải cho câu hỏi này.</p>
          )}
          {/* Part 1/2: bản dịch đã nằm trong ScriptPanel (từng dòng script) */}
          {!!question.translationVi?.trim() && !/^PART_[12]$/.test(question.partOrSkill) && (
            <details className="group mt-3 pt-3 border-t border-black/5">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
                <Languages className="w-3.5 h-3.5" />
                Bản dịch câu hỏi & phương án
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-2 leading-relaxed text-slate-700 whitespace-pre-line">{question.translationVi.trim().replace(/\n{2,}/g, '\n')}</p>
            </details>
          )}
          {readableTags(question.tags).length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-black/5">
              {readableTags(question.tags).map((t) => (
                <Badge key={t} tone="slate" size="xs">
                  #{t}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/** Nhãn trạng thái câu khi xem lại bài: Đúng / Sai (bạn chọn X) / Chưa trả lời */
export const AnswerStatus: React.FC<{ selected?: string; correctKey: string }> = ({ selected, correctKey }) =>
  !selected ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
      <MinusCircle className="h-3.5 w-3.5" /> Chưa trả lời
    </span>
  ) : selected === correctKey ? (
    <span className="qr-ok qr-tint qr-ink inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold">
      <CheckCircle2 className="h-3.5 w-3.5" /> Đúng
    </span>
  ) : (
    <span className="qr-bad qr-tint qr-ink inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold">
      <XCircle className="h-3.5 w-3.5" /> Sai · chọn {selected}
    </span>
  );
