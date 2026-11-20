/**
 * Speed Part 5 — /app/reading/speed.
 * 3 bước: chọn 15 câu / 5 phút hoặc 30 câu / 10 phút → làm bài trong phòng thi (ExamRunner, đồng hồ từng câu, tự nộp khi hết giờ)
 * → kết quả: điểm, thời gian, giây / câu, câu quá nhịp, câu làm vội mà sai, so với kỷ lục, xem lại từng câu kèm giải thích.
 */
import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CheckCircle2, Clock, Gauge, Play, RotateCcw, Timer, Trophy, XCircle, Zap } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, PageHeader } from '@/shared/components/ui';
import { ExamRunner, QuestionRenderer } from '@/engines';
import { toast } from '@/shared/stores/uiStore';
import { api, errorMessage } from '@/shared/api/client';
import { submitAttempt, type AttemptPayload } from '@/shared/api/learner';
import { startReadingSession, useInvalidateReading, useReadingOverview, type ReadingSessionRow } from '@/shared/api/reading';
import { cn } from '@/shared/utils';
import { fmtDuration } from './readingUi';

const PACE = 20;
const OPTIONS = [
  { count: 15 as const, minutes: 5, note: 'Khởi động · nửa Part 5' },
  { count: 30 as const, minutes: 10, note: 'Đúng bằng Part 5 trong đề thật' },
];
/** Trả lời dưới 5 giây mà sai → làm vội */
const RUSHED_MS = 5000;

type Phase = { step: 'setup' } | { step: 'run'; payload: AttemptPayload } | { step: 'result'; payload: AttemptPayload; prevBest: ReadingSessionRow | null };

const Result: React.FC<{ payload: AttemptPayload; prevBest: ReadingSessionRow | null; onAgain: () => void }> = ({ payload, prevBest, onAgain }) => {
  const questions = payload.test.sections.flatMap((s) => s.questions);
  const answers = new Map((payload.result?.answers ?? []).map((a) => [a.questionId, a]));
  const [open, setOpen] = useState<string | null>(null);
  const rows = questions.map((q, i) => {
    const a = answers.get(q.id);
    const sec = Math.round((a?.timeSpentMs ?? 0) / 1000);
    return { q, i, a, sec, ok: a?.isCorrect === true, blank: !a?.selectedKey };
  });
  const correct = rows.filter((r) => r.ok).length;
  const total = rows.length;
  const used = payload.attempt.timeSpentSec ?? 0;
  const limit = payload.attempt.timeLimitSec ?? total * PACE;
  const timed = rows.filter((r) => r.sec > 0);
  const avg = timed.length ? Math.round(timed.reduce((s, r) => s + r.sec, 0) / timed.length) : null;
  const slow = rows.filter((r) => r.sec > PACE);
  const rushed = rows.filter((r) => !r.ok && !r.blank && (r.a?.timeSpentMs ?? 0) > 0 && (r.a?.timeSpentMs ?? 0) < RUSHED_MS);
  const blank = rows.filter((r) => r.blank);
  const better = prevBest ? correct / total > prevBest.correct / prevBest.total || (correct / total === prevBest.correct / prevBest.total && used / total < prevBest.timeSec / prevBest.total) : true;
  const openRow = rows.find((r) => r.q.id === open);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Speed Part 5 · {total} câu</p>
            <p className="mt-1 font-display text-4xl font-bold tabular-nums text-slate-900">
              {correct}
              <span className="text-lg font-semibold text-slate-400">/{total}</span>
            </p>
            <p className="text-sm text-slate-500">
              {fmtDuration(used)} / {fmtDuration(limit)} {avg !== null && <>· trung bình {avg} giây / câu</>}
            </p>
          </div>
          {better ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold text-amber-800">
              <Trophy className="h-4 w-4" /> {prevBest ? 'Kỷ lục mới' : 'Kỷ lục đầu tiên'}
            </span>
          ) : (
            <span className="rounded-full bg-slate-900/[0.05] px-3 py-1 text-sm text-slate-600">
              Kỷ lục: {prevBest!.correct}/{prevBest!.total} · {Math.round(prevBest!.timeSec / prevBest!.total)}s / câu
            </span>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: CheckCircle2, cls: 'text-emerald-600', label: 'Đúng', v: correct },
            { icon: Timer, cls: 'text-amber-600', label: `Quá ${PACE} giây`, v: slow.length },
            { icon: Zap, cls: 'text-rose-600', label: 'Làm vội mà sai', v: rushed.length },
            { icon: XCircle, cls: 'text-slate-500', label: 'Bỏ trống', v: blank.length },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-200 px-3 py-2">
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <s.icon className={cn('h-3.5 w-3.5', s.cls)} /> {s.label}
              </p>
              <p className="font-display text-xl font-bold tabular-nums text-slate-900">{s.v}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600">
          {blank.length > 0
            ? used >= limit - 1
              ? `Hết giờ khi còn ${blank.length} câu chưa làm — đừng dừng quá lâu ở một câu, chọn đáp án hợp lý nhất rồi đánh dấu quay lại.`
              : `Bạn để trống ${blank.length} câu — câu bỏ trống tính là sai, luôn chọn một đáp án trước khi nộp.`
            : slow.length > total / 3
              ? 'Hơn 1/3 số câu vượt 20 giây: luyện nhận diện nhanh dạng từ loại và giới từ để giải trong 10–15 giây.'
              : rushed.length >= 2
                ? 'Có vài câu chọn dưới 5 giây mà sai: đọc hết câu trước khi chọn, nhất là câu hỏi về thì và chủ ngữ.'
                : 'Nhịp tốt. Giữ tốc độ này để dành thêm thời gian cho Part 7.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button leftIcon={<RotateCcw className="h-4 w-4" />} onClick={onAgain}>
            Làm lượt mới
          </Button>
          <Button variant="outline" to="/app/reading/part-5">
            Luyện theo chủ điểm
          </Button>
          <Button variant="ghost" to="/app/reading" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Về Luyện Reading
          </Button>
        </div>
      </section>

      {/* Bản đồ từng câu: màu = đúng / sai / bỏ trống, số giây bên dưới; bấm để xem lại */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-slate-900">Từng câu</p>
          <p className="flex items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Đúng
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Sai
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Bỏ trống
            </span>
          </p>
        </div>
        <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-10">
          {rows.map((r) => (
            <button
              key={r.q.id}
              type="button"
              onClick={() => setOpen(open === r.q.id ? null : r.q.id)}
              className={cn('rounded-lg border px-1 py-1.5 text-center transition-colors', open === r.q.id ? 'border-slate-900' : 'border-slate-200 hover:border-slate-400')}
              title={`Câu ${r.i + 1}: ${r.blank ? 'bỏ trống' : r.ok ? 'đúng' : 'sai'} · ${r.sec} giây`}
            >
              <span className={cn('mx-auto block h-1.5 w-6 rounded-full', r.blank ? 'bg-slate-300' : r.ok ? 'bg-emerald-500' : 'bg-rose-500')} />
              <span className="mt-1 block text-xs font-semibold tabular-nums text-slate-800">{r.i + 1}</span>
              <span className={cn('block text-[10px] tabular-nums', r.sec > PACE ? 'font-semibold text-amber-700' : 'text-slate-400')}>{r.sec ? `${r.sec}s` : '—'}</span>
            </button>
          ))}
        </div>
        {openRow && (
          <div className="mt-4">
            <QuestionRenderer question={openRow.q} index={openRow.i} selectedAnswer={openRow.a?.selectedKey ?? undefined} onSelectAnswer={() => undefined} showExplanation isReadOnly variant="plain" />
          </div>
        )}
      </section>
    </div>
  );
};

export const StudentReadingSpeedPage: React.FC = () => {
  useDocumentTitle('Speed Part 5');
  const { data: o } = useReadingOverview();
  const invalidate = useInvalidateReading();
  const [phase, setPhase] = useState<Phase>({ step: 'setup' });
  const [starting, setStarting] = useState<number | null>(null);
  // thời gian từng câu lúc chọn (phòng khi kết quả ExamRunner thiếu câu)
  const times = useRef(new Map<string, number>());

  const start = (count: 15 | 30) => {
    setStarting(count);
    startReadingSession({ kind: 'P5_SPEED', count })
      .then((payload) => {
        times.current.clear();
        setPhase({ step: 'run', payload });
      })
      .catch((e) => toast.error('Chưa mở được lượt Speed', errorMessage(e)))
      .finally(() => setStarting(null));
  };

  if (phase.step === 'run') {
    const { payload } = phase;
    // Portal ra body: khung trang có transform (hiệu ứng) làm lớp phủ fixed bị định vị sai
    return createPortal(
      <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#faf7f1] dark:bg-[#0b1020]">
        <ExamRunner
          key={payload.attempt.id}
          test={{ ...payload.test, title: `Speed Part 5 · ${payload.test.sections.flatMap((s) => s.questions).length} câu` }}
          paceSec={PACE}
          onSaveAnswer={(id, _k, ms) => ms !== undefined && times.current.set(id, ms)}
          onExit={() => setPhase({ step: 'setup' })}
          onSubmitExam={(r) => {
            const prevBest = o?.speed.best ?? null;
            const answers = payload.test.sections
              .flatMap((s) => s.questions)
              .map((q) => ({ questionId: q.id, selectedKey: r.answers[q.id] ?? null, timeSpentMs: Math.round(r.timeMs[q.id] ?? times.current.get(q.id) ?? 0) }));
            submitAttempt(payload.attempt.id, answers, r.timeSpentSec)
              .then(() => api.get<AttemptPayload>(`/learner/attempts/${payload.attempt.id}`))
              .then((full) => {
                invalidate();
                setPhase({ step: 'result', payload: full, prevBest });
              })
              .catch((e) => toast.error('Nộp bài chưa thành công', errorMessage(e)));
          }}
        />
      </div>,
      document.body
    );
  }

  if (phase.step === 'result') return <Result payload={phase.payload} prevBest={phase.prevBest} onAgain={() => setPhase({ step: 'setup' })} />;

  const best = o?.speed.best;
  return (
    <div>
      <PageHeader crumbs={[{ label: 'Reading TOEIC', to: '/app/reading' }, { label: 'Speed Part 5' }]} title="Speed Part 5" />
      <p className="-mt-4 mb-6 max-w-2xl text-sm text-slate-500">Part 5 nên xong trong 10 phút để dành thời gian cho Part 7. Mỗi câu 20 giây, đồng hồ từng câu đổi màu khi bạn chậm; hết giờ tự nộp.</p>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {OPTIONS.map((op) => (
            <div key={op.count} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
              <p className="font-display text-3xl font-bold tabular-nums text-slate-900">
                {op.count} <span className="text-base font-semibold text-slate-500">câu</span>
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-600">
                <Clock className="h-4 w-4" /> {op.minutes} phút · {PACE} giây / câu
              </p>
              <p className="mt-1 text-sm text-slate-500">{op.note}</p>
              <Button className="mt-4" fullWidth loading={starting === op.count} disabled={starting !== null} leftIcon={<Play className="h-4 w-4" />} onClick={() => start(op.count)}>
                Bắt đầu
              </Button>
            </div>
          ))}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:col-span-2">
            <p className="inline-flex items-center gap-2 font-semibold text-slate-900">
              <Gauge className="h-4 w-4 text-indigo-600" /> Cách làm nhanh Part 5
            </p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
              <li>Nhìn 4 đáp án trước: cùng gốc từ khác đuôi → câu từ loại, chỉ cần xem từ trước và sau chỗ trống.</li>
              <li>Đáp án là giới từ / liên từ → xem phía sau là danh từ (giới từ) hay mệnh đề (liên từ).</li>
              <li>Chỉ đọc cả câu khi đáp án là 4 từ khác nghĩa (câu từ vựng).</li>
              <li>Quá 30 giây chưa chắc → chọn đáp án hợp lý nhất, đánh dấu (phím F) rồi đi tiếp.</li>
            </ol>
          </div>
        </div>
        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="inline-flex items-center gap-2 font-semibold text-slate-900">
              <Trophy className="h-4 w-4 text-amber-500" /> Kỷ lục của bạn
            </p>
            {best ? (
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900">
                {best.correct}/{best.total} <span className="text-sm font-medium text-slate-500">· {Math.round(best.timeSec / best.total)}s / câu</span>
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Chưa có lượt nào.</p>
            )}
          </section>
          {o && o.speed.recent.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white">
              <p className="border-b border-slate-200 px-5 py-3 font-semibold text-slate-900">Các lượt gần đây</p>
              <ul className="divide-y divide-slate-200 text-sm">
                {o.speed.recent.map((r) => (
                  <li key={r.attemptId} className="flex items-center justify-between px-5 py-2.5">
                    <span className="text-slate-500">{r.date ? new Date(r.date).toLocaleDateString('vi-VN') : ''}</span>
                    <span className="tabular-nums text-slate-900">
                      {r.correct}/{r.total} · {Math.round(r.timeSec / r.total)}s
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
};
