import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Square, Play, Send, Clock, CheckCircle2, RotateCcw, MessageSquare, Bot, FileText } from 'lucide-react';
import { gradeAssignmentAi, gradeAttemptAi, previewAi, useAiStatus, useRefreshAiStatus, type AiFeedback } from '@/shared/api/aiGrading';
import { AiFeedbackPanel } from '@/shared/components/ai/AiFeedbackPanel';
import { AiProgress } from '@/shared/components/ai/AiProgress';
import { useSpeechTranscript } from '@/shared/hooks/useSpeechTranscript';
import { Textarea } from '@/shared/components/ui';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, http } from '@/shared/api/client';
import { startAttempt, submitAttempt, usePracticeTasks, useSubmitAssignment } from '@/shared/api/learner';
import { cn, formatClock } from '@/shared/utils';
import { useDocumentTitle } from '@/shared/hooks';
import { toast } from '@/shared/stores/uiStore';
import { Alert, Badge, Button, Card, CardHeader, PageHeader, DataTable, Column } from '@/shared/components/ui';
import { Img, PHOTOS } from '@/shared/components/media/Img';
import { appLocale } from '@/shared/i18n';

type Phase = 'IDLE' | 'PREP' | 'RECORDING' | 'DONE';

interface HistoryRow {
  id: string;
  part: string;
  date: string;
  durationSec: number;
  score?: number;
  status: 'GRADED' | 'PENDING';
  audioUrl?: string;
}

const PART_PHOTO = [PHOTOS.discussion, PHOTOS.meeting, PHOTOS.lecture];
const PART_TONE: Array<'teal' | 'coral' | 'yellow'> = ['teal', 'coral', 'yellow'];
const BAR_COUNT = 28;

const formatDur = (sec: number) => (sec % 60 === 0 ? `${sec / 60} phút` : sec < 60 ? `${sec} giây` : `${Math.floor(sec / 60)} phút ${sec % 60} giây`);

export const StudentSpeakingPage: React.FC = () => {
  // Mở từ bài được giao: ?part=<id> vào thẳng phần giáo viên giao
  const [params] = useSearchParams();
  const assignmentId = params.get('assignment');
  const wanted = params.get('part');
  const qc = useQueryClient();
  const { data: tasks = [] } = usePracticeTasks('speaking', { examType: 'VSTEP', limit: 500 });
  // Đề được giao không thuộc 3 phần VSTEP (vd. đề Nói TOEIC "Mô tả tranh") → tải thêm để tìm, như trang Viết
  const needExtra = !!wanted && tasks.length > 0 && !tasks.some((q) => q.id === wanted);
  const { data: allSpeaking = [] } = usePracticeTasks('speaking', { limit: 500 }, needExtra);
  const VSTEP_SPEAKING_PARTS = useMemo(() => {
    const toPart = (q: (typeof tasks)[number]) => {
      const c = (q.taskConfig ?? {}) as { title?: string; label?: string; minutes?: number; prepSec?: number; responseSec?: number };
      // thời gian chuẩn bị / trả lời theo từng câu (VSTEP Part 1 không có chuẩn bị; TOEIC Q8 chỉ 3 giây chuẩn bị, 15 giây trả lời)
      const responseSec = c.responseSec ?? (c.minutes ?? 3) * 60;
      return { id: q.id, part: c.title ?? c.label ?? 'Phần thi Nói', minutes: Math.max(1, Math.round(responseSec / 60)), prepSec: c.prepSec ?? 60, responseSec, prompt: q.stem, imageUrl: q.imageUrl, examType: (q as { examType?: string }).examType };
    };
    const list = tasks.map(toPart).sort((a, b) => a.part.localeCompare(b.part));
    const extra = needExtra ? allSpeaking.find((q) => q.id === wanted) : undefined;
    return extra ? [toPart(extra), ...list] : list;
  }, [tasks, allSpeaking, needExtra, wanted]);
  const { data: HISTORY = [] } = useQuery({ queryKey: ['learner', 'speaking-history'], queryFn: () => api.get<HistoryRow[]>('/learner/speaking/history') });
  const submitAssignment = useSubmitAssignment();
  const [sending, setSending] = useState(false);
  const blobRef = useRef<Blob | null>(null);
  const [partId, setPartId] = useState<string | null>(params.get('part'));
  const part = VSTEP_SPEAKING_PARTS.find((p) => p.id === partId);
  const exam = part?.examType === 'TOEIC' ? 'TOEIC' : 'VSTEP';
  useDocumentTitle(`Luyện Nói ${exam}`);
  const partIdx = VSTEP_SPEAKING_PARTS.findIndex((p) => p.id === partId);
  const [phase, setPhase] = useState<Phase>('IDLE');
  const [prep, setPrep] = useState(60);
  const [elapsed, setElapsed] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  // ghi lại / rời trang → giải phóng bản ghi cũ khỏi RAM (blob: URL không tự thu hồi)
  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl]);
  const [micError, setMicError] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  // Chép lời tự động khi ghi âm (trình duyệt) → học viên sửa lại → AI chấm sơ bộ trên bản chép lời
  const speech = useSpeechTranscript('en-US');
  const { data: ai } = useAiStatus();
  const refreshAi = useRefreshAiStatus();
  const [aiResult, setAiResult] = useState<AiFeedback | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const runAi = async (fn: () => Promise<AiFeedback>, label: string) => {
    setAiBusy(true);
    try {
      const data = await fn();
      setAiResult(data);
      toast.success(label, `Điểm tham khảo ${data.total}/10`);
    } catch (e) {
      toast.error('AI chưa chấm được', errorMessage(e));
    } finally {
      setAiBusy(false);
      refreshAi();
    }
  };
  const transcriptWords = speech.transcript.trim().split(/\s+/).filter(Boolean).length;
  // File ghi âm tải lên 1 lần cho mỗi bản ghi (chấm thử bằng audio + nộp bài dùng chung đường dẫn)
  const uploadedRef = useRef<{ blob: Blob; url: string } | null>(null);
  const uploadRecording = async () => {
    const blob = blobRef.current!;
    if (uploadedRef.current?.blob === blob) return uploadedRef.current.url;
    const up = await http.post<{ data: { url: string } }>('/learner/uploads/recording', blob, { headers: { 'Content-Type': 'audio/webm' } });
    uploadedRef.current = { blob, url: up.data.data.url };
    return up.data.data.url;
  };

  useEffect(() => {
    setPhase('IDLE');
    setPrep(60);
    setElapsed(0);
    setAudioUrl(null);
    setMicError(null);
    setAiResult(null);
    speech.setTranscript('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partId]);

  useEffect(() => {
    if (phase !== 'PREP') return;
    if (prep <= 0) {
      void startRecording();
      return;
    }
    const id = setInterval(() => setPrep((p) => p - 1), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, prep]);

  useEffect(() => {
    if (phase !== 'RECORDING') return;
    const max = part?.responseSec ?? 180;
    if (elapsed >= max) {
      stopRecording();
      return;
    }
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, elapsed]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => chunksRef.current.push(e.data);
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        blobRef.current = blob;
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      rec.start();
      recRef.current = rec;
      speech.start();
      setAiResult(null);
      setElapsed(0);
      setPhase('RECORDING');
    } catch {
      setMicError('Không truy cập được micro. Hãy cấp quyền micro cho trình duyệt rồi thử lại.');
      setPhase('IDLE');
    }
  };

  const stopRecording = () => {
    recRef.current?.stop();
    speech.stop();
    setPhase('DONE');
  };

  const reset = () => {
    setPhase('IDLE');
    setPrep(60);
    setElapsed(0);
    setAudioUrl(null);
    setAiResult(null);
    speech.setTranscript('');
  };

  const submit = async () => {
    if (!part || !blobRef.current) return;
    setSending(true);
    try {
      // 1. Tải file ghi âm lên máy chủ  2. Nộp bài kèm đường dẫn file
      const audio = await uploadRecording();
      const transcript = speech.transcript.trim();
      let grade: (() => Promise<AiFeedback>) | null = null;
      if (assignmentId) {
        // bản chép lời gửi kèm (nội dung bài nộp) để giáo viên đọc cùng file ghi âm
        await submitAssignment.mutateAsync({ id: assignmentId, audioUrl: audio, content: transcript || undefined });
        grade = () => gradeAssignmentAi(assignmentId, transcript);
      } else {
        const r = await startAttempt({ questionIds: [part.id] });
        await submitAttempt(r.attempt.id, [{ questionId: part.id, audioUrl: audio, textAnswer: transcript || undefined, timeSpentMs: elapsed * 1000 }], elapsed);
        grade = () => gradeAttemptAi(r.attempt.id, part.id, transcript);
      }
      qc.invalidateQueries({ queryKey: ['learner', 'speaking-history'] });
      toast.success('Đã nộp bài nói', 'Giáo viên sẽ nhận xét theo 4 tiêu chí: Pronunciation, Fluency, Vocabulary, Grammar.');
      // AI chấm sơ bộ trên bản chép lời (lưu cho giáo viên tham khảo); ở lại trang để xem kết quả
      // AI nghe thẳng file ghi âm → không cần bản chép lời đủ dài
      if (ai?.enabled && ai.left > 0 && grade) {
        setPhase('IDLE');
        void runAi(grade, 'AI đã chấm sơ bộ bài nói');
      } else setPartId(null);
    } catch (e) {
      toast.error('Chưa nộp được bài nói', errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const cols: Column<HistoryRow>[] = [
    { key: 'part', header: 'Phần thi', render: (r) => <span className="font-bold text-slate-900">{r.part}</span> },
    { key: 'date', header: 'Ngày', render: (r) => new Date(r.date).toLocaleDateString(appLocale()) },
    { key: 'durationSec', header: 'Thời lượng', align: 'center', render: (r) => <span className="font-mono">{formatClock(r.durationSec)}</span> },
    { key: 'score', header: 'Điểm', align: 'center', render: (r) => (r.score !== undefined ? <span className="font-display font-extrabold text-indigo-700 text-base">{r.score.toFixed(1)}</span> : <span className="text-slate-400">—</span>) },
    {
      key: 'status',
      header: 'Trạng thái',
      align: 'right',
      render: (r) => (
        <Badge tone={r.status === 'GRADED' ? 'emerald' : 'amber'} dot>
          {r.status === 'GRADED' ? 'Đã chấm' : 'Chờ chấm'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        crumbs={exam === 'VSTEP' ? [{ label: 'Luyện Viết & Nói', to: '/app/writing-speaking' }, { label: 'Luyện Nói' }] : undefined}
        title={
          <>
            Luyện <span className="mark-coral mark">Nói</span> {exam}
          </>
        }
        icon={<Mic />}
        description="Ghi âm trả lời 3 phần thi Nói theo format Bộ GD&ĐT, nộp cho giáo viên nhận xét."
      />

      {!part ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {VSTEP_SPEAKING_PARTS.map((p, i) => (
              <Card key={p.id} hard hover padding="none" className="animate-fade-up flex flex-col overflow-hidden" style={{ animationDelay: `${i * 70}ms` }} onClick={() => setPartId(p.id)}>
                <div className="relative h-36">
                  <Img src={PART_PHOTO[i]} alt={p.part} wrapperClass="absolute inset-0" fallbackClass="bg-indigo-200" />
                  <div className="absolute inset-0 bg-slate-900/30" />
                  <span className="absolute top-3 left-3 w-10 h-10 rounded-xl bg-white border-2 border-slate-900 font-display font-extrabold flex items-center justify-center shadow-hard-sm">{i + 1}</span>
                  <Badge tone="slate" solid size="xs" className="absolute top-3 right-3" icon={<Clock className="w-3 h-3" />}>
                    {formatDur(p.responseSec)}
                  </Badge>
                </div>
                <div className="p-4 border-t-2 border-slate-900 flex-1 flex flex-col">
                  <h3 className="font-display font-bold text-slate-900">{p.part}</h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-3 leading-relaxed flex-1">{p.prompt}</p>
                  <Button size="sm" variant="primary" className="mt-4" leftIcon={<Mic className="w-4 h-4" />}>
                    Luyện phần này
                  </Button>
                </div>
              </Card>
            ))}
          </div>
          <Card hard className="animate-fade-up" style={{ animationDelay: '250ms' }}>
            <CardHeader title="Lịch sử bài nộp" subtitle="Các bản ghi âm gần đây" icon={<MessageSquare />} />
            <DataTable columns={cols} rows={HISTORY} dense emptyTitle="Chưa nộp bài nói nào" emptyDescription="Chọn một phần thi ở trên để ghi âm và nộp bài." />
          </Card>
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          <div className="space-y-4">
            <Card hard tone={PART_TONE[partIdx] ?? 'teal'} className="animate-fade-up">
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="sticker tilt-1">{part.part}</span>
                <Button size="xs" variant="white" onClick={() => setPartId(null)}>
                  Đổi phần thi
                </Button>
              </div>
              <p className="font-display text-lg font-semibold leading-relaxed">{part.prompt}</p>
              {part.imageUrl && <img src={part.imageUrl} alt="Tranh của đề" className="mt-4 max-h-80 w-full rounded-xl border border-slate-200 bg-white object-contain" />}
            </Card>

            {micError && (
              <Alert type="warning" title="Chưa có quyền micro" onClose={() => setMicError(null)}>
                {micError}
              </Alert>
            )}

            <div className="rounded-2xl border-2 border-slate-900 shadow-hard bg-paper text-center p-8 md:p-10 animate-fade-up" style={{ animationDelay: '80ms' }}>
              {phase === 'IDLE' && (
                <div className="space-y-4">
                  <div className="relative inline-flex">
                    <span className="absolute inset-0 rounded-full bg-violet-400/50 animate-pulse-ring" />
                    <button onClick={() => (part.prepSec > 0 ? (setPrep(part.prepSec), setPhase('PREP')) : void startRecording())} className="relative w-28 h-28 rounded-full bg-violet-500 border-4 border-slate-900 text-white flex items-center justify-center shadow-hard hover:-translate-y-1 transition">
                      <Mic className="w-12 h-12" />
                    </button>
                  </div>
                  <p className="font-display font-bold text-slate-900 text-lg">Nhấn để bắt đầu</p>
                  <p className="text-xs text-slate-600">{part.prepSec > 0 ? `Bạn có ${part.prepSec} giây chuẩn bị, sau đó máy tự động ghi âm` : 'Phần này không có thời gian chuẩn bị — ghi âm bắt đầu ngay,'} tối đa {formatDur(part.responseSec)}.</p>
                </div>
              )}
              {phase === 'PREP' && (
                <div className="space-y-3 animate-scale-in">
                  <span className="sticker tilt-2 !bg-amber-300">Thời gian chuẩn bị</span>
                  <p className="font-display text-7xl font-extrabold text-slate-900 tabular-nums">{prep}</p>
                  <p className="text-xs text-slate-600">Hãy gạch ý chính trong đầu. Ghi âm sẽ tự bắt đầu.</p>
                  <Button variant="outline" size="sm" onClick={() => void startRecording()}>
                    Bỏ qua, ghi âm ngay
                  </Button>
                </div>
              )}
              {phase === 'RECORDING' && (
                <div className="space-y-4 animate-scale-in">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-violet-500 border-2 border-slate-900 text-white font-bold text-sm shadow-hard-sm">
                    <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" /> REC · {formatClock(elapsed)} / {formatClock(part.responseSec)}
                  </div>
                  <div className="flex items-end justify-center gap-1 h-24">
                    {Array.from({ length: BAR_COUNT }).map((_, i) => (
                      <span key={i} className={cn('w-2 rounded-full border border-slate-900 animate-bounce-soft', i % 3 === 0 ? 'bg-violet-500' : i % 3 === 1 ? 'bg-amber-300' : 'bg-indigo-500')} style={{ height: `${20 + ((i * 37) % 60)}%`, animationDelay: `${(i % 7) * 90}ms`, animationDuration: `${0.6 + (i % 4) * 0.15}s` }} />
                    ))}
                  </div>
                  {speech.supported && (
                    <p className="mx-auto max-w-lg min-h-[2.5rem] text-sm text-slate-600">
                      {speech.transcript.split(' ').slice(-24).join(' ')} <span className="text-slate-400">{speech.interim}</span>
                    </p>
                  )}
                  <Button variant="danger" size="lg" leftIcon={<Square className="w-4 h-4 fill-current" />} onClick={stopRecording}>
                    Dừng ghi âm
                  </Button>
                </div>
              )}
              {phase === 'DONE' && (
                <div className="space-y-4 animate-scale-in">
                  <div className="w-16 h-16 rounded-full bg-emerald-400 border-2 border-slate-900 text-slate-900 flex items-center justify-center mx-auto animate-pop shadow-hard-sm">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <p className="font-display font-bold text-slate-900 text-lg">Đã ghi xong · {formatClock(elapsed)}</p>
                  {audioUrl ? (
                    <audio controls src={audioUrl} className="w-full max-w-md mx-auto" />
                  ) : (
                    <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
                      <Play className="w-3 h-3" /> Đang xử lý bản ghi...
                    </p>
                  )}
                  {/* Bản chép lời: tự động (Chrome / Edge) hoặc tự gõ — dùng cho AI chấm và giáo viên đọc kèm */}
                  <div className="mx-auto max-w-xl text-left">
                    <p className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" /> Bản chép lời {speech.supported ? '(tự động — sửa lại chỗ nhận sai)' : '(trình duyệt không tự chép lời — hãy gõ lại nội dung đã nói)'}
                      </span>
                      <span className="tabular-nums text-slate-500">{transcriptWords} từ</span>
                    </p>
                    <Textarea value={speech.transcript} onChange={(e) => speech.setTranscript(e.target.value)} placeholder="Nội dung bạn đã nói…" className="min-h-[110px] text-[14px]" />
                    {speech.error && <p className="mt-1 text-[11px] text-amber-700">{speech.error}</p>}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button variant="outline" leftIcon={<RotateCcw className="w-4 h-4" />} onClick={reset}>
                      Ghi lại
                    </Button>
                    {ai?.enabled && (
                      <Button
                        variant="outline"
                        leftIcon={<Bot className="w-4 h-4" />}
                        loading={aiBusy}
                        disabled={ai.left === 0}
                        title={ai.left === 0 ? 'Đã hết lượt chấm AI hôm nay' : `AI nghe file ghi âm để chấm phát âm, độ trôi chảy · còn ${ai.left} lượt hôm nay`}
                        onClick={() => part && void runAi(async () => previewAi(part.id, speech.transcript, await uploadRecording()), 'AI đã chấm thử')}
                      >
                        Chấm thử bằng AI
                      </Button>
                    )}
                    <Button variant="success" leftIcon={<Send className="w-4 h-4" />} onClick={() => void submit()} loading={sending}>
                      Nộp bài nói
                    </Button>
                  </div>
                </div>
              )}
            </div>
            {aiBusy && <p className="rounded-xl border border-indigo-500/30 bg-indigo-500/[0.05] px-4 py-3 text-sm text-indigo-800">{`AI đang nghe file ghi âm và chấm theo 4 tiêu chí ${exam}… (khoảng 20–40 giây)`}</p>}
            {aiResult && <AiFeedbackPanel data={aiResult} exam={exam} title={aiResult.stored ? 'AI chấm sơ bộ bài đã nộp' : 'AI chấm thử bài nói'} />}
            <AiProgress kind="SPEAKING" />
          </div>
          <aside className="space-y-4">
            <Card hard padding="sm" className="animate-slide-in-right">
              <CardHeader title="Tiêu chí chấm" className="mb-2" />
              <ul className="space-y-2 text-xs text-slate-700">
                {['Pronunciation — phát âm rõ, trọng âm đúng', 'Fluency — trôi chảy, ít ngập ngừng', 'Vocabulary — từ vựng phù hợp chủ đề', 'Grammar — cấu trúc đa dạng, chính xác'].map((t) => (
                  <li key={t} className="flex gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                    {t}
                  </li>
                ))}
              </ul>
            </Card>
            <Card hard tone="yellow" padding="sm" className="animate-slide-in-right" style={{ animationDelay: '100ms' }}>
              <p className="text-xs font-extrabold uppercase tracking-wide mb-1">Mẹo nhanh</p>
              <p className="text-xs leading-relaxed">Mỗi ý trả lời theo công thức: Nêu ý → Giải thích → Ví dụ cá nhân. Đừng im lặng quá 3 giây; dùng "Well, let me think…" để nối ý.</p>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
};
