/**
 * Kế hoạch hôm nay (danh sách nhiệm vụ tự sinh, có trạng thái đã xong) + Tiến độ tới mục tiêu (dự phóng điểm tới ngày thi).
 * Dữ liệu: GET /learner/today (backend today.ts + pace.ts). Dùng ở trang Tổng quan và Lộ trình.
 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, Check, ChevronDown, Coffee, FileText, Flame, Info, ListChecks, Map as MapIcon, RotateCcw, Shield, Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { GoalPlanDto, GoalPlanStatus, PaceStatus, TodayDto, TodayPace, TodayTask, TodayTaskKind } from '@/shared/api/learner';
import { Sparkline } from '@/shared/components/ui';
import { cn } from '@/shared/utils';

const KIND_ICON: Record<TodayTaskKind, React.ElementType> = { REVIEW: RotateCcw, SESSION: BookOpen, WEAK: Target, MISTAKES: ListChecks, PATH: MapIcon, TEST: FileText };

const PLAN_TONE: Record<GoalPlanStatus, { label: string; cls: string }> = {
  REACHED: { label: 'Đã đạt mục tiêu', cls: 'bg-emerald-500/10 text-emerald-700' },
  AHEAD: { label: 'Vượt tiến độ', cls: 'bg-emerald-500/10 text-emerald-700' },
  ON_TRACK: { label: 'Đúng tiến độ', cls: 'bg-sky-500/10 text-sky-700' },
  CATCH_UP: { label: 'Cần bù', cls: 'bg-amber-500/10 text-amber-800' },
  AT_RISK: { label: 'Khó kịp', cls: 'bg-rose-500/10 text-rose-700' },
  PASSED: { label: 'Đã qua ngày thi', cls: 'bg-slate-500/10 text-slate-600' },
};
const hrs = (m: number) => (m >= 600 ? Math.round(m / 60) : Math.round(m / 6) / 10);

/** Kế hoạch về đích: khối lượng đã học so với thời gian đã trôi qua tới ngày thi (backend goal-plan.ts) */
const GoalTrack: React.FC<{ p: GoalPlanDto; reason: string | null }> = ({ p, reason }) => {
  const tone = PLAN_TONE[p.status];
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
          <b className="block font-display text-base tabular-nums text-slate-900">{p.plannedPerDay}</b>phút/buổi theo kế hoạch
        </span>
      </p>
      {reason && <p className="mt-2 text-[12px] leading-snug text-slate-600">{reason}</p>}
      {p.status === 'AT_RISK' && (
        <Link to="/onboarding/target" className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-indigo-600 hover:text-indigo-800">
          Điều chỉnh ngày thi / mục tiêu <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
};

const TaskRow: React.FC<{ t: TodayTask }> = ({ t }) => {
  const [why, setWhy] = useState(false);
  const Icon = KIND_ICON[t.kind];
  return (
    <li className={cn('rounded-xl border p-3 transition-colors', t.done ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-slate-200 hover:border-slate-400')}>
      <div className="flex items-start gap-3">
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', t.done ? 'bg-emerald-500 text-white' : 'bg-indigo-500/10 text-indigo-600')}>{t.done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link to={t.to} className={cn('text-sm font-semibold hover:text-indigo-700', t.done ? 'text-slate-500 line-through decoration-slate-400' : 'text-slate-900')}>
              {t.title}
            </Link>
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
        {!t.done && (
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
  const { tasks, extra, doneCount, totalCount, minutesDone, minutesGoal, restDay, week, streak, budget } = data;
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
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{p.currentSource === 'FULL' ? 'Đề full gần nhất' : 'Dự đoán hiện tại'}</p>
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
                k={p.rateSource === 'HISTORY' ? 'Tốc độ theo các đề full' : 'Tốc độ ước theo giờ học'}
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
          </dl>

          {p.history.length > 1 && <Sparkline data={p.history.map((h) => h.score)} width={320} height={48} tone="indigo" className="mt-3 w-full [&>svg]:w-full" />}

          <p className="mt-3 rounded-xl bg-slate-500/5 px-3 py-2 text-[12px] leading-snug text-slate-600">
            <CalendarClock className="mr-1 inline h-3.5 w-3.5 -translate-y-px text-slate-500" />
            {p.status === 'NO_DATA' && 'Làm 1 đề full hoặc vài lượt luyện Nghe / Đọc để có điểm hiện tại.'}
            {p.status === 'NO_DATE' && 'Đặt ngày thi để biết cần tăng bao nhiêu mỗi tuần.'}
            {p.status === 'REACHED' && 'Bạn đã chạm mục tiêu — giữ phong độ bằng 1 đề full mỗi 2 tuần, hoặc nâng mục tiêu.'}
            {p.status === 'ON_TRACK' && 'Giữ nhịp học hiện tại là kịp. Làm đề full định kỳ để dự phóng chính xác hơn.'}
            {(p.status === 'BEHIND' || p.status === 'AT_RISK') &&
              (p.minutesPerDayNeeded !== null ? `Theo ước tính, cần khoảng ${p.minutesPerDayNeeded} phút/ngày tới ngày thi — tăng thời lượng, tập trung phần yếu nhất, hoặc cân nhắc lùi ngày thi.` : 'Tập trung vào phần yếu nhất và tăng thời lượng học mỗi ngày.')}
          </p>
          {p.rateSource === 'HOURS' && <p className="mt-1.5 text-[11px] text-slate-400">Ước tính: TOEIC ≈ 1 điểm / giờ học, VSTEP ≈ 0,5 điểm / 50 giờ. Có từ 2 đề full cách nhau ≥ 1 tuần sẽ tính theo tiến bộ thật.</p>}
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
