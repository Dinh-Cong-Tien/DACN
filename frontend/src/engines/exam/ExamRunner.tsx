import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IMockTest, IQuestion } from '@toeic-vstep/shared';
import { Clock, Flag, Send, AlertTriangle, Maximize2, Minimize2, Grid3X3, X, ArrowLeft, ArrowRight, Volume2, Play, Lock, ShieldCheck, Headphones, BookOpen, PenLine, Mic } from 'lucide-react';
import { buildStages, stageAt, type StageKey } from '@/shared/utils/examStages';
import { QuestionRenderer, PassageBlock } from './QuestionRenderer';
import { EssayTask, SpeakingTask, isTaskQuestion, uploadsInFlight, waitUploads } from './ExamTaskInput';
import { cn, formatClock } from '@/shared/utils';
import { Button, Modal, Logo, Badge } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';

export interface ExamResultPayload {
  answers: Record<string, string>;
  flagged: string[];
  timeSpentSec: number;
  correctCount: number;
  total: number;
  bySection: { name: string; correct: number; total: number }[];
  /** Thời gian đã ở trên từng câu (ms, cộng dồn các lần quay lại; tab ẩn không tính) */
  timeMs: Record<string, number>;
  /** Chế độ thi thật: số lần rời màn hình thi / thoát toàn màn hình (lưu vào client_info của lượt làm) */
  integrity?: { strict: true; tabSwitches: number; fullscreenExits: number };
}

/** Tiến trình phòng thi báo lên máy chủ (máy chủ chỉ cho tăng — xem exam-clock.ts ở @toeic-vstep/shared) */
export interface ExamProgress {
  shiftSec: number;
  lockBefore: number;
  played: string[];
}

interface ExamRunnerProps {
  test: IMockTest;
  /** Trả Promise → nộp lỗi (mạng) thì phòng thi mở lại, hiện nút "Nộp lại" thay vì treo */
  onSubmitExam: (result: ExamResultPayload) => void | Promise<unknown>;
  onExit?: () => void;
  /**
   * timeMs = thời gian đã ở trên câu tính tới lúc chọn (ms).
   * key = phương án đã chọn; với bài Viết là nội dung bài, bài Nói là url file ghi âm ('' = xoá bài làm)
   */
  onSaveAnswer?: (questionId: string, key: string, timeMs?: number) => void;
  /** Đánh dấu/bỏ đánh dấu câu (để tự lưu cùng đáp án) */
  onToggleFlag?: (questionId: string, flagged: boolean, key?: string) => void;
  /** Làm tiếp lượt đang dở: đáp án, cờ và thời gian đã trôi qua (giây) */
  initialAnswers?: Record<string, string>;
  initialFlagged?: string[];
  initialElapsedSec?: number;
  /** Báo số giây đã làm mỗi giây (để tự lưu — vào lại làm tiếp đúng thời gian còn lại) */
  onTick?: (elapsedSec: number) => void;
  /** Nhịp chuẩn (giây / câu): hiện đồng hồ từng câu, đổi màu khi chậm — luyện tốc độ Reading */
  paceSec?: number;
  /**
   * Mốc nhịp trong bài (mô phỏng Reading): tới `atSec` mà chưa qua câu `endIndex` (chỉ số câu cuối của phần) → cảnh báo;
   * thanh trên hiện mốc của phần đang làm (đỏ khi đã trễ).
   */
  pacing?: { label: string; atSec: number; endIndex: number }[];
  /**
   * Chế độ thi thật (đề full có giờ): chia chặng theo kỹ năng (examStages.ts), mỗi chặng giờ riêng + màn hình hướng dẫn,
   * hết giờ / bấm kết thúc thì khoá chặng; phần Nghe không quay lại nhóm câu đã qua; đếm số lần rời màn hình thi.
   */
  strict?: boolean;
  /**
   * Đồng hồ theo máy chủ (đề full có giờ): `startedAtMs` đã quy về giờ máy học viên. Thời gian chạy liên tục kể cả khi
   * thoát ra / tải lại trang; màn hình hướng dẫn chặng không dừng đồng hồ. `progress` = trạng thái đã lưu ở máy chủ
   * (khoá chặng, audio đã phát) để tải lại trang không vượt được luật thi.
   */
  serverClock?: { startedAtMs: number; progress: ExamProgress };
  /** Báo tiến trình mới; `urgent` = cần lưu ngay (vừa kết thúc chặng) */
  onProgress?: (p: ExamProgress, urgent: boolean) => void;
}

const STAGE_ICON: Record<StageKey, React.ElementType> = { LISTENING: Headphones, READING: BookOpen, WRITING: PenLine, SPEAKING: Mic };

/** Đồng hồ từng câu so với nhịp chuẩn (ExamRunner render lại mỗi giây theo đồng hồ chung) */
const PaceChip: React.FC<{ sec: number; pace: number }> = ({ sec, pace }) => (
  <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 tabular-nums', sec > pace * 1.5 ? 'bg-rose-100 text-rose-700' : sec > pace ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600')} title={`Nhịp chuẩn ${pace} giây / câu`}>
    <Clock className="h-3.5 w-3.5" /> {sec}s / {pace}s
  </span>
);

/** Engine thi thử: focus mode, đếm ngược, auto-submit, bảng câu hỏi, cờ đánh dấu */
export const ExamRunner: React.FC<ExamRunnerProps> = ({ test, onSubmitExam, onExit, onSaveAnswer, onToggleFlag, initialAnswers, initialFlagged, initialElapsedSec = 0, onTick, paceSec, pacing, strict, serverClock, onProgress }) => {
  const sections = test.sections;
  const allQuestions: IQuestion[] = useMemo(() => sections.flatMap((s) => s.questions), [sections]);
  // durationMinutes <= 0: luyện tập không giới hạn thời gian — đồng hồ đếm lên, không tự nộp
  const timed = test.durationMinutes > 0;
  const totalSec = test.durationMinutes * 60;

  // Thi thật, tải lại trang: mở đúng câu đã tới (câu trước lockBefore đã khoá ở máy chủ), không quay về câu 1
  const [currentIndex, setCurrentIndex] = useState(() => Math.max(0, Math.min(serverClock?.progress.lockBefore ?? 0, allQuestions.length - 1)));
  const [answers, setAnswers] = useState<Record<string, string>>(() => ({ ...(initialAnswers ?? {}) }));
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set(initialFlagged ?? []));
  // Đồng hồ máy chủ: đã trôi = thời gian thực từ lúc bắt đầu + phần bỏ khi kết thúc chặng sớm
  const synced = timed && !!serverClock;
  const shiftRef = useRef(serverClock?.progress.shiftSec ?? 0);
  const wallElapsed = () => (serverClock ? Math.max(0, Math.floor((Date.now() - serverClock.startedAtMs) / 1000)) + shiftRef.current : 0);
  const [remaining, setRemaining] = useState(() => totalSec - (synced ? wallElapsed() : initialElapsedSec));
  const [elapsed, setElapsed] = useState(initialElapsedSec);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // Nộp lỗi (mất mạng) → không tự nộp lại liên tục; hiện hộp thoại "Nộp lại"
  const [submitFailed, setSubmitFailed] = useState(false);
  const waitingUpload = useRef(false);
  const submittingRef = useRef(false);
  const finalizeRef = useRef<() => void>(() => undefined);
  const [sending, setSending] = useState(false);

  // ---- Chế độ thi thật: chặng theo kỹ năng
  const stages = useMemo(() => (strict && timed ? buildStages(test) : []), [strict, timed, test]);
  const staged = stages.length > 1;
  const clock = timed ? totalSec - Math.max(0, remaining) : elapsed;
  const stageIdx = staged ? stageAt(stages, clock) : -1;
  const stage = staged ? stages[stageIdx] : null;
  // chặng cao nhất đã bấm "Bắt đầu" (màn hình hướng dẫn; đồng hồ dừng khi đang đọc hướng dẫn)
  const [introAck, setIntroAck] = useState(-1);
  const showIntro = staged && !submitted && introAck < stageIdx;
  const [endStageOpen, setEndStageOpen] = useState(false);
  const integrity = useRef({ tabSwitches: 0, fullscreenExits: 0 });
  // Câu trước lockBefore đã khoá (lưu ở máy chủ — tải lại trang vẫn khoá)
  const [lockBefore, setLockBefore] = useState(serverClock?.progress.lockBefore ?? 0);
  const lockRef = useRef(lockBefore);
  lockRef.current = lockBefore;
  const playedRef = useRef<Set<string>>(new Set(serverClock?.progress.played ?? []));
  const report = useCallback((urgent: boolean) => onProgress?.({ shiftSec: shiftRef.current, lockBefore: lockRef.current, played: [...playedRef.current] }, urgent), [onProgress]);
  const raiseLock = (i: number, urgent = false) => {
    if (i <= lockRef.current) return;
    lockRef.current = i;
    setLockBefore(i);
    report(urgent);
  };

  const current = allQuestions[currentIndex];
  const currentSection = sections.find((s) => s.questions.some((q) => q.id === current?.id));

  // Thời gian trên từng câu: cộng dồn khi rời câu; tab ẩn không tính
  const timeRef = useRef<Record<string, number>>({});
  const enterRef = useRef(Date.now());
  const curIdRef = useRef<string | undefined>(current?.id);
  const flushTime = () => {
    const id = curIdRef.current;
    if (id && document.visibilityState !== 'hidden') timeRef.current[id] = (timeRef.current[id] ?? 0) + (Date.now() - enterRef.current);
    enterRef.current = Date.now();
  };
  useEffect(() => {
    flushTime();
    curIdRef.current = current?.id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);
  useEffect(() => {
    const onVis = () => (document.visibilityState === 'hidden' ? flushTime() : (enterRef.current = Date.now()));
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const msOn = (id: string) => (timeRef.current[id] ?? 0) + (id === curIdRef.current ? Date.now() - enterRef.current : 0);

  const finalize = useCallback(() => {
    // submittingRef (đồng bộ): setSubmitted(true) là cập nhật ưu tiên thường, còn react-query (useSyncExternalStore) bắt trang cha
    // render lại NGAY → ExamRunner render với submitted cũ = false, hiệu ứng hết giờ chạy lại → nộp lặp ~50 lần, trang sập
    if (submitted || submittingRef.current || waitingUpload.current) return;
    if (uploadsInFlight()) {
      // bài nói vừa ghi đang tải lên → nộp ngay khi xong (đáp án mới nhất), không nộp file cũ
      waitingUpload.current = true;
      toast.info('Đang lưu bài nói…', 'Bài sẽ được nộp ngay khi tải lên xong.');
      void waitUploads().then(() =>
        setTimeout(() => {
          waitingUpload.current = false;
          finalizeRef.current();
        }, 0)
      );
      return;
    }
    submittingRef.current = true;
    setSubmitted(true);
    let correct = 0;
    const bySection = sections.map((s) => {
      let c = 0;
      s.questions.forEach((q) => {
        // bài Viết / Nói giáo viên chấm sau, không tính vào số câu đúng
        if (isTaskQuestion(q) || !q.correctAnswer) return;
        const key = typeof q.correctAnswer === 'string' ? q.correctAnswer : Array.isArray(q.correctAnswer) ? q.correctAnswer[0] : q.correctAnswer.key;
        if (answers[q.id] === key) c++;
      });
      correct += c;
      return { name: s.name, correct: c, total: s.questions.filter((q) => !isTaskQuestion(q)).length };
    });
    flushTime();
    setSubmitFailed(false);
    const r = onSubmitExam({ answers, flagged: Array.from(flagged), timeSpentSec: timed ? Math.min(totalSec, totalSec - remaining) : elapsed, correctCount: correct, total: allQuestions.length, bySection, timeMs: { ...timeRef.current }, integrity: staged ? { strict: true, ...integrity.current } : undefined });
    if (r && typeof (r as Promise<unknown>).then === 'function') {
      setSending(true);
      (r as Promise<unknown>)
        .catch(() => {
          submittingRef.current = false;
          setSubmitted(false);
          setSubmitFailed(true);
        })
        .finally(() => setSending(false));
    }
  }, [answers, flagged, remaining, elapsed, timed, totalSec, allQuestions.length, sections, onSubmitExam, submitted, staged]);
  finalizeRef.current = finalize;

  // Đồng hồ đếm ngược + tự động nộp
  useEffect(() => {
    if (submitted || submittingRef.current) return;
    if (timed && remaining <= 0) {
      if (submitFailed) return; // chờ học viên bấm "Nộp lại"
      toast.warning('Hết giờ!', 'Hệ thống tự động nộp bài của bạn.');
      finalize();
      return;
    }
    // Đồng hồ máy chủ: luôn chạy (tính lại từ giờ thực mỗi giây — tab ngủ / máy chậm không làm lệch)
    if (synced) {
      const id = setInterval(() => setRemaining(totalSec - wallElapsed()), 1000);
      return () => clearInterval(id);
    }
    if (showIntro) return; // luyện tập: đang đọc hướng dẫn chặng → dừng đồng hồ
    const id = setInterval(() => (timed ? setRemaining((r) => r - 1) : setElapsed((e) => e + 1)), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, submitted, finalize, timed, showIntro, synced, submitFailed]);

  // Sang chặng mới (hết giờ hoặc bấm kết thúc) → đưa về câu đầu chặng; làm tiếp giữa chừng → đúng chặng theo đồng hồ
  const prevStage = useRef(stageIdx);
  useEffect(() => {
    if (!stage) return;
    if (stageIdx > prevStage.current) toast.info(`Đã khoá phần ${stages[prevStage.current].label}`, `Bắt đầu phần ${stage.label} — ${Math.round(stage.seconds / 60)} phút.`);
    prevStage.current = stageIdx;
    raiseLock(stage.startIndex, true);
    if (currentIndex < Math.max(stage.startIndex, lockRef.current) || currentIndex > stage.endIndex) setCurrentIndex(Math.min(stage.endIndex, Math.max(stage.startIndex, lockRef.current)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageIdx]);

  // Rời màn hình thi (đổi tab / thu nhỏ) và thoát toàn màn hình: đếm + nhắc khi quay lại
  useEffect(() => {
    if (!staged) return;
    const onVis = () => {
      if (submitted) return;
      if (document.visibilityState === 'hidden') integrity.current.tabSwitches += 1;
      else toast.warning(`Bạn vừa rời màn hình thi (lần ${integrity.current.tabSwitches})`, 'Phòng thi thật không cho phép — số lần rời màn hình được ghi vào kết quả.');
    };
    const onFs = () => {
      setFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement && !submitted) integrity.current.fullscreenExits += 1;
    };
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [staged, submitted]);

  useEffect(() => {
    onTick?.(timed ? totalSec - Math.max(0, remaining) : elapsed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, elapsed]);

  // Mốc nhịp: mỗi mốc cảnh báo 1 lần khi tới giờ mà chưa làm tới câu cuối của phần
  const usedSec = clock;
  const warned = useRef<Set<number>>(new Set());
  const furthest = useRef(serverClock?.progress.lockBefore ?? 0);
  furthest.current = Math.max(furthest.current, currentIndex);
  useEffect(() => {
    if (!pacing || submitted) return;
    pacing.forEach((m, i) => {
      if (warned.current.has(i) || usedSec < m.atSec || furthest.current > m.endIndex) return;
      warned.current.add(i);
      toast.warning('Đang chậm so với nhịp', `Đã ${formatClock(m.atSec)} mà chưa xong ${m.label}. Chọn đáp án hợp lý nhất, đánh dấu rồi sang phần tiếp theo.`);
    });
  }, [usedSec, pacing, submitted]);
  const pace = pacing?.find((m) => currentIndex <= m.endIndex);

  // Cảnh báo khi còn 5 phút
  useEffect(() => {
    if (stage) {
      if (stage.endSec - clock === 300)
        toast.warning(`Còn 5 phút phần ${stage.label}`, isLastStage ? 'Hết giờ hệ thống sẽ tự nộp bài.' : 'Hết giờ phần này sẽ tự chuyển phần và không quay lại được.');
    } else if (timed && remaining === 300) toast.warning('Còn 5 phút', 'Hãy kiểm tra lại các câu đã đánh dấu.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, timed]);

  // Giới hạn chuyển câu: trong chặng hiện tại; phần Nghe không lùi về nhóm câu trước nhóm xa nhất đã tới
  const groupStart = (i: number) => {
    const pid = allQuestions[i]?.passage?.id ?? allQuestions[i]?.passageId;
    if (!pid) return i;
    let j = i;
    while (j > 0 && (allQuestions[j - 1].passage?.id ?? allQuestions[j - 1].passageId) === pid) j--;
    return j;
  };
  const minIdx = !stage ? 0 : Math.max(lockBefore, stage.noBack ? Math.max(stage.startIndex, groupStart(Math.min(furthest.current, stage.endIndex))) : stage.startIndex);
  // Phần Nghe: đã sang nhóm câu mới → khoá nhóm trước ở máy chủ (tải lại trang không quay lại được)
  useEffect(() => {
    if (stage?.noBack) raiseLock(minIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minIdx]);
  const maxIdx = stage ? stage.endIndex : allQuestions.length - 1;
  const go = (i: number) => setCurrentIndex(Math.min(maxIdx, Math.max(minIdx, i)));

  // Phím tắt: ← → chuyển câu, A/B/C/D chọn đáp án, F đánh dấu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirmOpen || exitOpen || endStageOpen || showIntro) return;
      // đang gõ bài Viết / ô nhập, hoặc giữ phím bổ trợ → không bắt phím tắt (gõ "a" không được chọn đáp án A, "f" không đánh dấu)
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"]') || e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key.toUpperCase();
      if (e.key === 'ArrowRight') go(currentIndex + 1);
      if (e.key === 'ArrowLeft') go(currentIndex - 1);
      if (k === 'F') toggleFlag();
      if (['A', 'B', 'C', 'D'].includes(k) && current?.options.some((o) => o.key === k)) select(k);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, confirmOpen, exitOpen, endStageOpen, showIntro, allQuestions.length, minIdx, maxIdx, currentIndex]);

  const selectFor = (q: IQuestion, key: string) => {
    setAnswers((a) => ({ ...a, [q.id]: key }));
    onSaveAnswer?.(q.id, key, Math.round(msOn(q.id)));
  };
  const select = (key: string) => current && selectFor(current, key);
  /** Bài Viết / Nói: lưu nội dung (rỗng = chưa làm) */
  const writeFor = (q: IQuestion, value: string) => {
    setAnswers((a) => {
      const next = { ...a };
      if (value.trim()) next[q.id] = value;
      else delete next[q.id];
      return next;
    });
    onSaveAnswer?.(q.id, value, Math.round(msOn(q.id)));
  };

  /** Đánh dấu / bỏ đánh dấu một câu (mặc định câu đang xem) — nút trên từng câu, nút thanh dưới, phím F */
  // phím tắt F chạy trong listener đăng ký 1 lần theo câu → đọc cờ / đáp án mới nhất qua ref (tránh state cũ)
  const flaggedRef = useRef(flagged);
  flaggedRef.current = flagged;
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const toggleFlag = (q: IQuestion | undefined = current) => {
    if (!q) return;
    const on = !flaggedRef.current.has(q.id);
    setFlagged((prev) => {
      const next = new Set(prev);
      if (on) next.add(q.id);
      else next.delete(q.id);
      return next;
    });
    onToggleFlag?.(q.id, on, answersRef.current[q.id]);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      /* ignore */
    }
  };

  const answered = Object.keys(answers).length;
  const pct = Math.round((answered / allQuestions.length) * 100);
  const stageLeft = stage ? Math.max(0, stage.endSec - clock) : null;
  const danger = stageLeft !== null ? stageLeft < 300 : timed && remaining < 300;
  const isLastStage = !stage || stageIdx === stages.length - 1;
  const endStage = () => {
    if (!stage) return;
    setEndStageOpen(false);
    // thời gian còn lại của chặng bị bỏ (không cộng sang chặng sau) — máy chủ dời hạn nộp sớm lên tương ứng
    shiftRef.current += Math.max(0, stage.endSec - clock);
    setRemaining(totalSec - stage.endSec);
    raiseLock(stage.endIndex + 1, true);
  };
  const beginStage = async () => {
    setIntroAck(stageIdx);
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        setFullscreen(true);
      } catch {
        /* trình duyệt không cho → làm bình thường */
      }
    }
  };

  // Câu có đề kèm theo (ảnh/audio/đoạn văn) → chia đôi; các câu dùng chung đề hiện cùng nhau bên phải
  const passage = isTaskQuestion(current) ? null : (current?.passage ?? null);
  const group = useMemo(() => (passage?.id ? allQuestions.filter((q) => q.passage?.id === passage.id || q.passageId === passage.id) : current ? [current] : []), [passage, allQuestions, current]);

  // Chuyển câu trong nhóm → cuộn tới câu đó ở cột phải
  useEffect(() => {
    if (current && group.length > 1) document.getElementById(`exam-q-${current.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [current, group.length]);

  // Audio phát ẩn như đề thi thật: vào câu có audio → tự phát 1 lần (không hiện thanh phát, không tua/nghe lại);
  // phát xong chờ thời gian trả lời rồi tự sang nhóm câu nghe tiếp theo.
  const [audio, setAudio] = useState<{ state: 'idle' | 'playing' | 'blocked' | 'waiting' | 'done'; left?: number }>({ state: 'idle' });
  const markPlayed = (id: string) => {
    if (playedRef.current.has(id)) return;
    playedRef.current.add(id);
    report(false);
  };
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const startAudio = useRef<() => void>(() => undefined);
  const groupRef = useRef(group);
  groupRef.current = group;
  const passageId = passage?.id;
  useEffect(() => {
    const p = passage;
    if (submitted || showIntro || !p?.id || (!p.audioUrl && !p.speakText)) {
      setAudio({ state: 'idle' });
      return;
    }
    if (playedRef.current.has(p.id)) {
      setAudio({ state: 'done' });
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    // Chỉ tính "đã phát" khi audio thực sự chạy (tránh StrictMode mount 2 lần đánh dấu nhầm)
    let startedAt = 0;
    const markStart = () => (startedAt = Date.now());
    const onEnd = () => {
      if (!alive) return;
      markPlayed(p.id!);
      // Thời gian trả lời sau khi nghe: 5 giây/câu lẻ, 8 giây/câu với nhóm câu (giống đề TOEIC)
      const g = groupRef.current;
      let left = g.length > 1 ? 8 * g.length : 5;
      const lastIdx = allQuestions.indexOf(g[g.length - 1]);
      const next = allQuestions[lastIdx + 1];
      if (!next?.passage?.audioUrl && !next?.passage?.speakText) return setAudio({ state: 'done' });
      setAudio({ state: 'waiting', left });
      timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          setCurrentIndex(lastIdx + 1);
        } else setAudio({ state: 'waiting', left });
      }, 1000);
    };
    const play = () => {
      setAudio({ state: 'playing' });
      if (p.audioUrl) {
        const a = new Audio(p.audioUrl);
        audioEl.current = a;
        a.onended = onEnd;
        a.onplaying = markStart;
        a.play().catch(() => {
          // Trình duyệt chặn tự phát (vd. tải lại trang) → cần một lần bấm để bắt đầu
          if (alive) setAudio({ state: 'blocked' });
        });
      } else if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(p.speakText!);
        u.lang = 'en-US';
        u.onend = onEnd;
        u.onstart = markStart;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    };
    startAudio.current = play;
    play();
    return () => {
      alive = false;
      if (startedAt && Date.now() - startedAt > 500) markPlayed(p.id!);
      if (timer) clearInterval(timer);
      audioEl.current?.pause();
      audioEl.current = null;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passageId, submitted, showIntro]);

  const palette = (
    <div className="space-y-4">
      {sections.map((s) => {
        const startIdx = allQuestions.findIndex((q) => q.id === s.questions[0]?.id);
        const sectionLocked = !!stage && (startIdx > maxIdx || startIdx + s.questions.length - 1 < minIdx);
        return (
          <div key={s.id} className={cn(sectionLocked && 'opacity-50')}>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                {sectionLocked && <Lock className="h-3 w-3" aria-label="Đã khoá" />}
                {s.name}
              </span>
              <span className="text-[10px] text-slate-400">{s.questions.filter((q) => answers[q.id]).length}/{s.questions.length}</span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {s.questions.map((q, i) => {
                const idx = startIdx + i;
                const isA = !!answers[q.id];
                const isF = flagged.has(q.id);
                const isC = idx === currentIndex;
                const locked = idx < minIdx || idx > maxIdx;
                return (
                  <button
                    key={q.id}
                    disabled={locked}
                    title={locked ? (idx > maxIdx ? 'Chưa tới phần này' : 'Đã khoá — không quay lại được') : undefined}
                    onClick={() => {
                      go(idx);
                      setPaletteOpen(false);
                    }}
                    className={cn(
                      'h-9 rounded-lg border text-xs font-bold flex items-center justify-center transition-all duration-200 relative disabled:cursor-not-allowed',
                      isA ? 'bg-indigo-600 text-white border-slate-900 animate-pop' : 'bg-white text-slate-600 border-slate-300 hover:border-slate-900',
                      isF && 'ring-2 ring-amber-400 ring-offset-1',
                      isC && 'scale-110 shadow-md z-10'
                    )}
                  >
                    {idx + 1}
                    {isF && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white" />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-indigo-600" /> Đã làm
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded ring-2 ring-amber-400" /> Đánh dấu
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-slate-300 bg-white" /> Chưa làm
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      {/* Top bar */}
      <header className="bg-cream/90 backdrop-blur-xl border-b-2 border-slate-900 sticky top-0 z-40">
        <div className="max-w-[1800px] mx-auto px-3 sm:px-4 md:px-6 2xl:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Điện thoại: ẩn logo để đồng hồ + Nộp bài không bị chèn */}
          <div className="hidden sm:flex items-center gap-3 min-w-0">
            <Logo size="sm" to="#" />
            <div className="hidden md:block min-w-0">
              <h1 className="font-bold text-slate-900 text-sm truncate">{test.title}</h1>
              <p className="text-[11px] text-slate-500">
                {test.examType} · {allQuestions.length} câu · {timed ? `${test.durationMinutes} phút` : 'không giới hạn thời gian'}
              </p>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:flex-none sm:gap-2 md:gap-3">
            {audio.state === 'blocked' ? (
              <button type="button" onClick={() => startAudio.current()} className="inline-flex shrink-0 h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 text-xs font-semibold text-slate-700 hover:border-slate-400">
                <Play className="h-4 w-4" /> <span className="max-sm:hidden">Bấm để bắt đầu nghe</span>
              </button>
            ) : audio.state === 'playing' || audio.state === 'waiting' ? (
              <span className="inline-flex shrink-0 h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 text-xs font-medium tabular-nums text-slate-600" role="status">
                <Volume2 className={cn('h-4 w-4', audio.state === 'playing' && 'text-emerald-600')} />
                <span className="max-sm:hidden">{audio.state === 'playing' ? 'Đang phát audio' : `Câu tiếp sau ${audio.left}s`}</span>
              </span>
            ) : null}
            <div className={cn('flex shrink-0 items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 md:px-4 h-10 rounded-xl font-mono font-black text-[15px] sm:text-base md:text-lg transition-colors', danger ? 'bg-rose-100 text-rose-700 border-2 border-rose-500 animate-pulse' : 'bg-slate-900 text-amber-300 border-2 border-slate-900')}>
              <Clock className="w-4 h-4" />
              {stage && <span className="font-sans text-[11px] font-bold max-sm:hidden">{stage.label}</span>}
              <span>{formatClock(stageLeft ?? (timed ? Math.max(0, remaining) : elapsed))}</span>
            </div>
            <button onClick={() => setPaletteOpen(true)} className="lg:hidden shrink-0 h-10 px-2.5 sm:px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold flex items-center gap-1.5">
              <Grid3X3 className="w-4 h-4" />
              {answered}/{allQuestions.length}
            </button>
            <button onClick={toggleFullscreen} className="hidden md:flex h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 items-center justify-center" title="Toàn màn hình">
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <Button size="sm" variant="gradient" leftIcon={<Send className="w-4 h-4" />} onClick={() => (isLastStage ? setConfirmOpen(true) : setEndStageOpen(true))} className="shrink-0" disabled={showIntro}>
              <span className="max-[380px]:hidden">{isLastStage ? 'Nộp bài' : `Kết thúc phần ${stage!.label}`}</span>
            </Button>
            {onExit && (
              <button onClick={() => setExitOpen(true)} className="shrink-0 h-10 w-9 sm:w-10 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center" title="Thoát">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
        <div className="h-1 bg-slate-100">
          <div className="h-full bg-violet-500 transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
      </header>

      {/* Body */}
      {/* rộng tới 1800px: màn 1920 không còn thừa 2 bên, đoạn văn + câu hỏi có đủ chỗ */}
      <div className="flex-1 max-w-[1800px] w-full mx-auto p-4 md:p-6 2xl:px-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 xl:gap-6">
        <div className="space-y-4 min-w-0">
          {currentSection && (
            <div className="flex items-center justify-between animate-fade-down">
              <Badge tone="violet" solid>
                {currentSection.name}
              </Badge>
              <span className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
                {paceSec && current ? <PaceChip sec={Math.floor(msOn(current.id) / 1000)} pace={paceSec} /> : null}
                {pace && (
                  <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 tabular-nums', usedSec > pace.atSec ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600')} title="Mốc nhịp của phần đang làm">
                    Xong {pace.label} trước {formatClock(pace.atSec)}
                  </span>
                )}
                Câu {currentIndex + 1} / {allQuestions.length}
              </span>
            </div>
          )}

          {showIntro && stage ? (
            <StageIntro
              stages={stages}
              index={stageIdx}
              // "tiếp tục" chỉ khi đã làm phần này (có câu trả lời) hoặc đã vào quá 1 phút (tải lại trang) — đồng hồ máy chủ
              // chạy cả lúc đọc hướng dẫn nên clock > startSec ngay cả khi vừa mở phần lần đầu
              resumed={allQuestions.slice(stage.startIndex, stage.endIndex + 1).some((q) => answers[q.id]) || clock - stage.startSec > 60}
              left={stage.endSec - clock}
              running={synced}
              onStart={beginStage}
            />
          ) : current && isTaskQuestion(current) ? (
            <div key={current.id} className="animate-fade-in">
              {current.type === 'ESSAY' ? (
                <EssayTask q={current} index={currentIndex} value={answers[current.id] ?? ''} onChange={(v) => writeFor(current, v)} />
              ) : (
                <SpeakingTask q={current} index={currentIndex} value={answers[current.id]} onChange={(v) => writeFor(current, v)} />
              )}
            </div>
          ) : current && passage ? (
            // Bố cục chia đôi: trái = ảnh/audio/đoạn văn (cuộn riêng), phải = các câu hỏi dùng chung đề đó
            <div key={passage.id} className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-5 animate-fade-in">
              <div className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-13rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
                <PassageBlock passage={passage} examMode full hideAudio className="bg-white" />
              </div>
              <div className="min-w-0 space-y-3">
                {group.map((q) => {
                  const idx = allQuestions.indexOf(q);
                  return (
                    <div key={q.id} id={`exam-q-${q.id}`} className="scroll-mt-28" onClickCapture={() => idx !== currentIndex && go(idx)}>
                      <QuestionRenderer
                        question={q}
                        index={idx}
                        selectedAnswer={answers[q.id]}
                        onSelectAnswer={(k) => selectFor(q, k)}
                        examMode
                        hidePassage
                        hideMeta
                        variant="plain"
                        allowFlagReport={false}
                        flagged={flagged.has(q.id)}
                        onToggleFlag={() => toggleFlag(q)}
                        className={cn('transition-colors', group.length > 1 && q.id === current.id && 'border-slate-400 ring-1 ring-slate-300', flagged.has(q.id) && 'border-amber-300')}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            current && (
              <div key={current.id} className="animate-fade-in">
                <QuestionRenderer question={current} index={currentIndex} selectedAnswer={answers[current.id]} onSelectAnswer={select} examMode hideMeta variant="plain" allowFlagReport={false} flagged={flagged.has(current.id)} onToggleFlag={() => toggleFlag(current)} className={cn(flagged.has(current.id) && 'border-amber-300')} />
              </div>
            )
          )}

          {/* Như đề thi thật: chuyển câu bằng Bảng câu hỏi (bấm số câu), không có nút Câu trước / Câu tiếp */}
          <div hidden={showIntro} className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-[0_8px_24px_-12px_rgba(16,24,40,0.25)] sticky bottom-4 z-10">
            <button
              onClick={() => toggleFlag()}
              className={cn(
                'inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-bold border transition-all',
                current && flagged.has(current.id) ? 'bg-amber-100 text-amber-800 border-amber-300 animate-wiggle' : 'bg-white border-slate-200 text-slate-600 hover:border-amber-300 hover:text-amber-700'
              )}
            >
              <Flag className={cn('w-4 h-4', current && flagged.has(current.id) && 'fill-amber-500')} />
              <span className="hidden sm:inline">{current && flagged.has(current.id) ? 'Đã đánh dấu' : 'Đánh dấu xem lại'}</span>
            </button>
            {/* Điện thoại không có phím ← → → thêm nút chuyển câu (máy tính giữ như đề thật: dùng Bảng câu hỏi / phím tắt) */}
            <div className="flex items-center gap-2 sm:hidden">
              <button type="button" aria-label="Câu trước" disabled={currentIndex <= minIdx} onClick={() => go(currentIndex - 1)} className="inline-flex h-9 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Câu sau" disabled={currentIndex >= maxIdx} onClick={() => go(currentIndex + 1)} className="inline-flex h-9 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40">
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <Button size="sm" variant={currentIndex === maxIdx ? 'success' : 'outline'} onClick={() => (isLastStage ? setConfirmOpen(true) : setEndStageOpen(true))} rightIcon={<Send className="w-4 h-4" />}>
              {isLastStage ? 'Nộp bài' : `Kết thúc phần ${stage!.label}`}
            </Button>
          </div>
          <p className="text-center text-[11px] text-slate-400 sm:hidden">Bấm ← → hoặc chọn số câu ở <b>Bảng câu hỏi</b> để chuyển câu</p>
          <p className="hidden text-center text-[11px] text-slate-400 sm:block">
            Chọn số câu ở <b>Bảng câu hỏi</b> để chuyển câu · Phím tắt: <ArrowLeft className="inline h-3 w-3 align-[-1px]" aria-label="mũi tên trái" /> <ArrowRight className="inline h-3 w-3 align-[-1px]" aria-label="mũi tên phải" /> · <b>A B C D</b> chọn đáp án · <b>F</b> đánh dấu
          </p>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 text-sm">Bảng câu hỏi</span>
              <Badge tone="indigo">
                {answered}/{allQuestions.length}
              </Badge>
            </div>
            <div className="max-h-[calc(100vh-12rem)] overflow-y-auto pr-1">{palette}</div>
          </div>
        </aside>
      </div>

      <Modal
        open={submitFailed && !submitted}
        onClose={() => (timed && remaining <= 0 ? undefined : setSubmitFailed(false))}
        title="Nộp bài chưa thành công"
        icon={<AlertTriangle className="text-rose-600" />}
        size="sm"
        footer={
          <>
            {!(timed && remaining <= 0) && (
              <Button variant="ghost" onClick={() => setSubmitFailed(false)}>
                Làm tiếp
              </Button>
            )}
            <Button variant="success" onClick={finalize} loading={sending}>
              Nộp lại
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">Kết nối tới máy chủ bị gián đoạn. Các câu bạn đã chọn vẫn còn trên màn hình — kiểm tra mạng rồi bấm Nộp lại.</p>
        {timed && remaining <= 0 && <p className="mt-2 text-xs text-slate-500">Đã hết giờ: máy chủ chấm theo các câu đã lưu trong giờ làm bài.</p>}
      </Modal>

      <Modal open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Bảng câu hỏi" size="md">
        {palette}
      </Modal>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Xác nhận nộp bài?"
        icon={<AlertTriangle className="text-amber-600" />}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Tiếp tục làm bài
            </Button>
            <Button variant="success" onClick={finalize}>
              Nộp bài ngay
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          <p>
            Bạn đã trả lời <b className="text-slate-900">{answered}</b> / {allQuestions.length} câu.
          </p>
          {allQuestions.length - answered > 0 && (
            <p className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold text-xs">Còn {allQuestions.length - answered} câu chưa trả lời. Câu bỏ trống sẽ tính là sai.</p>
          )}
          {flagged.size > 0 && <p className="text-xs text-amber-700">Bạn còn {flagged.size} câu đang đánh dấu xem lại.</p>}
          <p className="text-xs">{timed ? `Thời gian còn lại: ${formatClock(Math.max(0, remaining))}` : `Đã làm: ${formatClock(elapsed)}`}</p>
        </div>
      </Modal>

      {stage && !isLastStage && (
        <Modal
          open={endStageOpen}
          onClose={() => setEndStageOpen(false)}
          title={`Kết thúc phần ${stage.label}?`}
          icon={<Lock className="text-amber-600" />}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setEndStageOpen(false)}>
                Làm tiếp
              </Button>
              <Button onClick={endStage}>Sang phần {stages[stageIdx + 1].label}</Button>
            </>
          }
        >
          <div className="space-y-2 text-sm text-slate-600">
            <p>
              Phần {stage.label}: đã trả lời <b className="text-slate-900">{allQuestions.slice(stage.startIndex, stage.endIndex + 1).filter((q) => answers[q.id]).length}</b> / {stage.questions} câu · còn {formatClock(stageLeft ?? 0)}.
            </p>
            <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">Sang phần sau thì không quay lại phần {stage.label} được nữa. Thời gian còn lại của phần này không cộng sang phần sau.</p>
          </div>
        </Modal>
      )}

      <Modal
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        title="Thoát bài thi?"
        size="sm"
        icon={<AlertTriangle className="text-rose-600" />}
        footer={
          <>
            <Button variant="ghost" onClick={() => setExitOpen(false)}>
              Ở lại
            </Button>
            <Button variant="danger" onClick={onExit}>
              Thoát
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {synced
            ? 'Các câu đã làm được lưu lại, nhưng đồng hồ vẫn chạy khi bạn ra ngoài (như phòng thi thật). Hết giờ, bài được chấm theo các câu đã lưu.'
            : 'Các câu đã làm và thời gian được lưu lại. Lần sau mở đề này, bạn chọn làm tiếp hoặc làm lại từ đầu.'}
        </p>
      </Modal>
    </div>
  );
};

/** Màn hình hướng dẫn trước mỗi chặng (chế độ thi thật). running = đồng hồ máy chủ vẫn chạy khi đọc hướng dẫn (như phòng thi thật) */
const StageIntro: React.FC<{ stages: ReturnType<typeof buildStages>; index: number; resumed: boolean; left: number; running?: boolean; onStart: () => void }> = ({ stages, index, resumed, left, running, onStart }) => {
  const st = stages[index];
  const Icon = STAGE_ICON[st.key];
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 md:p-8 animate-fade-in" aria-labelledby="stage-title">
      <ol className="flex flex-wrap gap-2" aria-label="Các phần thi">
        {stages.map((s, i) => (
          <li key={s.key} className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold', i < index ? 'bg-slate-100 text-slate-400 line-through' : i === index ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600')}>
            {i < index && <Lock className="h-3 w-3" />}
            {i + 1}. {s.label} · {Math.round(s.seconds / 60)} phút
          </li>
        ))}
      </ol>
      <div className="mt-6 flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
          <Icon className="h-6 w-6" />
        </span>
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
            Phần {index + 1}/{stages.length}
          </p>
          <h2 id="stage-title" className="font-display text-2xl font-extrabold text-slate-900">
            {resumed ? `Tiếp tục phần ${st.label}` : `Phần ${st.label}`}
          </h2>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 text-center">
        <div className="bg-white px-3 py-3">
          <dt className="text-[11px] text-slate-500">Số câu</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">
            Câu {st.startIndex + 1}–{st.endIndex + 1} ({st.questions})
          </dd>
        </div>
        <div className="bg-white px-3 py-3">
          <dt className="text-[11px] text-slate-500">{resumed ? 'Thời gian còn lại' : 'Thời gian'}</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">{formatClock(left)}</dd>
        </div>
      </dl>
      <ul className="mt-5 space-y-2 text-sm text-slate-600">
        {st.directions.map((d) => (
          <li key={d} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
            {d}
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-500/5 px-3 py-2 text-[12px] text-slate-500">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Bài thi mở toàn màn hình. Rời màn hình thi (đổi tab, thoát toàn màn hình) được ghi lại trong kết quả.
        {running && ' Đồng hồ đang chạy cả khi bạn đọc hướng dẫn hay thoát ra ngoài.'}
      </p>
      <div className="mt-6 flex justify-end">
        <Button size="lg" onClick={onStart} leftIcon={<Play className="h-4 w-4" />}>
          {resumed ? 'Làm tiếp' : `Bắt đầu phần ${st.label}`}
        </Button>
      </div>
    </section>
  );
};
