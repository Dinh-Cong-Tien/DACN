/**
 * Mô phỏng Reading — /app/reading/mo-phong.
 * Đề 100 câu / 75 phút (hoặc nửa đề 50 câu / 38 phút) đúng cấu trúc: Part 5 → Part 6 → Part 7 đơn → kép → ba.
 * Phòng thi có mốc nhịp (xong Part 5 trước phút 10, Part 6 trước phút 18) và cảnh báo khi chậm; tự nộp khi hết giờ.
 * Kết quả: điểm Reading quy đổi, từng Part (đúng, thời gian so chuẩn, phút xong so mốc), dạng câu Part 7, nhận xét.
 */
import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CheckCircle2, Clock, Flag, Gauge, Play, RotateCcw, Target } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, PageHeader } from '@/shared/components/ui';
import { ExamRunner } from '@/engines';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { submitAttempt, type AttemptPayload } from '@/shared/api/learner';
import { PART_LABEL, getReadingSim, startReadingSession, useInvalidateReading, useReadingOverview, type ReadingSimResult } from '@/shared/api/reading';
import { cn } from '@/shared/utils';
import { AccuracyBar, fmtDuration } from './readingUi';

const SIZES = [
  { v: 'FULL' as const, q: 100, min: 75, title: 'Đề đầy đủ', note: 'Part 5: 30 · Part 6: 16 · Part 7: 54 câu' },
  { v: 'HALF' as const, q: 50, min: 38, title: 'Nửa đề', note: 'Part 5: 15 · Part 6: 8 · Part 7: 27 câu' },
];
/** Mốc xong từng Part trên đề 75 phút; nửa đề co theo tỉ lệ thời gian */
const MILESTONE_MIN: Record<string, number> = { PART_5: 10, PART_6: 18 };
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

type Phase = { step: 'setup' } | { step: 'run'; payload: AttemptPayload } | { step: 'result'; data: ReadingSimResult };

const Result: React.FC<{ r: ReadingSimResult; onAgain: () => void }> = ({ r, onAgain }) => {
  const late = r.parts.filter((p) => p.part !== 'PART_7' && p.finishedAtSec > p.milestoneSec);
  const blank = r.parts.reduce((t, p) => t + p.blank, 0);
  const weakType = [...r.types].filter((t) => t.total >= 2).sort((a, b) => a.correct / a.total - b.correct / b.total)[0];
  const advice = [
    blank > 0 && `Còn ${blank} câu bỏ trống — 15 phút cuối luôn chọn đáp án cho mọi câu còn lại (không bị trừ điểm khi sai).`,
    late.length > 0 && `${late.map((p) => PART_LABEL[p.part].name).join(', ')} xong trễ so với mốc → luyện Speed Part 5 để dành thời gian cho Part 7.`,
    weakType && weakType.correct / weakType.total < 0.7 && `Dạng câu yếu nhất trong lượt này: ${weakType.name} (${weakType.correct}/${weakType.total}) — luyện riêng ở Part 7 chuyên sâu.`,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Mô phỏng Reading · {r.total} câu</p>
            <p className="mt-1 font-display text-4xl font-bold tabular-nums text-slate-900">
              {r.score}
              <span className="text-lg font-semibold text-slate-400">/495</span>
            </p>
            <p className="text-sm text-slate-500">
              Đúng {r.correct}/{r.total} · {fmtDuration(r.timeSpentSec)} / {fmtDuration(r.limitSec)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button leftIcon={<RotateCcw className="h-4 w-4" />} onClick={onAgain}>
              Làm lượt mới
            </Button>
            <Button variant="ghost" to="/app/reading" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Về Luyện Reading
            </Button>
          </div>
        </div>
        {advice.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-slate-700">
            {advice.map((a) => (
              <li key={a} className="flex gap-2">
                <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> {a}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <p className="border-b border-slate-200 px-5 py-3 font-semibold text-slate-900">Từng Part</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="px-5 py-2 font-medium">Part</th>
                <th className="px-3 py-2 font-medium">Đúng</th>
                <th className="px-3 py-2 font-medium">Thời gian / chuẩn</th>
                <th className="px-3 py-2 font-medium">Xong lúc / mốc</th>
                <th className="px-5 py-2 font-medium">Bỏ trống</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {r.parts.map((p) => {
                const lateP = p.part !== 'PART_7' && p.finishedAtSec > p.milestoneSec;
                return (
                  <tr key={p.part}>
                    <td className="px-5 py-3 font-semibold text-slate-900">{PART_LABEL[p.part].name}</td>
                    <td className="px-3 py-3">
                      <span className="tabular-nums text-slate-900">
                        {p.correct}/{p.total}
                      </span>
                      <AccuracyBar value={Math.round((p.correct / Math.max(1, p.total)) * 100)} className="mt-1 w-28" label={false} />
                    </td>
                    <td className={cn('px-3 py-3 tabular-nums', p.timeSec > p.targetSec ? 'text-amber-700' : 'text-slate-700')}>
                      {clock(p.timeSec)} / {clock(p.targetSec)}
                    </td>
                    <td className={cn('px-3 py-3 tabular-nums', lateP ? 'font-semibold text-rose-700' : 'text-slate-700')}>
                      {clock(p.finishedAtSec)} {p.part !== 'PART_7' && <span className="text-slate-400">/ {clock(p.milestoneSec)}</span>}
                    </td>
                    <td className="px-5 py-3 tabular-nums text-slate-700">{p.blank}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {r.types.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <p className="border-b border-slate-200 px-5 py-3 font-semibold text-slate-900">Part 7 theo dạng câu</p>
          <ul className="divide-y divide-slate-200">
            {r.types.map((t) => (
              <li key={t.type} className="flex items-center gap-4 px-5 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate text-slate-700">{t.name}</span>
                <AccuracyBar value={Math.round((t.correct / t.total) * 100)} className="w-40" />
                <span className="w-12 text-right tabular-nums text-slate-900">
                  {t.correct}/{t.total}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export const StudentReadingSimPage: React.FC = () => {
  useDocumentTitle('Mô phỏng Reading');
  const { data: o } = useReadingOverview();
  const invalidate = useInvalidateReading();
  const [phase, setPhase] = useState<Phase>({ step: 'setup' });
  const [starting, setStarting] = useState<string | null>(null);
  const times = useRef(new Map<string, number>());

  const start = (size: 'FULL' | 'HALF') => {
    setStarting(size);
    startReadingSession({ kind: 'R_SIM', size })
      .then((payload) => {
        times.current.clear();
        setPhase({ step: 'run', payload });
      })
      .catch((e) => toast.error('Chưa mở được đề mô phỏng', errorMessage(e)))
      .finally(() => setStarting(null));
  };

  if (phase.step === 'run') {
    const { payload } = phase;
    const limit = payload.attempt.timeLimitSec ?? 75 * 60;
    const scale = limit / (75 * 60);
    // Mốc nhịp theo câu cuối của Part 5 / Part 6 trong đề này
    let idx = -1;
    const pacing = payload.test.sections.flatMap((sec) => {
      idx += sec.questions.length;
      const part = sec.questions[0]?.partOrSkill as string | undefined;
      const m = part ? MILESTONE_MIN[part] : undefined;
      return m ? [{ label: PART_LABEL[part as 'PART_5'].name, atSec: Math.round(m * 60 * scale), endIndex: idx }] : [];
    });
    return createPortal(
      <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#faf7f1] dark:bg-[#0b1020]">
        <ExamRunner
          key={payload.attempt.id}
          test={{ ...payload.test, title: `Mô phỏng Reading · ${payload.test.sections.reduce((t, s) => t + s.questions.length, 0)} câu` }}
          pacing={pacing}
          onSaveAnswer={(id, _k, ms) => ms !== undefined && times.current.set(id, ms)}
          onExit={() => setPhase({ step: 'setup' })}
          onSubmitExam={(r) => {
            const answers = payload.test.sections
              .flatMap((s) => s.questions)
              .map((q) => ({ questionId: q.id, selectedKey: r.answers[q.id] ?? null, timeSpentMs: Math.round(r.timeMs[q.id] ?? times.current.get(q.id) ?? 0) }));
            submitAttempt(payload.attempt.id, answers, r.timeSpentSec)
              .then(() => getReadingSim(payload.attempt.id))
              .then((data) => {
                invalidate();
                setPhase({ step: 'result', data });
              })
              .catch((e) => toast.error('Nộp bài chưa thành công', errorMessage(e)));
          }}
        />
      </div>,
      document.body
    );
  }

  if (phase.step === 'result') return <Result r={phase.data} onAgain={() => setPhase({ step: 'setup' })} />;

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Reading TOEIC', to: '/app/reading' }, { label: 'Mô phỏng Reading' }]} title="Mô phỏng Reading" />
      <p className="-mt-4 mb-6 max-w-2xl text-sm text-slate-500">Làm như ngày thi thật: đúng thứ tự Part 5 → 6 → 7, đồng hồ đếm ngược, mốc nhịp từng phần. Đáp án và điểm quy đổi hiện sau khi nộp.</p>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SIZES.map((sz) => (
              <div key={sz.v} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
                <p className="text-sm font-semibold text-slate-500">{sz.title}</p>
                <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">
                  {sz.q} <span className="text-base font-semibold text-slate-500">câu · {sz.min} phút</span>
                </p>
                <p className="mt-1 text-sm text-slate-500">{sz.note}</p>
                <Button className="mt-4" fullWidth loading={starting === sz.v} disabled={starting !== null} leftIcon={<Play className="h-4 w-4" />} onClick={() => start(sz.v)}>
                  Bắt đầu
                </Button>
              </div>
            ))}
          </div>
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="inline-flex items-center gap-2 font-semibold text-slate-900">
              <Gauge className="h-4 w-4 text-indigo-600" /> Mốc nhịp trong bài (đề 75 phút)
            </p>
            <ol className="mt-3 space-y-2 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <Flag className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> Phút 10: xong Part 5 (30 câu, ~20 giây / câu).
              </li>
              <li className="flex items-start gap-2">
                <Flag className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> Phút 18: xong Part 6 (4 đoạn).
              </li>
              <li className="flex items-start gap-2">
                <Flag className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> Phút 73: xong Part 7, 2 phút cuối tô hết câu còn trống.
              </li>
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /> Trễ mốc → hệ thống nhắc ngay trong bài để bạn chuyển phần.
              </li>
            </ol>
          </section>
        </div>
        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white">
            <p className="border-b border-slate-200 px-5 py-3 font-semibold text-slate-900">Các lượt gần đây</p>
            {o?.sims.length ? (
              <ul className="divide-y divide-slate-200 text-sm">
                {o.sims.map((s) => (
                  <li key={s.attemptId} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <span className="truncate text-slate-600">{s.label}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-slate-900">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {s.correct}/{s.total}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-slate-500">Chưa có lượt mô phỏng nào.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
