import React, { useMemo } from 'react';
import { fireConfetti } from '@/shared/components/motion/confetti';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Clock, RotateCcw, Share2, Flag, CheckCircle2, XCircle, PenLine, Mic, Hourglass } from 'lucide-react';
import { countWords, isTaskQuestion } from '@/engines/exam/ExamTaskInput';
import type { AttemptResult } from '@/shared/api/learner';
import type { IQuestion } from '@toeic-vstep/shared';
import { VocabCapture } from '@/shared/components/vocab/VocabCapture';
import { ExamReview } from '@/roles/student/components/ExamReview';
import { CompareAttempt, TypeBreakdown, VstepBandLadder, StageTimeUsage } from '@/roles/student/components/ExamInsights';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, PageHeader, RingProgress, EmptyState } from '@/shared/components/ui';
import { useAttempt, useAttempts } from '@/shared/api/learner';
import { api, errorMessage } from '@/shared/api/client';
import { useAiStatus } from '@/shared/api/aiGrading';
import { toast } from '@/shared/stores/uiStore';
import { ExplanationText } from '@/engines/exam/ExplanationText';
import { cn, examSetupQuery, formatDuration, getCorrectKey } from '@/shared/utils';

/** Bài Viết / Nói trong đề: bài đã nộp, điểm + nhận xét của giáo viên (khi đã chấm), gợi ý làm bài */
const TaskResults: React.FC<{ tasks: IQuestion[]; answers: AttemptResult['answers'] }> = ({ tasks, answers }) => (
  <section className="mb-6 rounded-xl border border-slate-200 bg-white">
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-3">
      <h2 className="font-semibold text-slate-900">Bài Viết & Nói</h2>
      <span className="text-[12px] text-slate-500">Giáo viên chấm theo tiêu chí VSTEP, thang 10</span>
    </div>
    <ul className="divide-y divide-slate-200">
      {tasks.map((q) => {
        const a = answers.find((x) => x.questionId === q.id);
        const essay = q.type === 'ESSAY';
        const done = essay ? !!a?.textAnswer?.trim() : !!a?.audioUrl;
        const min = q.taskConfig?.minWords;
        return (
          <li key={q.id} className="space-y-3 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-semibold text-slate-900">
                {essay ? <PenLine className="h-4 w-4 text-slate-500" /> : <Mic className="h-4 w-4 text-slate-500" />}
                {q.taskConfig?.title ?? (essay ? 'Bài viết' : 'Bài nói')}
              </p>
              {!done ? (
                <span className="rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[12px] font-semibold text-rose-600">Bỏ trống · 0 điểm</span>
              ) : a?.grading ? (
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[12px] font-semibold text-emerald-700">{a.grading.totalScore}/10 điểm</span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[12px] font-semibold text-slate-600">
                  <Hourglass className="h-3 w-3" /> Chờ giáo viên chấm
                </span>
              )}
            </div>
            {done && essay && (
              <div className="rounded-lg border border-slate-200 bg-slate-500/[0.04] p-3">
                <p className="mb-1 text-[12px] text-slate-500">
                  Bài làm · {countWords(a!.textAnswer!)} từ{min ? ` (tối thiểu ${min})` : ''}
                </p>
                <p className="line-clamp-6 whitespace-pre-line text-[14px] leading-relaxed text-slate-800">{a!.textAnswer}</p>
              </div>
            )}
            {done && !essay && <audio src={a!.audioUrl!} controls className="w-full max-w-md" />}
            {a?.grading?.feedback && (
              <p className="text-[14px] text-slate-700">
                <b className="text-slate-900">Nhận xét: </b>
                {a.grading.feedback}
              </p>
            )}
            {q.explanation && (
              <details className="group text-[13px] text-slate-600">
                <summary className="cursor-pointer font-semibold text-indigo-700">Xem gợi ý làm bài</summary>
                <ExplanationText text={q.explanation} className="mt-2" />
              </details>
            )}
          </li>
        );
      })}
    </ul>
  </section>
);

const barTone = (p: number) => (p >= 70 ? 'bg-emerald-500' : p >= 40 ? 'bg-amber-500' : 'bg-rose-500');

interface ViewResult {
  answers: Record<string, string>;
  /** câu chấm đúng theo máy chủ */
  correct: Set<string>;
  revised: Record<string, string>;
  flagged: string[];
  timeSpentSec: number;
  correctCount: number;
  total: number;
  bySection: { name: string; correct: number; total: number }[];
}

export const StudentExamResultPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const attemptParam = new URLSearchParams(search).get('attempt') ?? undefined;
  // Không có ?attempt → lấy lượt nộp gần nhất của đề này
  const latest = useAttempts({ testId: id, pageSize: 1 }, !attemptParam);
  const attemptId = attemptParam ?? latest.data?.items[0]?.id;
  const { data: payload, isLoading, error, refetch } = useAttempt(attemptId);
  const test = payload?.test;
  const setup = payload?.attempt.setup;
  const practice = setup?.mode === 'PRACTICE' || (!!payload && payload.attempt.mode !== 'FULL');
  // Câu trắc nghiệm (chấm tự động) và bài Viết / Nói (giáo viên chấm) tách riêng
  const all = useMemo(() => (test ? test.sections.flatMap((s) => s.questions) : []), [test]);
  const questions = useMemo(() => all.filter((q) => !isTaskQuestion(q)), [all]);
  const tasks = useMemo(() => all.filter((q) => isTaskQuestion(q)), [all]);
  const objectiveSections = useMemo(() => (test ? test.sections.map((s) => ({ ...s, questions: s.questions.filter((q) => !isTaskQuestion(q)) })).filter((s) => s.questions.length) : []), [test]);
  useDocumentTitle(`Kết quả · ${test?.title ?? ''}`);

  const result = useMemo<ViewResult | null>(() => {
    if (!payload?.result || !test) return null;
    const ans = payload.result.answers;
    const answers: Record<string, string> = {};
    ans.forEach((a) => a.selectedKey && (answers[a.questionId] = a.selectedKey));
    const correctSet = new Set(ans.filter((a) => a.isCorrect).map((a) => a.questionId));
    const revised: Record<string, string> = {};
    ans.forEach((a) => a.revisedKey && (revised[a.questionId] = a.revisedKey));
    return {
      answers,
      correct: correctSet,
      revised,
      flagged: ans.filter((a) => a.isFlagged).map((a) => a.questionId),
      timeSpentSec: payload.result.summary.durationSec,
      correctCount: payload.result.summary.correct,
      total: tasks.length ? questions.length : payload.result.summary.total,
      bySection: objectiveSections.map((s) => ({ name: s.name, total: s.questions.length, correct: s.questions.filter((q) => correctSet.has(q.id)).length })),
    };
  }, [payload, test, tasks.length, questions.length, objectiveSections]);

  const pct = result ? Math.round((result.correctCount / Math.max(1, result.total)) * 100) : 0;
  React.useEffect(() => { if (result && pct >= 60) fireConfetti(); }, [pct, result]);
  // VSTEP chờ chấm Viết/Nói: AI chấm tạm chạy nền sau khi nộp → hỏi lại vài lần tới khi có điểm tạm (tối đa ~2 phút)
  const { data: aiStatus } = useAiStatus();
  const waitingAi = !!aiStatus?.enabled && payload?.result?.summary.status === 'GRADING' && !payload.result.summary.provisional && payload.test.examType === 'VSTEP';
  React.useEffect(() => {
    if (!waitingAi) return;
    let n = 0;
    const t = window.setInterval(() => (++n > 24 ? window.clearInterval(t) : void refetch()), 5000);
    return () => window.clearInterval(t);
  }, [waitingAi, refetch]);

  if (!result || !test || !payload) {
    const loading = isLoading || latest.isLoading;
    return (
      <div>
        <PageHeader crumbs={[{ label: 'Đề thi thử', to: '/app/mock-tests' }, { label: 'Kết quả' }]} title={<>Kết quả <span className="mark">bài thi</span></>} />
        {loading ? (
          <p className="text-sm text-slate-500">Đang tải kết quả…</p>
        ) : (
          <EmptyState
            title={error ? 'Không tải được kết quả' : 'Chưa có kết quả'}
            description={error ? errorMessage(error) : 'Bạn chưa nộp bài nào cho đề này.'}
            action={<Button onClick={() => navigate(`/app/mock-tests/${id}`)}>Xem đề thi</Button>}
          />
        )}
      </div>
    );
  }

  const isVstep = test.examType === 'VSTEP';
  // Điểm do server quy đổi (TOEIC theo bảng quy đổi, VSTEP thang 10); luyện tập = số câu đúng
  const summary = payload.result!.summary;
  const pending = summary.status === 'GRADING';
  /** điểm tạm (AI) khi đang chờ giáo viên chấm Viết/Nói */
  const prov = pending ? summary.provisional : undefined;
  const score = prov ? prov.total : summary.score;
  // luyện có Viết / Nói: điểm = câu đúng + mỗi bài tự luận quy về 0–1 (server) → thang = tổng số câu kể cả bài tự luận
  const mixed = practice && tasks.length > 0;
  const maxScore = mixed ? all.length : practice ? result.total : payload.result!.summary.maxScore || (isVstep ? 10 : 990);
  const wrong = questions.filter((q) => !result.correct.has(q.id));
  const flaggedQ = questions.filter((q) => result.flagged.includes(q.id));
  // Điểm từng kỹ năng (đề full): TOEIC Nghe/Đọc thang 495; VSTEP 4 kỹ năng thang 10
  const skillScores: { label: string; value?: number; max: number; tentative?: boolean }[] = practice
    ? []
    : isVstep
      ? [
          { label: 'Nghe', value: summary.listening, max: 10 },
          { label: 'Đọc', value: summary.reading, max: 10 },
          { label: 'Viết', value: summary.writing ?? (prov?.writing ?? undefined), max: 10, tentative: summary.writing === undefined && prov?.writing != null },
          { label: 'Nói', value: summary.speaking ?? (prov?.speaking ?? undefined), max: 10, tentative: summary.speaking === undefined && prov?.speaking != null },
        ].filter((k) => k.value !== undefined || pending)
      : [
          { label: 'Nghe (Listening)', value: summary.listening, max: 495 },
          { label: 'Đọc (Reading)', value: summary.reading, max: 495 },
        ].filter((k) => k.value !== undefined);
  const wrongAnswered = wrong.filter((q) => result.answers[q.id]).length;
  const blank = wrong.length - wrongAnswered;
  const ringPct = practice && !mixed ? pct : Math.round((score / Math.max(1, maxScore)) * 100);
  // Đề full: xếp mức theo điểm quy đổi (thang 990 / 10); luyện tập: theo tỉ lệ câu đúng
  const lv = practice && !mixed ? pct : ringPct;
  const tone = lv >= 75 ? 'emerald' : lv >= 50 ? 'amber' : 'rose';
  const level = prov
    ? prov.by === 'SELF'
      ? { label: 'Điểm tạm (tự chấm)', badge: 'bg-violet-500/10 text-violet-700', dot: 'bg-violet-500', message: 'Viết / Nói theo điểm bạn tự chấm — chỉ để tham khảo, điểm chính thức có khi giáo viên chấm.' }
      : { label: 'Điểm tạm (AI chấm)', badge: 'bg-sky-500/10 text-sky-700', dot: 'bg-sky-500', message: 'Viết / Nói do AI chấm tạm theo tiêu chí VSTEP — điểm chính thức có khi giáo viên chấm xong.' }
    : pending
    ? { label: 'Đang chờ chấm', badge: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400', message: waitingAi ? 'AI đang chấm tạm bài Viết / Nói — điểm tạm sẽ hiện sau ít phút.' : 'Viết / Nói chờ giáo viên chấm (bài trong lớp). Trong lúc chờ, bạn có thể tự chấm theo tiêu chí ở bên dưới để xem điểm tổng tạm.' }
    : lv >= 75
      ? { label: 'Tốt', badge: 'bg-emerald-500/10 text-emerald-600', dot: 'bg-emerald-500', message: 'Bạn đã vượt mục tiêu chặng. Giữ nhịp luyện đề đều đặn.' }
      : lv >= 50
        ? { label: 'Khá', badge: 'bg-amber-500/15 text-amber-600', dot: 'bg-amber-500', message: 'Còn vài phần cần cải thiện — xem lại các câu sai bên dưới.' }
        : { label: 'Cần cải thiện', badge: 'bg-rose-500/10 text-rose-600', dot: 'bg-rose-500', message: 'Xem lại lỗi sai và luyện thêm các phần có tỉ lệ đúng thấp.' };

  return (
    <div>
      <PageHeader
        crumbs={[{ label: `Đề thi thử ${test.examType}`, to: `/app/mock-tests?exam=${test.examType}` }, { label: test.title, to: `/app/mock-tests/${id}` }, { label: 'Kết quả' }]}
        title={
          <>
            Kết quả <span className="mark">bài thi</span>
          </>
        }
        description={test.title}
        actions={
          <>
            <Button variant="outline" size="sm" leftIcon={<Share2 className="w-4 h-4" />} onClick={() => { navigator.clipboard?.writeText(window.location.href).then(() => toast.info('Đã sao chép liên kết kết quả'), () => toast.error('Chưa sao chép được', 'Hãy sao chép địa chỉ trên thanh trình duyệt.')) ?? toast.error('Chưa sao chép được', 'Hãy sao chép địa chỉ trên thanh trình duyệt.'); }}>
              Chia sẻ
            </Button>
            <Button size="sm" leftIcon={<RotateCcw className="w-4 h-4" />} onClick={() => navigate(`/app/exam/${id}${setup ? examSetupQuery(setup) : payload.attempt.integrity?.strict ? '?real=1' : ''}`)}>
              Làm lại
            </Button>
          </>
        }
      />

      {/* Tổng quan kết quả: điểm + chỉ số chính + kết quả theo phần */}
      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr]">
          <div className="flex flex-col items-center justify-center gap-3 border-b border-slate-200 px-6 py-7 text-center md:border-b-0 md:border-r">
            <RingProgress value={ringPct} size={152} stroke={10} tone={tone}>
              <div>
                {pending && !prov ? (
                  <p className="font-display text-xl font-bold text-slate-500">Chờ chấm</p>
                ) : (
                  <>
                    <p className="font-display text-[40px] font-bold leading-none tabular-nums text-slate-900">{score}</p>
                    <p className="mt-1 text-[12px] font-medium text-slate-500">
                      / {maxScore} {practice && !mixed ? 'câu đúng' : prov ? 'điểm (tạm)' : 'điểm'}
                    </p>
                  </>
                )}
              </div>
            </RingProgress>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold', level.badge)}>
              <span className={cn('h-1.5 w-1.5 rounded-full', level.dot)} />
              {level.label}
            </span>
            <p className="max-w-[220px] text-[13px] leading-snug text-slate-500">{level.message}</p>
            {skillScores.length > 0 && (
              <dl className="mt-1 w-full max-w-[220px] divide-y divide-slate-100 border-t border-slate-200 text-[13px]">
                {skillScores.map((k) => (
                  <div key={k.label} className="flex items-center justify-between py-1.5">
                    <dt className="text-slate-500">{k.label}</dt>
                    <dd className="tabular-nums text-slate-900">{k.value === undefined ? <span className="text-slate-400">Chờ chấm</span> : <><b className="font-semibold">{k.value}</b><span className="text-slate-400">/{k.max}{k.tentative ? ' (tạm)' : ''}</span></>}</dd>
                  </div>
                ))}
                {isVstep && summary.cefr && !pending && (
                  <div className="flex items-center justify-between py-1.5">
                    <dt className="text-slate-500">Bậc CEFR</dt>
                    <dd className="font-semibold text-slate-900">{summary.cefr}</dd>
                  </div>
                )}
                {isVstep && prov?.cefr && (
                  <div className="flex items-center justify-between py-1.5">
                    <dt className="text-slate-500">Bậc CEFR (tạm)</dt>
                    <dd className="font-semibold text-slate-900">{prov.cefr}</dd>
                  </div>
                )}
              </dl>
            )}
          </div>

          <div className="min-w-0 p-5 sm:p-6">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
              {[
                { icon: CheckCircle2, label: 'Câu đúng', value: `${result.correctCount}/${result.total}`, hint: `${pct}% chính xác` },
                { icon: XCircle, label: 'Câu sai', value: String(wrongAnswered), hint: `${blank} câu chưa trả lời` },
                { icon: Clock, label: 'Thời gian', value: formatDuration(result.timeSpentSec), hint: `${Math.round(result.timeSpentSec / Math.max(1, result.total))}s / câu` },
                { icon: Flag, label: 'Đánh dấu', value: String(flaggedQ.length), hint: 'câu cần xem lại' },
              ].map((s) => (
                <div key={s.label} className="bg-white px-4 py-3">
                  <dt className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
                    <s.icon className="h-3.5 w-3.5" /> {s.label}
                  </dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{s.value}</dd>
                  <dd className="text-[12px] text-slate-400">{s.hint}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5">
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Kết quả theo phần</h2>
                <span className="text-[12px] text-slate-400">Số câu đúng / tổng</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {result.bySection.map((s) => {
                  const p = Math.round((s.correct / Math.max(1, s.total)) * 100);
                  return (
                    <li key={s.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid-cols-[minmax(0,220px)_1fr_auto]">
                      <span className="truncate text-[13px] font-medium text-slate-700" title={s.name}>
                        {s.name}
                      </span>
                      <span className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-slate-100 sm:col-span-1 sm:row-start-auto">
                        <span className={cn('block h-full rounded-full transition-[width] duration-700', barTone(p))} style={{ width: `${Math.max(p, p > 0 ? 2 : 0)}%` }} />
                      </span>
                      <span className="col-start-2 row-start-1 text-right text-[13px] tabular-nums text-slate-500 sm:col-start-auto sm:row-start-auto">
                        <b className="font-semibold text-slate-900">{s.correct}</b>/{s.total}
                        <span className="ml-2 inline-block w-9 text-slate-400">{p}%</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {isVstep && !practice && pending && !waitingAi && (!prov || prov.by === 'SELF') && attemptId && (
        <SelfScore attemptId={attemptId} needWriting={summary.writing === undefined} needSpeaking={summary.speaking === undefined} initial={prov} onDone={() => void refetch()} />
      )}

      {/* Phân tích sâu: bậc VSTEP · so với lần trước · theo dạng câu */}
      {!practice && <StageTimeUsage test={test} answers={payload.result!.answers} integrity={payload.attempt.integrity} />}
      {isVstep && !practice && !pending && <VstepBandLadder score={score} skills={skillScores} />}
      {!practice && attemptId && <CompareAttempt current={summary} attemptId={attemptId} />}
      <TypeBreakdown questions={questions} answers={result.answers} examType={test.examType} correctIds={result.correct} />

      {tasks.length > 0 && <TaskResults tasks={tasks} answers={payload.result!.answers} />}

      <VocabCapture>

      <ExamReview sections={objectiveSections} answers={result.answers} flagged={result.flagged} correctIds={result.correct} revised={result.revised} onOpenMistakes={() => navigate('/app/mistakes')} />
      </VocabCapture>
    </div>
  );
};

const HALF_STEPS = Array.from({ length: 21 }, (_, i) => i / 2);
/** VSTEP chưa có điểm tạm AI (không bật AI / hết lượt): tự chấm Viết, Nói theo tiêu chí → điểm tổng + bậc TẠM */
function SelfScore({ attemptId, needWriting, needSpeaking, initial, onDone }: { attemptId: string; needWriting: boolean; needSpeaking: boolean; initial?: { writing: number | null; speaking: number | null }; onDone: () => void }) {
  const [w, setW] = React.useState<string>(initial?.writing != null ? String(initial.writing) : '');
  const [s, setS] = React.useState<string>(initial?.speaking != null ? String(initial.speaking) : '');
  const [busy, setBusy] = React.useState(false);
  const ready = (!needWriting || w !== '') && (!needSpeaking || s !== '');
  const save = async () => {
    setBusy(true);
    try {
      await api.post(`/learner/attempts/${attemptId}/self-score`, { writing: needWriting ? Number(w) : null, speaking: needSpeaking ? Number(s) : null });
      toast.success('Đã tính điểm tạm', 'Điểm tổng và bậc tạm đã cập nhật theo điểm bạn tự chấm.');
      onDone();
    } catch (e) {
      toast.error('Chưa lưu được', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const pick = (label: string, v: string, set: (x: string) => void) => (
    <label className="flex items-center gap-2 text-[13px] text-slate-700">
      <span className="w-10 font-medium">{label}</span>
      <select value={v} onChange={(e) => set(e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2 tabular-nums">
        <option value="">— / 10</option>
        {HALF_STEPS.map((x) => (
          <option key={x} value={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="mb-6 rounded-xl border border-violet-200 bg-violet-500/[0.04] p-4">
      <p className="text-sm font-semibold text-slate-900">Tự chấm Viết / Nói để xem điểm tổng tạm</p>
      <p className="mt-1 text-[13px] text-slate-600">
        Đối chiếu bài của bạn với tiêu chí VSTEP (hoàn thành nhiệm vụ, tổ chức ý, từ vựng, ngữ pháp — Nói thêm phát âm, độ trôi chảy) và bài mẫu trong phần chữa bài, rồi chọn điểm thang 10. Điểm này chỉ để tham khảo, không thay điểm giáo viên chấm.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {needWriting && pick('Viết', w, setW)}
        {needSpeaking && pick('Nói', s, setS)}
        <Button size="sm" disabled={!ready} loading={busy} onClick={() => void save()}>
          Tính điểm tạm
        </Button>
      </div>
    </section>
  );
}
