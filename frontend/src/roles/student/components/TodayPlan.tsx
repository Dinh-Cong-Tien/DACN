/**
 * Kế hoạch hôm nay (danh sách nhiệm vụ tự sinh, có trạng thái đã xong) + Tiến độ tới mục tiêu (dự phóng điểm tới ngày thi).
 * Dữ liệu: GET /learner/today (backend today.ts + pace.ts). Dùng ở trang Tổng quan và Lộ trình.
 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Gauge, LineChart, Flag, Layers, CalendarClock, Check, ChevronDown, Coffee, FileText, Flame, Info, ListChecks, Lock, Map as MapIcon, RotateCcw, Shield, Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { GoalPlanDto, GoalPlanStatus, SkillShareDto, PaceStatus, TodayDto, TodayPace, TodayTask, TodayTaskKind } from '@/shared/api/learner';
import { Sparkline } from '@/shared/components/ui';
import { cn } from '@/shared/utils';

const KIND_ICON: Record<TodayTaskKind, React.ElementType> = { REVIEW: RotateCcw, SESSION: BookOpen, WEAK: Target, MISTAKES: ListChecks, PATH: MapIcon, TEST: FileText, SKILL: Layers };

const PLAN_TONE: Record<GoalPlanStatus, { label: string; cls: string }> = {
  REACHED: { label: 'Đã đạt mục tiêu', cls: 'bg-emerald-500/10 text-emerald-700' },
  AHEAD: { label: 'Vượt tiến độ', cls: 'bg-emerald-500/10 text-emerald-700' },
  ON_TRACK: { label: 'Đúng tiến độ', cls: 'bg-sky-500/10 text-sky-700' },
  CATCH_UP: { label: 'Cần bù', cls: 'bg-amber-500/10 text-amber-800' },
  AT_RISK: { label: 'Khó kịp', cls: 'bg-rose-500/10 text-rose-700' },
  PASSED: { label: 'Đã qua ngày thi', cls: 'bg-slate-500/10 text-slate-600' },
};
const hrs = (m: number) => (m >= 600 ? Math.round(m / 60) : Math.round(m / 6) / 10).toLocaleString('vi-VN');
const dm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const dayMs = (s: string) => Date.parse(`${s}T00:00:00Z`);

/** (6) Giờ học hiệu quả tích luỹ: đường kế hoạch (chia đều tới ngày thi) vs thực tế tới hôm nay + điểm các đề full */
const TrajectoryChart: React.FC<{ p: GoalPlanDto }> = ({ p }) => {
  const pts = p.trajectory;
  if (pts.length < 2) return null;
  const W = 480, H = 150, L = 30, R = 10, T = 20, B = 18;
  const x0 = dayMs(pts[0].date), x1 = dayMs(pts[pts.length - 1].date);
  const yMax = Math.max(1, ...pts.map((d) => Math.max(d.planned, d.actual ?? 0))) * 1.05;
  const X = (d: string) => L + ((dayMs(d) - x0) / Math.max(1, x1 - x0)) * (W - L - R);
  const Y = (v: number) => T + (1 - v / yMax) * (H - T - B);
  const line = (k: 'planned' | 'actual') =>
    pts.filter((d) => d[k] !== null).map((d, i) => `${i ? 'L' : 'M'}${X(d.date).toFixed(1)},${Y(d[k] as number).toFixed(1)}`).join(' ');
  const last = [...pts].reverse().find((d) => d.actual !== null);
  // điểm đầu tiên = trình độ xuất phát (mục tiêu / ước lượng), các điểm sau = đề full thật
  const scores = p.scores.map((s, i) => ({ ...s, start: i === 0 })).filter((s) => dayMs(s.date) >= x0 && dayMs(s.date) <= x1);
  const fmtS = (v: number) => (p.exam === 'VSTEP' ? v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : String(Math.round(v)));
  return (
    <figure className="mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Giờ học hiệu quả: kế hoạch ${last ? last.planned : 0} giờ, thực tế ${last?.actual ?? 0} giờ tới hôm nay`}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={Y(yMax * f / 1.05)} y2={Y(yMax * f / 1.05)} stroke="currentColor" className="text-slate-200" strokeWidth={1} />
            <text x={L - 4} y={Y(yMax * f / 1.05) + 3} textAnchor="end" className="fill-slate-400 text-[9px]">{Math.round(yMax * f / 1.05)}h</text>
          </g>
        ))}
        <path d={line('planned')} fill="none" stroke="currentColor" className="text-slate-400" strokeWidth={1.5} strokeDasharray="4 3" />
        <path d={line('actual')} fill="none" stroke="currentColor" className="text-indigo-600" strokeWidth={2} strokeLinejoin="round" />
        {last && <circle cx={X(last.date)} cy={Y(last.actual!)} r={3} className="fill-indigo-600" />}
        {scores.map((s) => (
          <g key={`${s.date}-${s.start}`}>
            <line x1={X(s.date)} x2={X(s.date)} y1={T - 2} y2={H - B} stroke="currentColor" className={s.start ? 'text-slate-300' : 'text-emerald-500/40'} strokeDasharray="2 2" />
            <text x={X(s.date)} y={T - 8} textAnchor={s.start ? 'start' : 'middle'} className={cn('text-[9px] font-semibold', s.start ? 'fill-slate-500' : 'fill-emerald-700')}>
              {s.start ? `xuất phát ${fmtS(s.score)}` : fmtS(s.score)}
            </text>
          </g>
        ))}
        <text x={L} y={H - 4} className="fill-slate-400 text-[9px]">{dm(pts[0].date)}</text>
        <text x={W - R} y={H - 4} textAnchor="end" className="fill-slate-400 text-[9px]">thi {dm(pts[pts.length - 1].date)}</text>
      </svg>
      <figcaption className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-indigo-600" /> Thực tế {last ? `${last.actual} giờ` : ''}</span>
        <span className="inline-flex items-center gap-1"><span className="h-0 w-3 border-t border-dashed border-slate-400" /> Kế hoạch {last ? `${last.planned} giờ tới hôm nay` : ''}</span>
        {scores.some((s) => !s.start) && <span className="inline-flex items-center gap-1"><span className="h-2 w-0.5 bg-emerald-500" /> Điểm đề full</span>}
      </figcaption>
    </figure>
  );
};

/** (2) Phút hôm nay chia theo kỹ năng: thanh đã học / cần học */
const SkillSplit: React.FC<{ skills: SkillShareDto[] }> = ({ skills }) => (
  <div className="mt-3 rounded-xl bg-slate-500/5 px-3 py-2">
    <p className="text-[12px] font-semibold text-slate-700">Chia thời gian hôm nay theo kỹ năng</p>
    <ul className="mt-1.5 space-y-1.5">
      {skills.map((k) => {
        const pct = k.minutes ? Math.min(100, Math.round((k.doneMinutes / k.minutes) * 100)) : 0;
        return (
          <li key={k.skill} title={k.reason} className="text-[11px] text-slate-500">
            <div className="flex justify-between gap-2">
              <span className="truncate">
                <b className="text-slate-700">{k.label}</b>
                {k.pct !== null && k.needPct !== null && <> · đúng {k.pct}% / cần {k.needPct}%</>}
              </span>
              <span className="shrink-0 tabular-nums">{Math.round(k.doneMinutes)}/{k.minutes} phút</span>
            </div>
            <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-slate-500/15" role="progressbar" aria-valuenow={pct} aria-valuemax={100} aria-label={`${k.label}: đã học`}>
              <span className={cn('block h-full rounded-full', pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-500')} style={{ width: `${pct}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  </div>
);

/** Kế hoạch về đích: khối lượng đã học so với thời gian đã trôi qua tới ngày thi (backend goal-plan.ts) */
const GoalTrack: React.FC<{ p: GoalPlanDto; reason: string | null }> = ({ p, reason }) => {
  const [chart, setChart] = useState(false);
  const tone = PLAN_TONE[p.status];
  const eff = p.efficiency;
  const cp = p.checkpoint;
  const behind = p.progressPct < p.expectedPct;
  return (
    <div className="mt-3 rounded-xl border border-slate-200 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="font-semibold text-slate-700">
          Về đích {p.targetLabel} · thi {dmy(p.targetDate)}
        </span>
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', tone.cls)}>{tone.label}</span>
      </div>
      {/* 2 thanh: khối lượng đã xong vs thời gian đã trôi — khối lượng thấp hơn thời gian = đang chậm */}
      <div className="mt-2 space-y-1.5 text-[11px] text-slate-500">
        <div>
          <div className="flex justify-between">
            <span>Khối lượng đã học {p.source === 'SCORE' ? `(theo điểm thi thử ${p.current})` : ''}</span>
            <span className="tabular-nums font-semibold text-slate-700">
              {p.progressPct}% · {hrs(p.requiredMinutes - p.remainingMinutes)}/{hrs(p.requiredMinutes)} giờ
            </span>
          </div>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-500/15" role="progressbar" aria-valuenow={p.progressPct} aria-valuemax={100} aria-label="Khối lượng đã học">
            <span className={cn('block h-full rounded-full', behind ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${p.progressPct}%` }} />
          </span>
        </div>
        <div>
          <div className="flex justify-between">
            <span>Thời gian đã qua</span>
            <span className="tabular-nums font-semibold text-slate-700">
              {p.expectedPct}% · còn {p.studyDaysLeft}/{p.totalStudyDays} buổi
            </span>
          </div>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-500/15" role="progressbar" aria-valuenow={p.expectedPct} aria-valuemax={100} aria-label="Thời gian đã qua">
            <span className="block h-full rounded-full bg-slate-400" style={{ width: `${p.expectedPct}%` }} />
          </span>
        </div>
      </div>
      <p className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-500">
        <span>
          <b className="block font-display text-base tabular-nums text-slate-900">{hrs(p.remainingMinutes)}</b>giờ còn lại
        </span>
        <span>
          <b className="block font-display text-base tabular-nums text-slate-900">{p.neededPerDay}</b>phút/buổi cần
        </span>
        <span>
          <b className="block font-display text-base tabular-nums text-slate-900">{p.plannedPerDay}</b>phút/buổi nếu chia đều từ đầu
        </span>
      </p>
      {reason && <p className="mt-2 text-[12px] leading-snug text-slate-600">{reason}</p>}
      {/* (1) tốc độ học cá nhân đo từ đề full */}
      {eff && (
        <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
          <Gauge className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" />
          {eff.basis === 'MEASURED' ? (
            <span>
              Tốc độ học của bạn: <b className={cn('tabular-nums', eff.factor > 1.05 ? 'text-emerald-700' : eff.factor < 0.95 ? 'text-amber-700' : 'text-slate-700')}>{eff.factor.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}×</b> mức trung bình (đo từ {eff.tests} đề full, {Math.round(eff.hours)} giờ học, tin cậy {Math.round(eff.confidence * 100)}%) — số giờ cần học đã điều chỉnh theo.
            </span>
          ) : (
            <span>Đang dùng tốc độ học trung bình. Làm thêm đề full (cách nhau ≥ 2 tuần, ≥ 10 giờ học) để hệ thống đo tốc độ riêng của bạn.</span>
          )}
        </p>
      )}
      {/* (4) mốc kiểm tra định kỳ */}
      {cp?.next && (
        <p className={cn('mt-1 flex items-start gap-1.5 text-[11px] leading-snug', cp.due ? 'font-semibold text-amber-800' : 'text-slate-500')}>
          <Flag className="mt-px h-3.5 w-3.5 shrink-0" />
          {cp.due
            ? `Đến hạn ${cp.final ? 'tổng duyệt' : 'kiểm tra'} (mốc ${cp.index}/${cp.total}${cp.overdueDays ? `, trễ ${cp.overdueDays} ngày` : ''}): làm 1 đề full để cập nhật kế hoạch.`
            : `${cp.final ? 'Tổng duyệt' : 'Kiểm tra'} tiếp theo: ${dmy(cp.next)} (mốc ${cp.index}/${cp.total}, mỗi ~${cp.intervalDays} ngày).`}
        </p>
      )}
      {(p.trajectory?.length > 1 || p.status === 'AT_RISK') && (
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 pt-2">
          {p.trajectory?.length > 1 && (
            <button type="button" onClick={() => setChart((v) => !v)} aria-expanded={chart} className="inline-flex items-center gap-1 text-[12px] font-semibold text-indigo-600 hover:text-indigo-800">
              <LineChart className="h-3.5 w-3.5" /> {chart ? 'Ẩn' : 'Xem'} biểu đồ kế hoạch – thực tế
            </button>
          )}
          {p.status === 'AT_RISK' && (
            <Link to="/onboarding/target" className="inline-flex items-center gap-1 text-[12px] font-semibold text-indigo-600 hover:text-indigo-800">
              Điều chỉnh ngày thi / mục tiêu <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      )}
      {chart && p.trajectory?.length > 1 && <TrajectoryChart p={p} />}
    </div>
  );
};

const TaskRow: React.FC<{ t: TodayTask }> = ({ t }) => {
  const [why, setWhy] = useState(false);
  const Icon = KIND_ICON[t.kind];
  return (
    <li className={cn('rounded-xl border p-3 transition-colors', t.done ? 'border-emerald-500/30 bg-emerald-500/5' : t.locked ? 'border-dashed border-slate-200 bg-slate-500/[0.03]' : 'border-slate-200 hover:border-slate-400')}>
      <div className="flex items-start gap-3">
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', t.done ? 'bg-emerald-500 text-white' : t.locked ? 'bg-slate-500/10 text-slate-400' : 'bg-indigo-500/10 text-indigo-600')}>{t.done ? <Check className="h-4 w-4" /> : t.locked ? <Lock className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {t.locked ? (
              <span className="text-sm font-semibold text-slate-400">{t.title}</span>
            ) : (
              <Link to={t.to} className={cn('text-sm font-semibold hover:text-indigo-700', t.done ? 'text-slate-500 line-through decoration-slate-400' : 'text-slate-900')}>
                {t.title}
              </Link>
            )}
            {t.optional && <span className="rounded-full bg-slate-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">tuỳ chọn</span>}
          </div>
          <p className="text-[12px] leading-snug text-slate-500">
            {t.detail} · {t.minutes} phút
            <button type="button" onClick={() => setWhy((v) => !v)} aria-expanded={why} className="ml-1.5 inline-flex items-center gap-0.5 font-medium text-indigo-600 hover:text-indigo-800">
              <Info className="h-3 w-3" /> Vì sao?
            </button>
          </p>
          {why && <p className="mt-1.5 rounded-lg bg-slate-500/5 px-2.5 py-1.5 text-[12px] leading-snug text-slate-600">{t.reason}</p>}
        </div>
        {!t.done && !t.locked && (
          <Link to={t.to} aria-label={`Bắt đầu: ${t.title}`} className="mt-1 shrink-0 text-slate-400 hover:text-slate-900">
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </li>
  );
};

export const TodayPlanCard: React.FC<{ data?: TodayDto; loading?: boolean }> = ({ data, loading }) => {
  const [more, setMore] = useState(false);
  if (loading || !data) return <section className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" aria-busy="true" />;
  const { tasks, extra, doneCount, totalCount, minutesDone, minutesGoal, restDay, week, streak, budget, skills, lastWeek } = data;
  const weekPct = week.goalMinutes ? Math.min(100, Math.round((week.minutes / week.goalMinutes) * 100)) : 0;
  const allDone = totalCount > 0 && doneCount === totalCount;
  const planned = tasks.filter((t) => !t.optional).reduce((a, t) => a + t.minutes, 0);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Kế hoạch hôm nay</h2>
          <p className="text-[12px] text-slate-500">
            {restDay ? 'Hôm nay là ngày nghỉ theo lịch — chỉ cần ôn thẻ đến hạn.' : `Theo thứ tự lộ trình · mục tiêu hôm nay ${minutesGoal} phút · khoảng ${planned} phút`}
          </p>
          {/* Tự cân đối: 7 ngày qua học thiếu thì bù, học vượt thì giảm (backend pace.ts → adaptiveBudget) */}
          {budget?.mode === 'BALANCE' && budget.reason && (
            <p className={cn('mt-1.5 inline-flex items-start gap-1.5 rounded-lg px-2 py-1 text-[12px] leading-snug', budget.delta > 0 ? 'bg-amber-500/10 text-amber-800' : budget.delta < 0 ? 'bg-emerald-500/10 text-emerald-800' : 'bg-sky-500/10 text-sky-800')}>
              {budget.delta > 0 ? <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : budget.delta < 0 ? <TrendingDown className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              <span>
                {budget.delta !== 0 && (
                  <b className="tabular-nums">
                    {budget.base} → {budget.minutes} phút.{' '}
                  </b>
                )}
                {budget.reason}
              </span>
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
            {doneCount}
            <span className="text-base font-semibold text-slate-400">/{totalCount}</span>
          </p>
          <p className="text-[11px] text-slate-500">
            đã học {minutesDone}/{minutesGoal} phút
          </p>
        </div>
      </div>
      <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-slate-500/15" role="progressbar" aria-valuenow={doneCount} aria-valuemax={totalCount} aria-label="Nhiệm vụ đã xong">
        <span className="block h-full rounded-full bg-emerald-500 transition-[width] duration-700" style={{ width: `${totalCount ? (doneCount / totalCount) * 100 : 0}%` }} />
      </span>

      {budget?.mode === 'GOAL' && budget.plan && <GoalTrack p={budget.plan} reason={budget.reason} />}
      {!restDay && skills?.length > 1 && <SkillSplit skills={skills} />}
      {/* (5) báo cáo tuần trước */}
      {lastWeek && (
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          Tuần trước ({dm(lastWeek.from)}–{dm(lastWeek.to)}): <b className={cn('tabular-nums', lastWeek.pct >= 100 ? 'text-emerald-700' : lastWeek.pct >= 85 ? 'text-slate-700' : 'text-amber-700')}>{lastWeek.pct}%</b> kế hoạch · {lastWeek.effective}/{lastWeek.planned} phút hiệu quả ({lastWeek.actual} phút thực) · {lastWeek.activeDays}/{lastWeek.studyDays} buổi
        </p>
      )}
      {/* chưa có mục tiêu / thiếu ngày thi → chưa lập được kế hoạch về đích */}
      {(!budget || budget.missing?.length) && (
        <Link to="/onboarding/goal" className="mt-3 flex items-start gap-2.5 rounded-xl border border-dashed border-indigo-400/60 bg-indigo-500/5 px-3 py-2.5 text-[12px] text-slate-700 hover:border-indigo-500">
          <Target className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <span className="min-w-0 flex-1">
            <b className="text-slate-900">{!budget ? 'Đặt mục tiêu để có kế hoạch về đích' : 'Chọn ngày thi để kế hoạch bám theo mục tiêu'}</b>
            <span className="block text-slate-500">
              {!budget
                ? 'Chọn kỳ thi, điểm mục tiêu và ngày thi — hệ thống chia khối lượng học cho từng buổi, mỗi ngày tự bù khi bạn học thiếu và giảm khi học vượt.'
                : 'Có ngày thi, hệ thống tính số giờ cần học và chia đều cho các buổi còn lại, cập nhật lại mỗi ngày theo thời gian học thật.'}
            </span>
          </span>
          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        </Link>
      )}

      {/* Mục tiêu tuần + chuỗi ngày học */}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-500/5 px-3 py-2">
          <div className="flex items-baseline justify-between text-[12px]">
            <span className="font-semibold text-slate-700">Tuần này</span>
            <span className="tabular-nums text-slate-500">
              <b className="text-slate-900">{week.minutes}</b>/{week.goalMinutes} phút · {week.activeDays}/{week.goalDays} ngày
            </span>
          </div>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-500/15" role="progressbar" aria-valuenow={weekPct} aria-valuemax={100} aria-label="Mục tiêu tuần">
            <span className={cn('block h-full rounded-full', weekPct >= 100 ? 'bg-emerald-500' : 'bg-indigo-500')} style={{ width: `${weekPct}%` }} />
          </span>
        </div>
        <div className={cn('flex items-center gap-2 rounded-xl px-3 py-2 text-[12px]', streak.atRisk ? 'bg-amber-500/10 text-amber-800' : 'bg-slate-500/5 text-slate-600')}>
          <Flame className={cn('h-4 w-4 shrink-0', streak.current ? 'fill-orange-500 text-orange-500' : 'text-slate-400')} />
          <span className="min-w-0 flex-1">
            {streak.current ? (
              <>
                Chuỗi <b className="text-slate-900">{streak.current} ngày</b>
                {streak.atRisk ? ' — học hôm nay để giữ chuỗi' : ''}
              </>
            ) : (
              'Học hôm nay để bắt đầu chuỗi mới'
            )}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 tabular-nums" title="Lượt bảo vệ chuỗi: lỡ 1 ngày vẫn giữ chuỗi. Mỗi 7 ngày liên tiếp được tặng 1 lượt, tối đa 2.">
            <Shield className={cn('h-3.5 w-3.5', streak.freezes ? 'fill-sky-400 text-sky-500' : 'text-slate-400')} />
            {streak.freezes}/2
          </span>
        </div>
      </div>

      {allDone && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-700">
          <Check className="h-4 w-4" /> Xong kế hoạch hôm nay. {extra.length ? 'Còn thời gian thì làm thêm bên dưới.' : 'Nghỉ ngơi để não ghi nhớ nhé.'}
        </p>
      )}
      {tasks.length === 0 ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
          <Coffee className="h-4 w-4" /> Không có việc đến hạn. Bắt đầu một bài luyện ngắn hoặc học tiếp lộ trình.
        </p>
      ) : (
        <ol className="mt-4 space-y-2">
          {tasks.map((t) => (
            <TaskRow key={t.id} t={t} />
          ))}
        </ol>
      )}
      {extra.length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="inline-flex items-center gap-1 text-[13px] font-semibold text-slate-600 hover:text-slate-900">
            <ChevronDown className={cn('h-4 w-4 transition-transform', more && 'rotate-180')} /> Nếu còn thời gian ({extra.length})
          </button>
          {more && (
            <ol className="mt-2 space-y-2">
              {extra.map((t) => (
                <TaskRow key={t.id} t={t} />
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
};

const STATUS: Record<PaceStatus, { label: string; cls: string }> = {
  NO_GOAL: { label: 'Chưa đặt mục tiêu', cls: 'bg-slate-500/10 text-slate-600' },
  NO_DATA: { label: 'Chưa có điểm', cls: 'bg-slate-500/10 text-slate-600' },
  NO_DATE: { label: 'Chưa đặt ngày thi', cls: 'bg-slate-500/10 text-slate-600' },
  REACHED: { label: 'Đã đạt mục tiêu', cls: 'bg-emerald-500/15 text-emerald-700' },
  ON_TRACK: { label: 'Đúng tiến độ', cls: 'bg-emerald-500/15 text-emerald-700' },
  BEHIND: { label: 'Hơi chậm', cls: 'bg-amber-500/15 text-amber-700' },
  AT_RISK: { label: 'Có nguy cơ trễ', cls: 'bg-rose-500/15 text-rose-700' },
};

const fmt = (exam: TodayPace['exam'], x: number) => (exam === 'VSTEP' ? x.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : String(Math.round(x)));
const dmy = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

export const GoalPaceCard: React.FC<{ pace?: TodayPace }> = ({ pace: p }) => {
  if (!p) return null;
  const st = STATUS[p.status];
  const max = p.exam === 'TOEIC' ? 990 : 10;
  const Row: React.FC<{ k: string; v: React.ReactNode }> = ({ k, v }) => (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-[13px]">
      <dt className="text-slate-500">{k}</dt>
      <dd className="text-right font-semibold tabular-nums text-slate-900">{v}</dd>
    </div>
  );
  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-slate-900">Tiến độ tới mục tiêu</h2>
        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', st.cls)}>{st.label}</span>
      </div>

      {p.status === 'NO_GOAL' ? (
        <div className="mt-3 space-y-3 text-sm text-slate-600">
          <p>Đặt điểm mục tiêu và ngày thi để hệ thống tính bạn cần tăng bao nhiêu mỗi tuần và có kịp không.</p>
          <Link to="/onboarding/goal" className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:gap-2 transition-all">
            Đặt mục tiêu <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-end gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500" title={p.currentSource === 'ESTIMATED' ? 'Trình độ xuất phát + số giờ học hiệu quả từ khi đặt mục tiêu — làm 1 đề full để có điểm thật' : undefined}>
                {p.currentSource === 'FULL' ? 'Đề full gần nhất' : p.currentSource === 'ESTIMATED' ? 'Ước theo giờ học' : 'Dự đoán hiện tại'}
              </p>
              <p className="font-display text-4xl font-extrabold leading-none tabular-nums text-slate-900">{p.current === null ? '—' : fmt(p.exam, p.current)}</p>
            </div>
            <ArrowRight className="mb-1 h-5 w-5 text-slate-400" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Mục tiêu {p.exam}</p>
              <p className="font-display text-4xl font-extrabold leading-none tabular-nums text-indigo-700">{p.target === null ? '—' : fmt(p.exam, p.target)}</p>
            </div>
          </div>
          {p.target !== null && (
            <span className="relative mt-3 block h-2 rounded-full bg-slate-500/15" aria-hidden>
              {p.projected !== null && p.status !== 'REACHED' && <span className="absolute inset-y-0 left-0 rounded-full bg-indigo-500/30" style={{ width: `${Math.min(100, (p.projected / max) * 100)}%` }} />}
              <span className="absolute inset-y-0 left-0 rounded-full bg-indigo-500" style={{ width: `${Math.min(100, ((p.current ?? 0) / max) * 100)}%` }} />
              <span className="absolute -top-1 h-4 w-0.5 bg-slate-900" style={{ left: `${(p.target / max) * 100}%` }} title="Mục tiêu" />
            </span>
          )}

          <dl className="mt-3 divide-y divide-slate-200">
            {p.daysLeft !== null && <Row k="Ngày thi" v={`${dmy(p.targetDate!)} · còn ${p.daysLeft} ngày`} />}
            {p.gap !== null && p.gap > 0 && <Row k="Còn thiếu" v={`${fmt(p.exam, p.gap)} điểm`} />}
            {p.needPerWeek !== null && <Row k="Cần tăng" v={`+${fmt(p.exam, p.needPerWeek)} điểm/tuần`} />}
            {p.ratePerWeek !== null && (
              <Row
                k={p.rateSource === 'HISTORY' ? 'Tốc độ theo các đề full' : p.basis === 'PLAN' ? 'Tốc độ nếu giữ nhịp học hiện tại' : 'Tốc độ ước theo giờ học'}
                v={
                  <span className={cn('inline-flex items-center gap-1', p.ratePerWeek < 0 ? 'text-rose-600' : '')}>
                    {p.ratePerWeek < 0 ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
                    {p.ratePerWeek >= 0 ? '+' : ''}
                    {fmt(p.exam, p.ratePerWeek)}/tuần
                  </span>
                }
              />
            )}
            {p.projected !== null && <Row k="Dự kiến tới ngày thi" v={fmt(p.exam, p.projected)} />}
            {p.basis === 'PLAN' && p.minutesPerDayNeeded ? <Row k="Cần học để kịp" v={`${p.minutesPerDayNeeded} phút/buổi`} /> : null}
            {p.basis === 'PLAN' && p.currentSource !== 'FULL' && p.predicted != null && <Row k="Dự đoán từ bài luyện" v={<span className="font-medium text-slate-500">{fmt(p.exam, p.predicted)}</span>} />}
          </dl>

          {p.history.length > 1 && <Sparkline data={p.history.map((h) => h.score)} width={320} height={48} tone="indigo" className="mt-3 w-full [&>svg]:w-full" />}

          <p className="mt-3 rounded-xl bg-slate-500/5 px-3 py-2 text-[12px] leading-snug text-slate-600">
            <CalendarClock className="mr-1 inline h-3.5 w-3.5 -translate-y-px text-slate-500" />
            {p.status === 'NO_DATA' && 'Làm 1 đề full hoặc vài lượt luyện Nghe / Đọc để có điểm hiện tại.'}
            {p.status === 'NO_DATE' && 'Đặt ngày thi để biết cần tăng bao nhiêu mỗi tuần.'}
            {p.status === 'REACHED' && 'Bạn đã chạm mục tiêu — giữ phong độ bằng 1 đề full mỗi 2 tuần, hoặc nâng mục tiêu.'}
            {p.status === 'ON_TRACK' && 'Giữ nhịp học hiện tại là kịp. Làm đề full định kỳ để dự phóng chính xác hơn.'}
            {(p.status === 'BEHIND' || p.status === 'AT_RISK') &&
              (p.minutesPerDayNeeded !== null
                ? p.basis === 'PLAN'
                  ? `Theo kế hoạch về đích, cần ${p.minutesPerDayNeeded} phút mỗi buổi học tới ngày thi — Kế hoạch hôm nay đã tự tăng thời lượng; tập trung phần yếu nhất, hoặc cân nhắc lùi ngày thi.`
                  : `Theo ước tính, cần khoảng ${p.minutesPerDayNeeded} phút/ngày tới ngày thi — tăng thời lượng, tập trung phần yếu nhất, hoặc cân nhắc lùi ngày thi.`
                : 'Tập trung vào phần yếu nhất và tăng thời lượng học mỗi ngày.')}
          </p>
          {p.rateSource === 'HOURS' && (
            <p className="mt-1.5 text-[11px] text-slate-400">
              {p.basis === 'PLAN'
                ? 'Cùng số liệu với Kế hoạch về đích: số giờ cần theo dải điểm (điểm càng cao càng cần nhiều giờ), điều chỉnh theo tốc độ học riêng của bạn. Có từ 2 đề full cách nhau ≥ 1 tuần sẽ tính theo tiến bộ thật.'
                : 'Ước tính: TOEIC ≈ 1 điểm / giờ học, VSTEP ≈ 0,5 điểm / 50 giờ. Có từ 2 đề full cách nhau ≥ 1 tuần sẽ tính theo tiến bộ thật.'}
            </p>
          )}
          {(p.status === 'NO_DATE' || p.status === 'NO_DATA') && (
            <Link to={p.status === 'NO_DATE' ? '/onboarding/goal' : `/app/mock-tests?exam=${p.exam}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:gap-2 transition-all">
              {p.status === 'NO_DATE' ? 'Đặt ngày thi' : 'Làm đề thi thử'} <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </>
      )}
    </section>
  );
};
