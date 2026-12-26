/**
 * Phân tích sâu trang kết quả đề thi:
 *   - VstepBandLadder: thang bậc VSTEP (Chưa đạt · Bậc 3 · 4 · 5), vị trí điểm của bạn, còn bao nhiêu điểm lên bậc tiếp, kỹ năng kéo điểm xuống
 *   - TypeBreakdown: tỉ lệ đúng theo dạng câu (ý chính, chi tiết, suy luận, từ vựng, quy chiếu…) tách Nghe / Đọc, dạng yếu nhất lên đầu + mẹo
 *   - CompareAttempt: so với lần thi trước cùng kỳ thi (điểm tổng + từng kỹ năng, tăng / giảm)
 */
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus, ShieldCheck, Target, TrendingUp } from 'lucide-react';
import type { IMockTest, IQuestion } from '@toeic-vstep/shared';
import { buildStages } from '@/shared/utils/examStages';
import type { AttemptSummary } from '@/shared/types';
import { useAttempts } from '@/shared/api/learner';
import { QTYPE, VSTEP_BANDS, questionType, vstepBandOf, type QType } from '@/shared/utils/questionTypes';
import { cn, formatClock, formatDate, getCorrectKey, isAnswerCorrect } from '@/shared/utils';

const pctTone = (p: number) => (p >= 70 ? 'bg-emerald-500' : p >= 50 ? 'bg-amber-500' : 'bg-rose-500');

// ---------------- Thang bậc VSTEP ----------------
export const VstepBandLadder: React.FC<{ score: number; skills: { label: string; value?: number }[] }> = ({ score, skills }) => {
  const band = vstepBandOf(score);
  const next = VSTEP_BANDS.find((b) => b.min > score);
  const graded = skills.filter((s) => s.value !== undefined) as { label: string; value: number }[];
  const weakest = graded.length > 1 ? [...graded].sort((a, b) => a.value - b.value)[0] : null;
  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Quy đổi bậc VSTEP</h2>
        <span className="text-[12px] text-slate-500">Điểm trung bình 4 kỹ năng, làm tròn 0.5</span>
      </div>
      <div className="relative mt-6">
        {/* độ rộng mỗi bậc theo thang 0–10: Chưa đạt 0–4 · Bậc 3 4–6 · Bậc 4 6–8.5 · Bậc 5 8.5–10 */}
        <div className="flex h-3 overflow-hidden rounded-full">
          {VSTEP_BANDS.map((b, i) => (
            <span key={b.label} className={cn('h-full', ['bg-slate-300', 'bg-sky-400', 'bg-indigo-500', 'bg-emerald-500'][i])} style={{ width: `${((VSTEP_BANDS[i + 1]?.min ?? 10) - b.min) * 10}%` }} />
          ))}
        </div>
        <span className="absolute -top-5 -translate-x-1/2 rounded-md bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white" style={{ left: `${Math.min(10, score) * 10}%` }}>
          {score}
        </span>
        <div className="mt-2 flex text-[11px]">
          {VSTEP_BANDS.map((b, i) => (
            <span key={b.label} style={{ width: `${((VSTEP_BANDS[i + 1]?.min ?? 10) - b.min) * 10}%` }} className={cn('min-w-0 pr-1 font-semibold', b.label === band.label ? 'text-slate-900' : 'text-slate-400')}>
              {b.label}
              <span className="block font-normal tabular-nums">
                {b.min}–{b.max}
                {b.cefr !== '—' ? ` · ${b.cefr}` : ''}
              </span>
            </span>
          ))}
        </div>
      </div>
      <p className="mt-4 text-[14px] text-slate-700">
        Bạn đang ở <b className="text-slate-900">{band.label}</b>
        {band.cefr !== '—' ? ` (${band.cefr})` : ''}.
        {next ? (
          <>
            {' '}
            Cần thêm <b className="text-slate-900">{Math.round((next.min - score) * 10) / 10} điểm</b> trung bình để đạt <b className="text-slate-900">{next.label}</b> ({next.cefr}) — tương đương tăng {Math.round((next.min - score) * 4 * 10) / 10} điểm cộng dồn ở 4 kỹ năng.
          </>
        ) : (
          ' Đây là bậc cao nhất của VSTEP.'
        )}
      </p>
      {weakest && next && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-slate-600">
          <Target className="h-4 w-4 text-rose-500" /> Kỹ năng thấp nhất: <b className="text-slate-900">{weakest.label}</b> ({weakest.value}/10) — cải thiện kỹ năng này nhanh lên bậc nhất.
        </p>
      )}
    </section>
  );
};

// ---------------- Theo dạng câu ----------------
const skillOf = (q: IQuestion): 'Nghe' | 'Đọc' | null => {
  const p = q.partOrSkill;
  if (p === 'VSTEP_LISTENING' || p === 'PART_3' || p === 'PART_4') return 'Nghe';
  if (p === 'VSTEP_READING' || p === 'PART_7') return 'Đọc';
  return null;
};

export const TypeBreakdown: React.FC<{ questions: IQuestion[]; answers: Record<string, string>; examType: string; correctIds?: Set<string> }> = ({ questions, answers, examType, correctIds }) => {
  const groups = useMemo(() => {
    const m = new Map<string, { skill: 'Nghe' | 'Đọc'; type: QType; total: number; correct: number; blank: number }>();
    for (const q of questions) {
      const skill = skillOf(q);
      if (!skill) continue;
      const type = questionType(q.stem);
      const k = `${skill}|${type}`;
      const g = m.get(k) ?? { skill, type, total: 0, correct: 0, blank: 0 };
      g.total++;
      if (!answers[q.id]) g.blank++;
      else if (correctIds ? correctIds.has(q.id) : isAnswerCorrect(q, answers[q.id])) g.correct++;
      m.set(k, g);
    }
    return [...m.values()];
  }, [questions, answers]);
  if (groups.length < 2) return null;
  const weakest = [...groups].filter((g) => g.total >= 2).sort((a, b) => a.correct / a.total - b.correct / b.total)[0];

  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-3">
        <h2 className="font-semibold text-slate-900">Phân tích theo dạng câu</h2>
        <span className="text-[12px] text-slate-500">Dạng yếu nhất xếp trước trong mỗi kỹ năng</span>
      </div>
      <div className="grid gap-px bg-slate-200 md:grid-cols-2">
        {(['Nghe', 'Đọc'] as const).map((skill) => {
          const rows = groups.filter((g) => g.skill === skill).sort((a, b) => a.correct / a.total - b.correct / b.total);
          if (!rows.length) return null;
          return (
            <div key={skill} className="bg-white px-5 py-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{skill}</p>
              <ul className="space-y-2.5">
                {rows.map((g) => {
                  const p = Math.round((g.correct / g.total) * 100);
                  return (
                    <li key={g.type} title={QTYPE[g.type].tip}>
                      <div className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="font-medium text-slate-800">{QTYPE[g.type].label}</span>
                        <span className="tabular-nums text-slate-500">
                          <b className="text-slate-900">{g.correct}</b>/{g.total}
                          {g.blank ? <span className="text-slate-400"> · {g.blank} bỏ trống</span> : null}
                          <span className="ml-2 inline-block w-9 text-right">{p}%</span>
                        </span>
                      </div>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <span className={cn('block h-full rounded-full', pctTone(p))} style={{ width: `${Math.max(p, p ? 2 : 0)}%` }} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      {weakest && weakest.correct < weakest.total && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-amber-500/[0.06] px-5 py-3">
          <p className="min-w-0 text-[13px] text-slate-700">
            <b className="text-slate-900">
              Cần luyện: {QTYPE[weakest.type].label} ({weakest.skill}) · {Math.round((weakest.correct / weakest.total) * 100)}%
            </b>
            <br />
            {QTYPE[weakest.type].tip}
          </p>
          <Link to={`/app/practice?exam=${examType}`} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline">
            Luyện thêm <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </section>
  );
};

// ---------------- So với lần trước ----------------
const Delta: React.FC<{ now?: number; before?: number; digits?: number }> = ({ now, before, digits = 0 }) => {
  if (now === undefined || before === undefined) return <span className="text-slate-400">—</span>;
  const d = Math.round((now - before) * 10 ** digits) / 10 ** digits;
  const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
  return (
    <span className={cn('inline-flex items-center gap-0.5 font-semibold tabular-nums', d > 0 ? 'text-emerald-600' : d < 0 ? 'text-rose-600' : 'text-slate-500')}>
      <Icon className="h-3.5 w-3.5" />
      {d > 0 ? '+' : ''}
      {d}
    </span>
  );
};

export const CompareAttempt: React.FC<{ current: AttemptSummary & { mode?: string; status?: string }; attemptId: string }> = ({ current, attemptId }) => {
  const { data } = useAttempts({ examType: current.examType, pageSize: 30 });
  const prev = useMemo(
    () =>
      (data?.items ?? [])
        .filter((a) => a.id !== attemptId && a.status !== 'GRADING' && (a.mode ?? 'FULL') === (current.mode ?? 'FULL') && Date.parse(a.date) < Date.parse(current.date || new Date().toISOString()))
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0],
    [data, attemptId, current]
  );
  if (!prev) return null;
  const vstep = current.examType === 'VSTEP';
  const digits = vstep ? 1 : 0;
  const rows: { label: string; now?: number; before?: number }[] = vstep
    ? [
        { label: 'Điểm tổng', now: current.score, before: prev.score },
        { label: 'Nghe', now: current.listening, before: prev.listening },
        { label: 'Đọc', now: current.reading, before: prev.reading },
        { label: 'Viết', now: current.writing, before: prev.writing },
        { label: 'Nói', now: current.speaking, before: prev.speaking },
      ]
    : [
        { label: 'Điểm tổng', now: current.score, before: prev.score },
        { label: 'Listening', now: current.listening, before: prev.listening },
        { label: 'Reading', now: current.reading, before: prev.reading },
      ];
  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-3">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <TrendingUp className="h-4 w-4 text-indigo-600" /> So với lần thi trước
        </h2>
        <Link to={`/app/mock-tests/${prev.testId}/result?attempt=${prev.id}`} className="truncate text-[12px] text-indigo-700 hover:underline">
          {prev.testTitle} · {formatDate(prev.date)}
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-px bg-slate-200 sm:grid-cols-3 lg:grid-cols-5">
        {rows
          .filter((r) => r.now !== undefined || r.before !== undefined)
          .map((r) => (
            <div key={r.label} className="bg-white px-4 py-3">
              <dt className="text-[12px] text-slate-500">{r.label}</dt>
              <dd className="mt-0.5 flex items-baseline gap-2">
                <span className="text-lg font-semibold tabular-nums text-slate-900">{r.now ?? '—'}</span>
                <span className="text-[12px] tabular-nums text-slate-400">trước: {r.before ?? '—'}</span>
              </dd>
              <dd className="text-[13px]">
                <Delta now={r.now} before={r.before} digits={digits} />
              </dd>
            </div>
          ))}
      </dl>
    </section>
  );
};

// ---------------- Phân bổ thời gian theo phần + chế độ thi thật ----------------
/**
 * Thời gian thực dùng cho từng phần (cộng thời gian trên từng câu) so với giờ chuẩn của phần đó (examStages.ts),
 * kèm số câu đã trả lời. Thi thật: hiện số lần rời màn hình / thoát toàn màn hình.
 */
export const StageTimeUsage: React.FC<{
  test: IMockTest;
  answers: { questionId: string; timeSpentMs: number; selectedKey?: string; textAnswer?: string; audioUrl?: string }[];
  integrity?: { strict: boolean; tabSwitches: number; fullscreenExits: number } | null;
}> = ({ test, answers, integrity }) => {
  const stages = useMemo(() => buildStages(test), [test]);
  const all = useMemo(() => test.sections.flatMap((s) => s.questions), [test]);
  if (!stages.length) return null;
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  const rows = stages.map((st) => {
    const qs = all.slice(st.startIndex, st.endIndex + 1);
    const used = Math.round(qs.reduce((a, q) => a + (byId.get(q.id)?.timeSpentMs ?? 0), 0) / 1000);
    const answered = qs.filter((q) => {
      const a = byId.get(q.id);
      return a && (a.selectedKey || a.textAnswer || a.audioUrl);
    }).length;
    return { st, used, answered, pct: Math.min(100, Math.round((used / Math.max(1, st.seconds)) * 100)) };
  });
  const leaves = integrity ? integrity.tabSwitches + integrity.fullscreenExits : 0;
  return (
    <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Phân bổ thời gian theo phần</h2>
        {integrity?.strict ? (
          <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold', leaves ? 'bg-amber-500/15 text-amber-700' : 'bg-emerald-500/15 text-emerald-700')}>
            <ShieldCheck className="h-3.5 w-3.5" />
            Thi thật · {leaves ? `rời màn hình ${integrity.tabSwitches} lần, thoát toàn màn hình ${integrity.fullscreenExits} lần` : 'không rời màn hình thi'}
          </span>
        ) : (
          <span className="text-[12px] text-slate-500">So với giờ chuẩn của từng phần</span>
        )}
      </div>
      <ul className="mt-4 space-y-3">
        {rows.map(({ st, used, answered, pct }) => (
          <li key={st.key}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
              <span className="font-medium text-slate-700">
                {st.label} <span className="font-normal text-slate-400">· {answered}/{st.questions} câu đã trả lời</span>
              </span>
              <span className="tabular-nums text-slate-500">
                <b className="font-semibold text-slate-900">{formatClock(used)}</b> / {Math.round(st.seconds / 60)} phút
              </span>
            </div>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100">
              <span className={cn('block h-full rounded-full', pct >= 95 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-indigo-500')} style={{ width: `${pct}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {rows.some((r) => r.answered < r.st.questions && r.pct >= 95) && (
        <p className="mt-3 text-[12px] text-rose-600">Có phần dùng hết giờ mà chưa làm xong — luyện nhịp: chọn đáp án hợp lý nhất, đánh dấu rồi đi tiếp.</p>
      )}
    </section>
  );
};
