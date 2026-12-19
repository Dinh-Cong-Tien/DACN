import React, { useEffect, useRef, useState } from 'react';
import type { IQuestion } from '@toeic-vstep/shared';
import { Mic, Square, RotateCcw, CheckCircle2, Loader2, PenLine } from 'lucide-react';
import { http, errorMessage } from '@/shared/api/client';
import { cn, formatClock } from '@/shared/utils';
import { Button } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';

/** Câu tự luận / bài nói trong phòng thi (VSTEP Writing, Speaking) — câu trắc nghiệm vẫn dùng QuestionRenderer */
export const isTaskQuestion = (q?: IQuestion | null) => q?.type === 'ESSAY' || q?.type === 'SPEAKING_RESPONSE' || q?.type === 'SPEAKING_AUDIO';

export const countWords = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

/** Đề bài: giữ xuống dòng, dòng "- " thành gạch đầu dòng */
const Prompt: React.FC<{ text: string }> = ({ text }) => (
  <div className="space-y-2 text-[15px] leading-relaxed text-slate-800">
    {text.split(/\n{2,}/).map((block, i) => {
      const lines = block.split('\n');
      const bullets = lines.filter((l) => l.startsWith('- '));
      const head = lines.filter((l) => !l.startsWith('- '));
      return (
        <div key={i}>
          {head.length > 0 && <p className="whitespace-pre-line">{head.join('\n')}</p>}
          {bullets.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-6">
              {bullets.map((b) => (
                <li key={b}>{b.slice(2)}</li>
              ))}
            </ul>
          )}
        </div>
      );
    })}
  </div>
);

const TaskHead: React.FC<{ q: IQuestion; index: number; extra?: React.ReactNode }> = ({ q, index, extra }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
    <p className="font-display text-lg font-bold text-slate-900">
      <span className="mr-2 text-slate-400">#{index + 1}</span>
      {q.taskConfig?.title ?? (q.skillType === 'WRITING' ? 'Bài viết' : 'Bài nói')}
    </p>
    <span className="flex items-center gap-2 text-xs text-slate-500">
      {q.taskConfig?.minutes ? <span>Gợi ý {q.taskConfig.minutes} phút</span> : null}
      {extra}
    </span>
  </div>
);

/** Viết: đề bài bên trái, ô soạn bài bên phải (đếm từ so với số từ tối thiểu) */
export const EssayTask: React.FC<{ q: IQuestion; index: number; value: string; onChange: (text: string) => void }> = ({ q, index, value, onChange }) => {
  const words = countWords(value);
  const min = q.taskConfig?.minWords ?? 0;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-13rem)] lg:self-start lg:overflow-y-auto">
        <TaskHead q={q} index={index} extra={min ? <span>Tối thiểu {min} từ</span> : null} />
        <div className="pt-4">
          <Prompt text={q.stem} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4">
        <label htmlFor={`essay-${q.id}`} className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
          <PenLine className="h-4 w-4" /> Bài làm của bạn
        </label>
        <textarea
          id={`essay-${q.id}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          placeholder="Gõ bài viết bằng tiếng Anh tại đây…"
          className="min-h-[360px] flex-1 resize-y rounded-xl border border-slate-300 bg-white p-3 text-[15px] leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 lg:min-h-[calc(100vh-20rem)]"
        />
        <div className="mt-2 flex items-center justify-between text-xs">
          <span className={cn('font-semibold tabular-nums', min && words < min ? 'text-amber-700' : 'text-emerald-700')}>
            {words}
            {min ? ` / ${min} từ` : ' từ'}
          </span>
          <span className="text-slate-400">Bài được tự lưu khi bạn gõ</span>
        </div>
      </div>
    </div>
  );
};

/** Nút phụ trung tính (nền trong suốt) — đọc rõ ở cả nền sáng lẫn tối */
const ghostBtn = 'inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-500/30 bg-transparent px-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-500/10';

type RecPhase = 'IDLE' | 'PREP' | 'RECORDING' | 'UPLOADING' | 'DONE';

/** Nói: đề bài + ghi âm (chuẩn bị → ghi → tải lên) — url file ghi âm là đáp án của câu */
/** Bài nói đang tải lên (cả phòng thi): nộp bài phải chờ xong — nếu không bài nộp mang file cũ / thiếu bài nói */
let uploading = 0;
let waiters: (() => void)[] = [];
export const uploadsInFlight = () => uploading;
export const waitUploads = () => (uploading ? new Promise<void>((r) => waiters.push(r)) : Promise.resolve());
const uploadDone = () => {
  uploading = Math.max(0, uploading - 1);
  if (!uploading) {
    const w = waiters;
    waiters = [];
    w.forEach((r) => r());
  }
};

export const SpeakingTask: React.FC<{ q: IQuestion; index: number; value?: string; onChange: (audioUrl: string) => void }> = ({ q, index, value, onChange }) => {
  const prepSec = q.taskConfig?.prepSec ?? 0;
  const maxSec = q.taskConfig?.responseSec ?? (q.taskConfig?.minutes ?? 3) * 60;
  const [phase, setPhase] = useState<RecPhase>(value ? 'DONE' : 'IDLE');
  const [left, setLeft] = useState(prepSec);
  const [sec, setSec] = useState(0);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  // ghi lại / rời câu → giải phóng bản ghi cũ khỏi RAM (blob: URL không tự thu hồi)
  useEffect(() => () => void (localUrl && URL.revokeObjectURL(localUrl)), [localUrl]);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // Dừng micro khi rời câu
  useEffect(
    () => () => {
      if (recRef.current?.state === 'recording') recRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    []
  );

  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => chunks.current.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: 'audio/webm' });
        setLocalUrl(URL.createObjectURL(blob));
        setPhase('UPLOADING');
        uploading++;
        try {
          const up = await http.post<{ data: { url: string } }>('/learner/uploads/recording', blob, { headers: { 'Content-Type': 'audio/webm' } });
          onChange(up.data.data.url);
          setPhase('DONE');
        } catch (e) {
          toast.error('Chưa lưu được bài nói', errorMessage(e));
          setPhase('IDLE');
        } finally {
          uploadDone();
        }
      };
      rec.start();
      recRef.current = rec;
      setSec(0);
      setPhase('RECORDING');
    } catch {
      toast.error('Không mở được micro', 'Hãy cho phép trình duyệt dùng micro rồi bấm ghi âm lại.');
      setPhase('IDLE');
    }
  };
  const stop = () => recRef.current?.state === 'recording' && recRef.current.stop();

  // Đếm ngược chuẩn bị → tự ghi; đang ghi → tự dừng khi hết thời gian trả lời
  useEffect(() => {
    if (phase === 'PREP') {
      if (left <= 0) {
        void record();
        return;
      }
      const t = setTimeout(() => setLeft((x) => x - 1), 1000);
      return () => clearTimeout(t);
    }
    if (phase === 'RECORDING') {
      if (sec >= maxSec) {
        stop();
        return;
      }
      const t = setTimeout(() => setSec((x) => x + 1), 1000);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, left, sec]);

  const begin = () => {
    if (prepSec > 0) {
      setLeft(prepSec);
      setPhase('PREP');
    } else void record();
  };
  const playUrl = localUrl ?? value;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5">
        <TaskHead q={q} index={index} extra={<span>Nói tối đa {formatClock(maxSec)}</span>} />
        <div className="space-y-4 pt-4">
          <Prompt text={q.stem} />
          {q.imageUrl && <img src={q.imageUrl} alt="Sơ đồ ý của đề" className="max-h-80 w-auto rounded-xl border border-slate-200" loading="lazy" />}
        </div>
      </div>

      <div className="flex min-w-0 flex-col items-center justify-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-center lg:sticky lg:top-24 lg:self-start">
        {phase === 'IDLE' && (
          <>
            <p className="text-sm text-slate-600">{prepSec ? `Bấm bắt đầu: bạn có ${prepSec} giây chuẩn bị, sau đó máy tự ghi âm.` : 'Bấm ghi âm và trả lời các câu hỏi.'}</p>
            <Button size="lg" leftIcon={<Mic className="h-5 w-5" />} onClick={begin}>
              {prepSec ? 'Bắt đầu chuẩn bị' : 'Ghi âm'}
            </Button>
          </>
        )}
        {phase === 'PREP' && (
          <>
            <p className="text-sm font-semibold text-slate-600">Thời gian chuẩn bị</p>
            <p className="font-mono text-5xl font-bold tabular-nums text-slate-900">{formatClock(left)}</p>
            <button type="button" className={ghostBtn} onClick={() => void record()}>
              <Mic className="h-4 w-4" /> Ghi âm ngay
            </button>
          </>
        )}
        {phase === 'RECORDING' && (
          <>
            <span className="flex items-center gap-2 text-sm font-semibold text-rose-600">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" /> Đang ghi âm
            </span>
            <p className="font-mono text-5xl font-bold tabular-nums text-slate-900">
              {formatClock(sec)}
              <span className="text-xl text-slate-400"> / {formatClock(maxSec)}</span>
            </p>
            <Button variant="danger" leftIcon={<Square className="h-4 w-4" />} onClick={stop}>
              Dừng và lưu
            </Button>
          </>
        )}
        {phase === 'UPLOADING' && (
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Đang lưu bài nói…
          </p>
        )}
        {phase === 'DONE' && (
          <>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Đã lưu bài nói
            </p>
            {playUrl && <audio src={playUrl} controls className="w-full max-w-sm" />}
            <button type="button" className={ghostBtn} onClick={begin}>
              <RotateCcw className="h-4 w-4" /> Ghi âm lại
            </button>
          </>
        )}
        <p className="text-[11px] text-slate-400">Bài nói được giáo viên chấm theo 4 tiêu chí: phát âm, độ trôi chảy, từ vựng, ngữ pháp.</p>
      </div>
    </div>
  );
};
