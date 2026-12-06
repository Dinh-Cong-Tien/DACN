import React, { useEffect, useMemo, useRef } from 'react';
import { fireConfetti } from '@/shared/components/motion/confetti';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, CheckCircle2, Lock, Play, PartyPopper } from 'lucide-react';
import { useDocumentTitle, useLocalStorage } from '@/shared/hooks';
import { Badge, Button, Card, RingProgress, RadarChart, ProgressBar } from '@/shared/components/ui';
import { CountUp } from '@/shared/components/motion';
import { Img, PHOTOS } from '@/shared/components/media/Img';
import { useQuery } from '@tanstack/react-query';
import { placementApi, useSaveGoal } from '@/shared/api/learner';
import { authApi } from '@/shared/api/auth';
import { errorMessage } from '@/shared/api/client';
import { useAuthStore } from '@/shared/stores/authStore';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';
import { DEFAULT_ONBOARDING, OnboardingState } from './GoalPage';

const CONFETTI = ['bg-indigo-500', 'bg-amber-300', 'bg-violet-500', 'bg-sky-400', 'bg-emerald-400', 'bg-amber-400', 'bg-violet-400', 'bg-indigo-300'];

export const PlacementResultPage: React.FC = () => {
  useDocumentTitle('Kết quả xếp lớp');
  const navigate = useNavigate();
  const [state] = useLocalStorage<OnboardingState>('orbi-onboarding', DEFAULT_ONBOARDING);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);
  const updateUser = useAuthStore((s) => s.updateUser);

  // Kết quả do máy chủ chấm (bài thích ứng 2 chặng) — không đọc điểm từ localStorage
  const { data: placement, isLoading, error } = useQuery({ queryKey: ['placement', 'latest', state.examType], queryFn: () => placementApi.latest(state.examType) });
  const result = { correct: placement?.correct ?? 0, total: placement?.total ?? 0 };
  /** % đúng của các phần thuộc một kỹ năng; null = bài xếp lớp không có câu của kỹ năng đó */
  const accOf = (ids: string[]): number | null => {
    const rs = (placement?.parts ?? []).filter((r) => ids.includes(r.part));
    const t = rs.reduce((a, r) => a + r.total, 0);
    return t ? Math.round((rs.reduce((a, r) => a + r.correct, 0) / t) * 100) : null;
  };
  // Bản đồ năng lực: chỉ các kỹ năng bài xếp lớp thực sự có câu hỏi
  const RADAR_SKILLS = useMemo(
    () =>
      [
        { label: 'Nghe', value: accOf(['PART_1', 'PART_2', 'PART_3', 'PART_4', 'VSTEP_LISTENING']) },
        { label: 'Đọc hiểu', value: accOf(['PART_6', 'PART_7', 'VSTEP_READING']) },
        { label: 'Ngữ pháp', value: accOf(['PART_5']) },
      ].filter((s): s is { label: string; value: number } => s.value !== null),
    [placement] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const weakest = RADAR_SKILLS.length > 1 ? [...RADAR_SKILLS].sort((a, b) => a.value - b.value)[0] : null;

  const pct = result.total ? Math.round((result.correct / result.total) * 100) : 0;
  React.useEffect(() => {
    if (placement) fireConfetti({ count: 90 });
  }, [placement]);
  const isVstep = state.examType === 'VSTEP';
  // Điểm ước lượng IRT (θ → bảng quy đổi) + khoảng tin cậy 95% do máy chủ tính
  const estimated = placement ? placement.score : null;
  const level = placement?.level ?? (isVstep ? 'dưới B1' : '');
  const target = state.targetScore || (isVstep ? 'B2' : '750');

  // Lưu mục tiêu + lịch học lên máy chủ → hệ thống sinh lộ trình 3 chặng (luồng #2)
  const saveGoal = useSaveGoal();
  const saved = useRef(false);
  useEffect(() => {
    if (saved.current || !placement) return; // chờ kết quả máy chủ
    saved.current = true;
    const DAY_NO: Record<string, number> = { T2: 1, T3: 2, T4: 3, T5: 4, T6: 5, T7: 6, CN: 7 };
    saveGoal.mutate(
      {
        examType: state.examType,
        currentLevel: isVstep ? level : String(estimated),
        targetScore: isVstep ? null : Math.min(990, parseInt(String(target), 10) || 750),
        targetLevel: isVstep ? String(target) : null,
        targetDate: state.examDate || null,
        studyDays: state.days.map((d) => DAY_NO[d]).filter(Boolean),
        minutesPerDay: Math.min(480, Math.max(10, state.minutesPerDay)),
        placementAttemptId: placement.attemptId,
      } as Parameters<typeof saveGoal.mutate>[0],
      { onError: (e) => toast.error('Chưa lưu được mục tiêu', errorMessage(e)) }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement]);
  const LEARNING_PATH = saveGoal.data?.path?.milestones ?? [];

  const start = () => {
    completeOnboarding();
    authApi.me().then(updateUser).catch(() => updateUser({ target: { examType: state.examType, score: String(target), examDate: state.examDate || undefined } }));
    toast.success('Lộ trình đã sẵn sàng!', 'Chúc bạn học tập hiệu quả cùng OrbiLingo.');
    navigate('/');
  };

  if (!placement)
    return (
      <Card hard className="max-w-xl mx-auto text-center space-y-4">
        <p className="font-display text-xl font-extrabold text-slate-900">{isLoading ? 'Đang tải kết quả…' : 'Chưa có kết quả bài xếp lớp'}</p>
        {!isLoading && (
          <>
            <p className="text-sm text-slate-600">{error ? errorMessage(error) : 'Bạn cần hoàn thành bài xếp lớp để hệ thống ước lượng trình độ và sinh lộ trình.'}</p>
            <Button onClick={() => navigate('/onboarding/placement-test')}>Làm bài xếp lớp</Button>
          </>
        )}
      </Card>
    );

  return (
    <div className="space-y-5 relative">
      <div aria-hidden className="pointer-events-none absolute -top-10 inset-x-0 h-40 overflow-hidden">
        {CONFETTI.map((c, i) => (
          <span key={i} className={cn('absolute w-3 h-3 rounded-sm border border-slate-900 animate-float', c)} style={{ left: `${8 + i * 12}%`, top: `${(i % 3) * 20}px`, animationDelay: `${i * 150}ms`, transform: `rotate(${i * 37}deg)` }} />
        ))}
      </div>

      <Card hard padding="none" className="animate-scale-in relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px]">
          <div className="p-6 md:p-10 grid grid-cols-1 md:grid-cols-[auto_1fr] gap-8 items-center">
            <div className="flex flex-col items-center">
              <RingProgress value={pct} size={170} stroke={14} tone={pct >= 70 ? 'emerald' : pct >= 40 ? 'indigo' : 'amber'}>
                <div className="text-center">
                  <p className="font-display text-3xl font-extrabold text-slate-900">
                    {result.correct}/{result.total}
                  </p>
                  <p className="text-[10px] font-extrabold uppercase text-slate-500">câu đúng</p>
                </div>
              </RingProgress>
              <span className="sticker tilt-2 -mt-3 !bg-amber-300">
                <PartyPopper className="w-3.5 h-3.5" /> Hoàn thành
              </span>
            </div>
            <div className="space-y-3">
              <span className="sticker tilt-3">Bước 6 / 6</span>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Năng lực <span className="mark">ước lượng</span> của bạn
              </h1>
              <div className="flex items-end gap-3">
                <p className="font-display text-6xl font-extrabold text-indigo-600 leading-none">
                  {estimated === null ? '…' : <CountUp value={isVstep ? Math.round(estimated * 10) : estimated} format={(n) => (isVstep ? (n / 10).toFixed(1) : String(n))} />}
                </p>
                <div className="pb-1">
                  <p className="text-sm font-bold text-slate-700">{isVstep ? 'điểm VSTEP' : 'điểm TOEIC'}</p>
                  {level && (
                    <Badge tone="emerald" size="xs">
                      Tương đương CEFR {level}
                    </Badge>
                  )}
                </div>
              </div>
              {placement && (
                <p className="text-xs font-bold text-slate-500">
                  Khoảng tin cậy 95%: {placement.scoreLow} – {placement.scoreHigh} · bài thích ứng {placement.total} câu, máy chủ chấm
                </p>
              )}
              <p className="text-sm text-slate-600 leading-relaxed">
                Mục tiêu của bạn: <b className="text-slate-900">{isVstep ? `VSTEP ${target}` : `TOEIC ${target}`}</b>. Lịch học: {state.minutesPerDay} phút/ngày, {state.days.length} ngày/tuần. Lộ trình 3 chặng bên dưới được tạo theo kết quả bài xếp lớp của bạn.
              </p>
            </div>
          </div>
          <div className="relative min-h-[220px] bg-amber-300 border-t-2 lg:border-t-0 lg:border-l-2 border-slate-900">
            <Img src={PHOTOS.graduation} alt="Chúc mừng" wrapperClass="absolute inset-0" fallbackClass="bg-amber-300" />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5">
        <Card hard tone="sky" className="flex flex-col items-center animate-fade-up" style={{ animationDelay: '120ms' }}>
          <p className="font-display font-bold text-slate-900 text-sm self-start mb-1">Bản đồ năng lực</p>
          {RADAR_SKILLS.length >= 3 ? <RadarChart data={RADAR_SKILLS} size={230} /> : (
            <ul className="w-full space-y-2 py-2">
              {RADAR_SKILLS.map((s) => (
                <li key={s.label}>
                  <p className="flex justify-between text-xs font-bold text-slate-700"><span>{s.label}</span><span>{s.value}%</span></p>
                  <ProgressBar value={s.value} size="xs" animate={false} />
                </li>
              ))}
            </ul>
          )}
          {weakest && <p className="text-[11px] text-slate-700 font-bold -mt-2">Cần cải thiện nhất: {weakest.label} ({weakest.value}%)</p>}
        </Card>
        <Card hard className="animate-fade-up" style={{ animationDelay: '200ms' }}>
          <div className="flex items-center gap-2 mb-4">
            <span className="w-9 h-9 rounded-xl bg-indigo-600 border-2 border-slate-900 text-white flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </span>
            <p className="font-display font-bold text-slate-900">Lộ trình đề xuất 3 chặng</p>
          </div>
          <div className="space-y-3">
            {LEARNING_PATH.map((m, i) => (
              <div key={m.id} className={cn('flex items-start gap-3 p-3 rounded-2xl border-2 transition animate-fade-up', i === 0 ? 'border-slate-900 bg-amber-50' : 'border-slate-200 hover:border-slate-900')} style={{ animationDelay: `${250 + i * 80}ms` }}>
                <span className={cn('w-10 h-10 rounded-xl border-2 border-slate-900 flex items-center justify-center shrink-0 font-display font-extrabold', i === 0 ? 'bg-indigo-600 text-white' : i === 2 ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-900')}>{i === 0 ? <Play className="w-4 h-4" /> : i === 2 ? <Lock className="w-4 h-4" /> : `0${m.phase}`}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{m.title}</p>
                    <span className="text-[11px] font-bold text-slate-500">{m.weeks}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{m.description}</p>
                  <ProgressBar value={m.progress} size="xs" className="mt-2" animate={false} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card hard tone="ink" className="animate-fade-up" style={{ animationDelay: '300ms' }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="font-display text-xl font-extrabold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-amber-300" /> Mọi thứ đã sẵn sàng
            </p>
            <p className="text-sm text-slate-300 mt-1">{LEARNING_PATH[0]?.items[0] ? `Bài đầu tiên: ${LEARNING_PATH[0].items[0].title} (${LEARNING_PATH[0].items[0].durationMin} phút).` : 'Lộ trình đang được tạo.'} Bắt đầu ngay hôm nay để giữ chuỗi chuyên cần!</p>
          </div>
          <Button size="xl" variant="gradient" rightIcon={<ArrowRight className="w-5 h-5" />} onClick={start}>
            Bắt đầu học
          </Button>
        </div>
      </Card>
    </div>
  );
};
