import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ExamRunner } from '@/engines';
import type { ExamProgress } from '@/engines/exam/ExamRunner';
import { useDocumentTitle } from '@/shared/hooks';
import { EmptyState, Button } from '@/shared/components/ui';
import { History, RotateCcw, Play } from 'lucide-react';
import { formatClock, parseExamSetup } from '@/shared/utils';
import { toast } from '@/shared/stores/uiStore';
import { ApiError, apiUrl, errorMessage, tokenStore } from '@/shared/api/client';
import { useSiteConfig } from '@/shared/api/cms';
import { saveAnswers, startAttempt, useSubmitAttempt, useTest, type AttemptPayload, type SaveAnswerItem } from '@/shared/api/learner';

/** Chu kỳ tự lưu đáp án: Cấu hình hệ thống "Chu kỳ tự lưu bài thi" (mặc định 15 giây) */
/** Lưu sớm sau lần trả lời cuối (tải lại / đóng tab ngay sau khi làm câu không mất đáp án) */
const SOON_MS = 1_500;

export const StudentExamPage: React.FC = () => {
  const autosaveMs = useSiteConfig().autosaveSeconds * 1000;
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { data: summary, error: testError } = useTest(id);
  // ?parts=…&time=… → luyện tập theo Part; không có query → full test
  const setup = useMemo(() => (summary ? parseExamSetup(search, summary.partIds ?? [], summary.durationMinutes ?? 120) : null), [search, summary]);
  const assignmentId = new URLSearchParams(search).get('assignment') ?? undefined;
  // ?real=1: chế độ thi thật (chỉ đề full có giờ) — chặng theo kỹ năng, khoá phần đã qua, ghi số lần rời màn hình
  const real = new URLSearchParams(search).get('real') === '1';

  // receivedAt: giờ máy lúc nhận — cùng serverNow suy ra độ lệch đồng hồ máy học viên so với máy chủ
  const [payload, setPayload] = useState<(AttemptPayload & { receivedAt: number }) | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  // Có lượt đang làm dở cùng đề → hỏi "Tiếp tục" hay "Làm lại từ đầu" trước khi vào phòng thi
  const [askResume, setAskResume] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const started = useRef(false);
  const elapsedRef = useRef(0);
  // Đã bấm nộp → không tự lưu nữa (lượt đã đóng; lần vào sau mở lượt mới, không hỏi làm tiếp)
  const submittedRef = useRef(false);
  const pending = useRef(new Map<string, SaveAnswerItem>());
  // Tiến trình phòng thi (khoá chặng, audio đã phát) — gửi kèm mỗi lần lưu; dirty = có thay đổi chưa gửi
  const progress = useRef<{ value: ExamProgress | null; dirty: boolean }>({ value: null, dirty: false });
  const flushRef = useRef<() => void>(() => undefined);
  const soonRef = useRef<ReturnType<typeof setTimeout>>();
  const soonFlush = useRef<(now?: boolean) => void>(() => undefined);
  const submit = useSubmitAttempt();
  const [selfStudyOk, setSelfStudyOk] = useState(false);

  const start = (restart?: boolean) =>
    startAttempt({
      testId: id,
      mode: setup!.mode,
      parts: setup!.mode === 'PRACTICE' ? setup!.parts : undefined,
      minutes: setup!.mode === 'PRACTICE' ? setup!.minutes : undefined,
      assignmentId,
      restart,
      strict: real && setup!.mode === 'FULL',
    }).then((p) => ({ ...p, receivedAt: Date.now() }));

  // Bắt đầu lượt làm bài — chỉ một lần; máy chủ trả resumed khi còn lượt chưa nộp
  useEffect(() => {
    if (!setup || started.current) return;
    started.current = true;
    start()
      .then((p) => {
        setPayload(p);
        setAskResume(!!p.resumed);
      })
      .catch((e) => {
        setStartError(errorMessage(e));
        // lỗi riêng của bài giao → cho làm đề ở chế độ tự luyện (không tính vào bài giao)
        if (assignmentId && e instanceof ApiError && ['ALREADY_SUBMITTED', 'CLOSED', 'OVERDUE', 'NOT_OPEN', 'ASSIGNMENT_MISMATCH', 'FORBIDDEN'].includes(e.code)) setSelfStudyOk(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup, id, assignmentId]);

  const restart = () => {
    setRestarting(true);
    start(true)
      .then((p) => {
        setPayload(p);
        setAskResume(false);
      })
      .catch((e) => toast.error('Chưa làm lại được', errorMessage(e)))
      .finally(() => setRestarting(false));
  };

  // Tự lưu định kỳ các đáp án mới chọn
  useEffect(() => {
    const attemptId = payload?.attempt.id;
    if (!attemptId) return;
    // Lưu cả thời gian đã làm để lần sau vào lại làm tiếp đúng thời gian còn lại
    const flush = (beacon = false) => {
      if (soonRef.current) clearTimeout(soonRef.current);
      soonRef.current = undefined;
      if (askResume || submittedRef.current || !elapsedRef.current) return;
      const batch = [...pending.current.values()];
      const prog = progress.current.dirty ? progress.current.value : null;
      if (beacon && !batch.length && !prog) return;
      pending.current.clear();
      progress.current.dirty = false;
      if (beacon) {
        // trang đang đóng / tải lại: request thường bị trình duyệt huỷ → keepalive
        const token = tokenStore.get()?.accessToken;
        void fetch(apiUrl(`/api/v1/learner/attempts/${attemptId}/answers`), {
          method: 'PUT',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ answers: batch, timeSpentSec: elapsedRef.current, examState: prog ?? undefined }),
        }).catch(() => undefined);
        return;
      }
      saveAnswers(attemptId, batch, elapsedRef.current, prog ?? undefined).catch((e) => {
        // Đã nộp ở tab khác / hết giờ theo máy chủ → không gửi lại mãi (bài được chấm theo các câu đã lưu)
        if (e instanceof ApiError && e.status === 409) {
          // tab / máy khác đã nộp bài này → báo rõ và chuyển sang kết quả (không để học viên làm tiếp mà không được lưu)
          if (e.code === 'ALREADY_SUBMITTED' && !submittedRef.current) {
            submittedRef.current = true;
            toast.warning('Bài này đã được nộp', 'Bạn đã nộp bài ở một tab hoặc thiết bị khác — các câu làm thêm ở đây không được tính.');
            navigate(`/app/mock-tests/${id}/result?attempt=${attemptId}`, { replace: true });
          }
          return;
        }
        batch.forEach((b) => pending.current.set(b.questionId, { ...b, ...pending.current.get(b.questionId) }));
        if (prog) progress.current.dirty = true;
      });
    };
    flushRef.current = flush;
    soonFlush.current = (now) => {
      if (soonRef.current) clearTimeout(soonRef.current);
      if (now) return flush();
      soonRef.current = setTimeout(() => flush(), SOON_MS);
    };
    const t = setInterval(() => flush(), autosaveMs);
    // Đóng tab / chuyển ứng dụng / tải lại → lưu ngay (keepalive)
    const onHide = () => document.visibilityState === 'hidden' && flush(true);
    const onPageHide = () => flush(true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      flush();
    };
  }, [payload?.attempt.id, askResume, autosaveMs]);

  const test = payload?.test;
  // Loại câu → trường lưu đáp án: trắc nghiệm = selectedKey, Viết = textAnswer, Nói = audioUrl
  const kindOf = useMemo(() => {
    const m = new Map<string, 'key' | 'text' | 'audio'>();
    test?.sections.forEach((s) => s.questions.forEach((q) => m.set(q.id, q.type === 'ESSAY' ? 'text' : q.type === 'SPEAKING_RESPONSE' || q.type === 'SPEAKING_AUDIO' ? 'audio' : 'key')));
    return m;
  }, [test]);
  const itemOf = (questionId: string, value: string | null | undefined): SaveAnswerItem => {
    const k = kindOf.get(questionId) ?? 'key';
    const v = value || null;
    return k === 'text' ? { questionId, textAnswer: v } : k === 'audio' ? { questionId, audioUrl: v } : { questionId, selectedKey: v };
  };
  useDocumentTitle(`Phòng thi · ${test?.title ?? summary?.title ?? ''}`);

  if (testError || startError)
    return (
      <div className="fixed inset-0 z-50 bg-paper overflow-y-auto flex items-center justify-center p-6">
        <EmptyState
          title="Không mở được phòng thi"
          description={startError ?? errorMessage(testError)}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant={selfStudyOk ? 'outline' : undefined} onClick={() => navigate(`/app/mock-tests/${id}`)}>
                Quay lại đề thi
              </Button>
              {selfStudyOk && (
                <Button
                  onClick={() => {
                    const q = new URLSearchParams(search);
                    q.delete('assignment');
                    window.location.assign(`${window.location.pathname}${q.toString() ? `?${q}` : ''}`);
                  }}
                >
                  Làm ở chế độ tự luyện
                </Button>
              )}
            </div>
          }
        />
      </div>
    );

  if (!test || !payload) return <div className="fixed inset-0 z-50 bg-paper flex items-center justify-center text-sm text-slate-500">Đang chuẩn bị đề thi…</div>;

  if (askResume) {
    const total = test.sections.reduce((a, s) => a + s.questions.length, 0);
    const answered = payload.attempt.answers.filter((a) => a.selectedKey || a.textAnswer || a.audioUrl).length;
    const limit = payload.attempt.timeLimitSec;
    // Đề full có giờ: theo đồng hồ máy chủ (thời gian ra ngoài vẫn tính)
    const deadline = payload.attempt.deadlineAt && payload.attempt.serverNow ? Date.parse(payload.attempt.deadlineAt) - Date.parse(payload.attempt.serverNow) : null;
    const left = deadline !== null ? Math.max(0, Math.floor(deadline / 1000)) : limit ? Math.max(0, limit - (payload.attempt.timeSpentSec ?? 0)) : null;
    const spent = deadline !== null && limit ? Math.max(0, limit - (left ?? 0)) : (payload.attempt.timeSpentSec ?? 0);
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-paper p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-[0_24px_60px_-24px_rgba(16,24,40,0.35)]" role="dialog" aria-labelledby="resume-title">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <History className="h-5 w-5" />
          </span>
          <h1 id="resume-title" className="mt-4 text-lg font-semibold text-slate-900">
            Bạn đang làm dở bài này
          </h1>
          <p className="mt-1 text-sm text-slate-500">{test.title}</p>
          <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 text-center">
            {[
              ['Đã làm', `${answered}/${total} câu`],
              ['Thời gian đã làm', formatClock(spent)],
              ['Còn lại', left === null ? 'Không giới hạn' : formatClock(left)],
            ].map(([k, v]) => (
              <div key={k} className="bg-white px-2 py-2.5">
                <dt className="text-[11px] text-slate-500">{k}</dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
          {left === 0 && <p className="mt-3 text-[13px] text-amber-700">Bài đã hết giờ — tiếp tục sẽ nộp các câu đã lưu.</p>}
          {deadline !== null && left !== 0 && <p className="mt-3 text-[13px] text-slate-500">Đồng hồ vẫn chạy trong lúc bạn ra ngoài, như phòng thi thật.</p>}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={restart} loading={restarting} leftIcon={<RotateCcw className="h-4 w-4" />}>
              Làm lại từ đầu
            </Button>
            <Button onClick={() => setAskResume(false)} disabled={restarting} leftIcon={<Play className="h-4 w-4" />}>
              Tiếp tục làm bài
            </Button>
          </div>
          <p className="mt-3 text-[12px] text-slate-400">Làm lại từ đầu sẽ bỏ các câu đã làm của lượt này.</p>
          <button type="button" onClick={() => navigate(`/app/mock-tests/${id}`)} className="mt-1 text-[12px] font-medium text-slate-500 hover:text-slate-800">
            Quay lại trang đề
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-paper overflow-y-auto">
      <ExamRunner
        key={payload.attempt.id}
        test={test}
        initialAnswers={Object.fromEntries(payload.attempt.answers.filter((a) => a.selectedKey || a.textAnswer || a.audioUrl).map((a) => [a.questionId, (a.selectedKey || a.textAnswer || a.audioUrl) as string]))}
        initialFlagged={payload.attempt.answers.filter((a) => a.isFlagged).map((a) => a.questionId)}
        // Làm tiếp: thời gian đã làm lưu lần cuối (thời gian thoát ra ngoài không bị tính)
        initialElapsedSec={payload.attempt.timeSpentSec ?? 0}
        // chế độ thi thật theo máy chủ (bật lúc bắt đầu lượt) — đổi ?real trên URL không tắt được
        strict={payload.attempt.examState ? payload.attempt.examState.strict : real && payload.attempt.mode === 'FULL'}
        serverClock={
          payload.attempt.deadlineAt && payload.attempt.serverNow && payload.attempt.examState
            ? {
                startedAtMs: Date.parse(payload.attempt.startedAt) - (Date.parse(payload.attempt.serverNow) - payload.receivedAt),
                progress: { shiftSec: payload.attempt.examState.shiftSec, lockBefore: payload.attempt.examState.lockBefore, played: payload.attempt.examState.played },
              }
            : undefined
        }
        onProgress={(p, urgent) => {
          progress.current = { value: p, dirty: true };
          // khoá nhóm câu Nghe / câu đã phát audio: lưu sớm để tải lại trang không mở lại được
          soonFlush.current(urgent);
        }}
        onTick={(sec) => (elapsedRef.current = sec)}
        onSaveAnswer={(questionId, key, timeMs) => {
          pending.current.set(questionId, { ...pending.current.get(questionId), ...itemOf(questionId, key), timeSpentMs: timeMs });
          // bài nói (file đã tải lên) lưu ngay; câu khác lưu sau 1,5 giây kể từ lần trả lời cuối
          soonFlush.current(kindOf.get(questionId) === 'audio');
        }}
        onToggleFlag={(questionId, isFlagged, key) => pending.current.set(questionId, { ...pending.current.get(questionId), ...(key !== undefined ? itemOf(questionId, key) : { questionId }), isFlagged })}
        onSubmitExam={(r) => {
          pending.current.clear();
          submittedRef.current = true;
          // kèm thời gian đã ở trên từng câu (thống kê nhịp giây / câu theo Part)
          const answers: SaveAnswerItem[] = Object.entries(r.answers).map(([questionId, value]) => ({ ...itemOf(questionId, value), isFlagged: r.flagged.includes(questionId) || undefined, timeSpentMs: r.timeMs[questionId] ? Math.round(r.timeMs[questionId]) : undefined }));
          // Trả Promise cho ExamRunner: lỗi mạng → phòng thi mở lại với nút "Nộp lại" (không mất đáp án đang có trên màn hình)
          return submit
            .mutateAsync({ id: payload.attempt.id, answers, timeSpentSec: r.timeSpentSec, clientInfo: r.integrity ? { integrity: r.integrity } : undefined, examState: progress.current.value ?? undefined })
            .then((res) => {
              if (res.xpGained) toast.success('Đã nộp bài', `+${res.xpGained} điểm nỗ lực.`);
              if (assignmentId && res.assignmentAccepted === false) toast.warning('Lượt này không tính vào bài giao', 'Bài tập đã đóng / quá hạn hoặc bạn đã nộp trước đó — kết quả được lưu như bài tự luyện.');
              navigate(`/app/mock-tests/${id}/result?attempt=${payload.attempt.id}`, { replace: true });
            })
            .catch((e) => {
              // tab khác đã nộp → xem kết quả luôn
              if (e instanceof ApiError && e.code === 'ALREADY_SUBMITTED') return navigate(`/app/mock-tests/${id}/result?attempt=${payload.attempt.id}`, { replace: true });
              submittedRef.current = false;
              toast.error('Nộp bài chưa thành công', errorMessage(e));
              throw e;
            });
        }}
        onExit={() => navigate(`/app/mock-tests/${id}`)}
      />
    </div>
  );
};
