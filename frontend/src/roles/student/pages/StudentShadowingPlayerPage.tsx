/**
 * Trang luyện Nghe & nói theo một video: nghe từng câu → nói đuổi theo → máy nhận giọng (Web Speech API) chấm khớp từng từ.
 * Chế độ tự động: nghe câu → tự ghi âm → chấm → sang câu tiếp. Phát liên tục: phụ đề sáng theo video.
 * Phím tắt: Space nghe câu · M nói theo / dừng · ← → đổi câu · L lặp câu.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Eye, EyeOff, Headphones, Loader2, Mic, Pause, Play, Repeat, Sparkles, Square, Volume2, Wand2 } from 'lucide-react';
import type { ShadowSegment } from '@toeic-vstep/shared';
import { useDocumentTitle } from '@/shared/hooks';
import { useYouTubeClip } from '@/shared/hooks/useYouTubeClip';
import { useSpeechTranscript } from '@/shared/hooks/useSpeechTranscript';
import { Badge, Button, EmptyState, Kbd, Segmented, Skeleton } from '@/shared/components/ui';
import { useSaveShadowProgress, useShadowVideo } from '@/shared/api/shadowing';
import { scoreShadow, type ShadowResult } from '@/shared/utils/shadowScore';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';

type SubMode = 'BOTH' | 'EN' | 'HIDE';
type Phase = 'idle' | 'playing' | 'recording' | 'scoring';
type Attempt = ShadowResult & { spoken: string; audioUrl?: string };

const RATES = [0.5, 0.75, 1, 1.25];
const tone = (s: number) => (s >= 85 ? 'text-emerald-600' : s >= 60 ? 'text-amber-600' : 'text-rose-600');
const toneBg = (s: number) => (s >= 85 ? 'bg-emerald-50 text-emerald-700' : s >= 60 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700');

export const StudentShadowingPlayerPage: React.FC = () => {
  const { id = '' } = useParams();
  const { data: video, isLoading, error } = useShadowVideo(id);
  useDocumentTitle(video?.title ?? 'Nghe & nói theo');
  const segs: ShadowSegment[] = useMemo(() => video?.segments ?? [], [video]);
  const save = useSaveShadowProgress(id);
  const clip = useYouTubeClip(video?.status === 'READY' ? video.youtubeId : null);
  const speech = useSpeechTranscript('en-US');

  const [idx, setIdx] = useState(0);
  const [rate, setRate] = useState(1);
  const [sub, setSub] = useState<SubMode>('BOTH');
  const [loop, setLoop] = useState(false);
  const [auto, setAuto] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [continuous, setContinuous] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [attempts, setAttempts] = useState<Record<number, Attempt>>({});
  const [recLeft, setRecLeft] = useState(0);

  // bắt đầu ở câu đang luyện dở
  const started = useRef(false);
  useEffect(() => {
    if (video && !started.current) {
      started.current = true;
      setIdx(Math.min(video.progress?.lastIndex ?? 0, Math.max(0, video.segments.length - 1)));
    }
  }, [video]);

  // refs cho callback hẹn giờ (tránh closure cũ)
  const st = useRef({ idx, rate, loop, auto, segs });
  st.current = { idx, rate, loop, auto, segs };
  const heard = useRef({ text: '', interim: '' });
  heard.current = { text: speech.transcript, interim: speech.interim || heard.current.interim };
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const clearTimers = () => (timers.current.forEach(clearTimeout), (timers.current = []));
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(
    () => () => {
      clearTimers();
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    []
  );

  const seg = segs[idx];

  const stopAll = useCallback(() => {
    clearTimers();
    clip.stop();
    setContinuous(false);
    if (recorder.current?.state === 'recording') recorder.current.stop();
    speech.stop();
    setPhase('idle');
  }, [clip, speech]);

  const go = (i: number) => {
    stopAll();
    setReveal(false);
    setIdx(Math.max(0, Math.min(segs.length - 1, i)));
  };

  const finishRecording = useCallback(() => {
    clearTimers();
    if (recorder.current?.state === 'recording') recorder.current.stop();
    speech.stop();
    setPhase('scoring');
    const i = st.current.idx;
    // Chrome trả kết quả cuối sau khi dừng một nhịp → đợi rồi mới chấm
    later(() => {
      const spoken = (heard.current.text || heard.current.interim).trim();
      setPhase('idle');
      // không nghe được tiếng nào → micro lỗi / nói quá nhỏ: không chấm, không lưu điểm 0
      if (speech.supported && !spoken) {
        setAuto(false);
        toast.info('Máy chưa nghe được giọng bạn', 'Kiểm tra micro rồi nói to, rõ hơn.');
        return;
      }
      const r = scoreShadow(st.current.segs[i].text, spoken);
      setAttempts((a) => ({ ...a, [i]: { ...r, spoken, audioUrl: a[i]?.audioUrl } }));
      if (speech.supported) save.mutate({ index: i, score: r.score });
      if (st.current.auto && i + 1 < st.current.segs.length) later(() => (setIdx(i + 1), setReveal(false), playRef.current(i + 1)), 1600);
      else if (st.current.auto) setAuto(false);
    }, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech, save]);

  const startRecording = useCallback(async () => {
    const i = st.current.idx;
    const s = st.current.segs[i];
    if (!s) return;
    clip.stop();
    clearTimers();
    try {
      if (!stream.current || stream.current.getTracks().every((t) => t.readyState === 'ended')) stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      toast.error('Chưa bật được micro', 'Hãy cho phép trình duyệt dùng micro (biểu tượng ổ khoá cạnh địa chỉ web).');
      setAuto(false);
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream.current);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
      setAttempts((a) => {
        if (a[i]?.audioUrl) URL.revokeObjectURL(a[i].audioUrl!);
        return { ...a, [i]: { ...(a[i] ?? { score: 0, words: [], spoken: '' }), audioUrl: url } };
      });
    };
    recorder.current = rec;
    heard.current = { text: '', interim: '' };
    rec.start();
    speech.start();
    setPhase('recording');
    // tự dừng: độ dài câu × 1.5 + 1.5 giây (tối thiểu 3 giây)
    const ms = Math.max(3000, (s.endMs - s.startMs) * 1.5 + 1500);
    setRecLeft(ms);
    const t0 = Date.now();
    const tick = window.setInterval(() => {
      const left = ms - (Date.now() - t0);
      setRecLeft(Math.max(0, left));
      if (left <= 0) clearInterval(tick);
    }, 100);
    timers.current.push(tick);
    later(finishRecording, ms);
  }, [clip, speech, finishRecording]);

  const playSentence = useCallback(
    (i = st.current.idx) => {
      const s = st.current.segs[i];
      if (!s) return;
      clearTimers();
      setContinuous(false);
      const ok = clip.play(Math.max(0, s.startMs / 1000 - 0.15), s.endMs / 1000 + 0.25, st.current.rate, () => {
        if (st.current.loop) return later(() => playRef.current(i), 700);
        if (st.current.auto) return later(() => void startRecording(), 250);
        setPhase('idle');
      });
      if (ok) setPhase('playing');
      else toast.info('Video đang tải', 'Đợi một chút rồi bấm lại.');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clip, startRecording]
  );

  const playRef = useRef(playSentence);
  playRef.current = playSentence;

  const playContinuous = () => {
    if (continuous) return stopAll();
    stopAll();
    const s = segs[idx];
    const last = segs[segs.length - 1];
    if (!s || !clip.play(s.startMs / 1000, last.endMs / 1000 + 0.5, rate, () => setContinuous(false))) return;
    setContinuous(true);
    const tick = window.setInterval(() => {
      const t = clip.now() * 1000;
      const k = st.current.segs.findIndex((x, n) => t >= x.startMs - 100 && t < (st.current.segs[n + 1]?.startMs ?? Infinity));
      if (k >= 0 && k !== st.current.idx) setIdx(k);
    }, 200);
    timers.current.push(tick);
  };

  // cuộn danh sách câu tới câu đang chọn (chỉ trong khung, không cuộn cả trang)
  useEffect(() => {
    const box = listRef.current;
    const row = box?.querySelector<HTMLElement>(`[data-idx="${idx}"]`);
    if (box && row) box.scrollTo({ top: row.offsetTop - box.clientHeight / 2 + row.clientHeight / 2, behavior: 'smooth' });
  }, [idx]);

  // phím tắt
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        phase === 'playing' ? stopAll() : playSentence();
      } else if (e.key === 'm' || e.key === 'M') phase === 'recording' ? finishRecording() : void startRecording();
      else if (e.key === 'ArrowRight') go(idx + 1);
      else if (e.key === 'ArrowLeft') go(idx - 1);
      else if (e.key === 'l' || e.key === 'L') setLoop((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (isLoading)
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <Skeleton className="h-[480px] rounded-2xl" />
      </div>
    );
  if (error || !video)
    return <EmptyState icon={<Headphones />} title="Không tìm thấy video" description="Video có thể đã bị xoá." action={<Button to="/app/listen-repeat">Về danh sách video</Button>} />;
  if (video.status !== 'READY')
    return (
      <EmptyState
        icon={video.status === 'PROCESSING' ? <Loader2 className="animate-spin" /> : <Headphones />}
        title={video.status === 'PROCESSING' ? 'AI đang chép phụ đề video…' : 'Chưa xử lý được video này'}
        description={video.status === 'PROCESSING' ? 'Trang tự mở khi xong, thường mất 15–60 giây.' : video.error}
        action={<Button to="/app/listen-repeat">Về danh sách video</Button>}
      />
    );

  const best = video.progress?.scores ?? {};
  const doneCount = video.progress?.done.length ?? 0;
  const scoreVals = Object.values(best);
  const avg = scoreVals.length ? Math.round(scoreVals.reduce((a, b) => a + b, 0) / scoreVals.length) : null;
  const att = attempts[idx];
  const hideText = sub === 'HIDE' && !reveal && !att?.words.length;
  const busy = phase === 'recording' || phase === 'scoring';

  return (
    <div className="space-y-5">
      {/* Tiêu đề */}
      <div className="flex flex-wrap items-start gap-3">
        <Link to="/app/listen-repeat" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900" aria-label="Về danh sách video">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-indigo-700">Nghe & nói theo</p>
          <h1 className="font-display text-xl font-extrabold leading-snug text-slate-900 md:text-2xl">{video.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-slate-500">
            {video.channel && <span>{video.channel}</span>}
            {video.level && (
              <Badge tone="indigo" size="xs">
                {video.level}
              </Badge>
            )}
            <span>{`· ${segs.length} câu`}</span>
            <a href={`https://www.youtube.com/watch?v=${video.youtubeId}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-800">
              · Mở trên YouTube <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* ===== Cột trái: video + câu đang luyện ===== */}
        <div className="space-y-4">
          <div data-tour="shadow-video" className="relative overflow-hidden rounded-2xl bg-slate-900 shadow-sm">
            <div className="aspect-video [&_iframe]:h-full [&_iframe]:w-full" ref={clip.mountRef} />
            {/* chặn bấm vào video (điều khiển bằng nút bên dưới) */}
            <button type="button" onClick={() => (phase === 'playing' || continuous ? stopAll() : playSentence())} className="absolute inset-0" aria-label={phase === 'playing' ? 'Tạm dừng' : 'Nghe câu này'} />
            {clip.failed && <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 p-6 text-center text-sm text-white">Video không phát được (chủ kênh chặn nhúng hoặc đã gỡ).</div>}
            {!clip.ready && !clip.failed && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-white/70" />
              </div>
            )}
          </div>

          <div data-tour="shadow-sentence" className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3 text-[12px] font-semibold text-slate-500">
              <span>{`Câu ${idx + 1}/${segs.length}`}</span>
              {best[idx] !== undefined && <span className={cn('rounded-full px-2 py-0.5', toneBg(best[idx]))}>{`Tốt nhất ${best[idx]}%`}</span>}
            </div>

            {/* câu tiếng Anh: tô màu theo kết quả chấm */}
            <div className="relative mt-3">
              <p className={cn('font-display text-xl font-bold leading-relaxed text-slate-900 md:text-2xl', hideText && 'select-none blur-md')}>
                {att?.words.length ? att.words.map((w, k) => <span key={k} className={cn(w.ok ? 'text-emerald-700' : 'text-rose-600 underline decoration-rose-300 decoration-2 underline-offset-4')}>{w.raw} </span>) : seg?.text}
              </p>
              {hideText && (
                <button type="button" onClick={() => setReveal(true)} className="absolute inset-0 flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-700">
                  <Eye className="h-4 w-4" /> Nghe chay — bấm để hiện câu
                </button>
              )}
            </div>
            {sub === 'BOTH' && seg?.textVi && !hideText && <p className="mt-2 text-[15px] text-slate-500" data-no-i18n>{seg.textVi}</p>}

            {/* kết quả lần nói */}
            {att && (att.words.length > 0 || att.audioUrl) && phase !== 'recording' && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3">
                {att.words.length > 0 && (
                  <div className="flex items-baseline gap-1">
                    <span className={cn('font-display text-3xl font-extrabold', tone(att.score))}>{att.score}</span>
                    <span className="text-sm font-semibold text-slate-400">%</span>
                  </div>
                )}
                <div className="min-w-0 flex-1 text-[13px] text-slate-600">
                  {att.words.length > 0 ? (
                    <>
                      <p className="font-semibold text-slate-800">{att.score >= 85 ? 'Rất tốt — gần như khớp hoàn toàn!' : att.score >= 60 ? 'Khá ổn — chú ý các từ tô đỏ.' : 'Nghe lại mẫu rồi nói chậm, rõ từng từ.'}</p>
                      <p className="truncate">
                        Máy nghe được: <span data-no-i18n>“{att.spoken || '…'}”</span>
                      </p>
                    </>
                  ) : (
                    <p>Trình duyệt này chưa nhận giọng nói — hãy tự so giọng bạn với mẫu.</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" leftIcon={<Volume2 className="h-4 w-4" />} onClick={() => playSentence()}>
                    Mẫu
                  </Button>
                  {att.audioUrl && (
                    <Button size="sm" variant="outline" leftIcon={<Play className="h-4 w-4" />} onClick={() => void new Audio(att.audioUrl).play()}>
                      Giọng bạn
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* nút điều khiển */}
            <div data-tour="shadow-controls" className="mt-5 flex items-center justify-center gap-2 sm:gap-3">
              <button type="button" onClick={() => go(idx - 1)} disabled={idx === 0 || busy} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:border-slate-400 disabled:opacity-40" aria-label="Câu trước" title="Câu trước (←)">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <Button size="lg" variant="outline" disabled={busy} leftIcon={phase === 'playing' ? <Pause className="h-4 w-4" /> : <Headphones className="h-4 w-4" />} onClick={() => (phase === 'playing' ? stopAll() : playSentence())}>
                <span className="hidden sm:inline">{phase === 'playing' ? 'Dừng' : 'Nghe câu'}</span>
              </Button>
              <button
                type="button"
                onClick={() => (phase === 'recording' ? finishRecording() : void startRecording())}
                disabled={phase === 'scoring' || phase === 'playing'}
                className={cn('relative inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] sm:px-6 font-semibold text-white shadow-lg transition disabled:opacity-50', phase === 'recording' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700')}
                title="Nói theo (M)"
              >
                {phase === 'recording' && <span className="absolute inset-0 animate-ping rounded-full bg-rose-500/40" />}
                {phase === 'scoring' ? <Loader2 className="h-5 w-5 animate-spin" /> : phase === 'recording' ? <Square className="relative h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
                <span className="relative">{phase === 'scoring' ? 'Đang chấm…' : phase === 'recording' ? `Dừng (${Math.ceil(recLeft / 1000)}s)` : 'Nói theo'}</span>
              </button>
              <button type="button" onClick={() => go(idx + 1)} disabled={idx >= segs.length - 1 || busy} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:border-slate-400 disabled:opacity-40" aria-label="Câu sau" title="Câu sau (→)">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            {phase === 'recording' && (
              <p className="mt-3 text-center text-[13px] text-rose-600">
                Đang ghi âm… nói to, rõ theo câu mẫu{speech.interim && <span data-no-i18n>{`: “${speech.interim}”`}</span>}
              </p>
            )}
            {!speech.supported && <p className="mt-3 text-center text-[12px] text-slate-400">Dùng Chrome hoặc Edge để máy chấm độ khớp phát âm.</p>}
          </div>

          {/* tuỳ chọn */}
          <div data-tour="shadow-options" className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-[13px]">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              Tốc độ
              <Segmented size="sm" value={String(rate)} onChange={(v) => setRate(Number(v))} options={RATES.map((r) => ({ value: String(r), label: `${r}×` }))} />
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
              Phụ đề
              <Segmented
                size="sm"
                value={sub}
                onChange={(v) => (setSub(v as SubMode), setReveal(false))}
                options={[
                  { value: 'BOTH', label: 'Anh + Việt' },
                  { value: 'EN', label: 'Tiếng Anh' },
                  { value: 'HIDE', label: 'Nghe chay' },
                ]}
              />
            </label>
            <button type="button" onClick={() => setLoop((v) => !v)} className={cn('inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition-colors', loop ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600 hover:border-slate-400')} title="Lặp lại câu (L)">
              <Repeat className="h-4 w-4" /> Lặp câu
            </button>
            <button
              type="button"
              onClick={() => (auto ? (setAuto(false), stopAll()) : (setAuto(true), (st.current.auto = true), playSentence()))}
              className={cn('inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition-colors', auto ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-600 hover:border-slate-400')}
              title="Tự động: nghe → nói theo → chấm → câu tiếp"
            >
              <Wand2 className="h-4 w-4" /> {auto ? 'Đang tự động — bấm để dừng' : 'Tự động nghe → nói'}
            </button>
            <span className="hidden items-center gap-1 text-slate-400 xl:inline-flex">
              <Kbd>Space</Kbd> nghe câu · <Kbd>M</Kbd> nói theo · <Kbd>←</Kbd>
              <Kbd>→</Kbd> đổi câu
            </span>
          </div>
        </div>

        {/* ===== Cột phải: tiến độ + toàn bộ câu ===== */}
        <aside data-tour="shadow-transcript" className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start">
          <div className="border-b border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-slate-900">Phụ đề</p>
              <button type="button" onClick={playContinuous} className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-colors', continuous ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')}>
                {continuous ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} {continuous ? 'Dừng phát' : 'Phát liên tục'}
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3 text-[13px] text-slate-500">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${segs.length ? (doneCount / segs.length) * 100 : 0}%` }} />
              </div>
              <span>{`${doneCount}/${segs.length} câu${avg !== null ? ` · TB ${avg}%` : ''}`}</span>
            </div>
          </div>
          <div ref={listRef} className="relative max-h-[60vh] flex-1 overflow-y-auto p-2 lg:max-h-none">
            {segs.map((s, i) => {
              const b = best[i];
              const on = i === idx;
              return (
                <button key={i} type="button" data-idx={i} onClick={() => (go(i), later(() => playRef.current(i), 50))} className={cn('flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors', on ? 'bg-indigo-50 ring-1 ring-indigo-200' : 'hover:bg-slate-50')}>
                  <span className={cn('mt-0.5 w-6 shrink-0 text-right text-[12px] font-semibold tabular-nums', on ? 'text-indigo-700' : 'text-slate-400')}>{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[14px] leading-snug', on ? 'font-semibold text-slate-900' : 'text-slate-700', sub === 'HIDE' && !on && b === undefined && 'select-none blur-[5px]')}>{s.text}</span>
                    {sub === 'BOTH' && s.textVi && on && <span className="mt-0.5 block text-[13px] text-slate-500" data-no-i18n>{s.textVi}</span>}
                  </span>
                  {b !== undefined ? (
                    <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-bold', toneBg(b))}>{b}</span>
                  ) : on && phase === 'playing' ? (
                    <Volume2 className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-indigo-600" />
                  ) : null}
                </button>
              );
            })}
          </div>
          {sub === 'HIDE' && (
            <div className="flex items-center gap-2 border-t border-slate-200 px-4 py-2.5 text-[12px] text-slate-500">
              <EyeOff className="h-3.5 w-3.5" /> Nghe chay: câu hiện ra sau khi bạn nói theo.
            </div>
          )}
          {doneCount === segs.length && segs.length > 0 && (
            <div className="flex items-center gap-2 border-t border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-semibold text-emerald-700">
              <Sparkles className="h-4 w-4" /> Bạn đã nói theo hết video này!
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default StudentShadowingPlayerPage;
