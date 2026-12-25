import React, { useEffect, useMemo, useRef } from 'react';
import { fireConfetti } from '@/shared/components/motion/confetti';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, CheckCircle2, Lock, Play, PartyPopper } from 'lucide-react';
import { useDocumentTitle, useLocalStorage } from '@/shared/hooks';
import { Badge, Button, Card, RingProgress, RadarChart, ProgressBar } from '@/shared/components/ui';
import { CountUp } from '@/shared/components/motion';
import { Img, PHOTOS } from '@/shared/components/media/Img';
import { useSaveGoal } from '@/shared/api/learner';
import { authApi } from '@/shared/api/auth';
import { ApiError, errorMessage } from '@/shared/api/client';
import { useAuthStore } from '@/shared/stores/authStore';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';
import { DEFAULT_ONBOARDING, OnboardingState } from './GoalPage';

const CONFETTI = ['bg-indigo-500', 'bg-amber-300', 'bg-violet-500', 'bg-sky-400', 'bg-emerald-400', 'bg-amber-400', 'bg-violet-400', 'bg-indigo-300'];

export const PlacementResultPage: React.FC = () => {
  useDocumentTitle('Lộ trình của bạn');
  const navigate = useNavigate();
  const [state] = useLocalStorage<OnboardingState>('orbi-onboarding', DEFAULT_ONBOARDING);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);
  const updateUser = useAuthStore((s) => s.updateUser);
  const isVstep = state.examType === 'VSTEP';
  const target = state.targetScore || (isVstep ? 'B2' : '750');
  const sk = (k: string) => Math.min(5, Math.max(1, Math.round(state.skills[k] ?? 3)));

  // Bản đồ năng lực theo tự đánh giá (1–5 → %)
  const RADAR_SKILLS = useMemo(
    () => [
      { label: 'Nghe', value: sk('Listening') * 20 },
      { label: 'Đọc', value: sk('Reading') * 20 },
      { label: 'Viết', value: sk('Writing') * 20 },
      { label: 'Nói', value: sk('Speaking') * 20 },
    ],
    [state.skills] // eslint-disable-line react-hooks/exhaustive-deps
  );
  // TOEIC (Nghe + Đọc) chỉ xét 2 kỹ năng thi; VSTEP xét đủ 4
  const weakest = [...RADAR_SKILLS].filter((s) => isVstep || s.label === 'Nghe' || s.label === 'Đọc').sort((a, b) => a.value - b.value)[0];
  const pct = Math.round(RADAR_SKILLS.reduce((a, s) => a + s.value, 0) / RADAR_SKILLS.length);

  // Lưu mục tiêu + lịch học + tự đánh giá → máy chủ ước trình độ và sinh lộ trình 3 chặng (phần yếu luyện trước)
  const saveGoal = useSaveGoal();
  const saved = useRef(false);
  // Vừa làm bài đầu vào (PlacementTestPage lưu attemptId) → máy chủ lấy điểm bài làm thật làm mức xuất phát, không theo tự đánh giá
  const placementId = useMemo(() => {
    try {
      return (JSON.parse(localStorage.getItem('orbi-placement') ?? 'null') as { attemptId?: string } | null)?.attemptId;
    } catch {
      return undefined;
    }
  }, []);
  const save = (withPlacement = !!placementId) => {
    const DAY_NO: Record<string, number> = { T2: 1, T3: 2, T4: 3, T5: 4, T6: 5, T7: 6, CN: 7 };
    saveGoal.mutate(
      {
        examType: state.examType,
        targetScore: isVstep ? null : Math.min(990, parseInt(String(target), 10) || 750),
        targetLevel: isVstep ? String(target) : null,
        targetDate: state.examDate || null,
        studyDays: state.days.map((d) => DAY_NO[d]).filter(Boolean),
        minutesPerDay: Math.min(480, Math.max(10, state.minutesPerDay)),
        selfAssessment: { Listening: sk('Listening'), Reading: sk('Reading'), Writing: sk('Writing'), Speaking: sk('Speaking') },
        ...(withPlacement ? { placementAttemptId: placementId } : {}),
      } as Parameters<typeof saveGoal.mutate>[0],
      {
        onError: (e) => {
          // bài đầu vào khác kỳ thi / không còn → dùng tự đánh giá
          if (withPlacement && e instanceof ApiError && e.status === 404) {
            localStorage.removeItem('orbi-placement');
            return save(false);
          }
          toast.error('Chưa lưu được mục tiêu', errorMessage(e));
        },
      }
    );
  };
  useEffect(() => {
    if (saved.current) return;
    saved.current = true;
    save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (saveGoal.isSuccess) fireConfetti({ count: 90 });
  }, [saveGoal.isSuccess]);
  const LEARNING_PATH = saveGoal.data?.path?.milestones ?? [];
  // kế hoạch về đích: tổng giờ cần + phút/buổi cần để kịp ngày thi (máy chủ tính)
  const plan = saveGoal.data?.plan ?? null;
  const dmy = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
  // trình độ ước lượng do máy chủ tính từ tự đánh giá
  const level = saveGoal.data?.goal.currentLevel ?? null;
  const estimated = !isVstep && level ? parseInt(level, 10) : null;
  const fromPlacement = saveGoal.isSuccess && !!(saveGoal.variables as { placementAttemptId?: string } | undefined)?.placementAttemptId;

  const start = () => {
    completeOnboarding();
    authApi.me().then(updateUser).catch(() => updateUser({ target: { examType: state.examType, score: String(target), examDate: state.examDate || undefined } }));
    toast.success('Lộ trình đã sẵn sàng!', 'Chúc bạn học tập hiệu quả cùng OrbiLingo.');
    // vào thẳng bài đầu tiên của lộ trình (đúng như lời mời "Bài đầu tiên: …"); chưa có thì mở trang lộ trình
    navigate(LEARNING_PATH[0]?.items[0]?.link || '/app/learning-path');
  };

  if (!saveGoal.isSuccess)
    return (
      <Card hard className="max-w-xl mx-auto text-center space-y-4">
        <p className="font-display text-xl font-extrabold text-slate-900">{saveGoal.isError ? 'Chưa tạo được lộ trình' : 'Đang tạo lộ trình cho bạn…'}</p>
        {saveGoal.isError && (
          <>
            <p className="text-sm text-slate-600">{errorMessage(saveGoal.error)}</p>
            <div className="flex justify-center gap-2">
              <Button variant="ghost" onClick={() => navigate('/onboarding/skills')}>Quay lại</Button>
              <Button onClick={() => save()}>Thử lại</Button>
            </div>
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
                  <p className="font-display text-3xl font-extrabold text-slate-900">{pct}%</p>
                  <p className="text-[10px] font-extrabold uppercase text-slate-500">tự đánh giá</p>
                </div>
              </RingProgress>
              <span className="sticker tilt-2 -mt-3 !bg-amber-300">
                <PartyPopper className="w-3.5 h-3.5" /> Hoàn thành
              </span>
            </div>
            <div className="space-y-3">
              <span className="sticker tilt-3">Bước 5 / 5</span>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Năng lực <span className="mark">ước lượng</span> của bạn
              </h1>
              <div className="flex items-end gap-3">
                <p className="font-display text-6xl font-extrabold text-indigo-600 leading-none">
                  {isVstep ? level ?? '…' : estimated === null ? '…' : <CountUp value={estimated} />}
                </p>
                <div className="pb-1">
                  <p className="text-sm font-bold text-slate-700">{isVstep ? 'bậc VSTEP (ước lượng)' : 'điểm TOEIC (ước lượng)'}</p>
                  <Badge tone="indigo" size="xs">
                    {fromPlacement ? 'Theo bài kiểm tra đầu vào' : 'Theo tự đánh giá'}
                  </Badge>
                </div>
              </div>
              <p className="text-xs font-bold text-slate-500">Mức xuất phát tạm tính — hệ thống cập nhật theo kết quả luyện tập và đề thi thử thật của bạn.</p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Mục tiêu của bạn: <b className="text-slate-900">{isVstep ? `VSTEP ${target}` : `TOEIC ${target}`}</b>. Lịch học: {state.minutesPerDay} phút/ngày, {state.days.length} ngày/tuần. Lộ trình 3 chặng bên dưới ưu tiên phần {fromPlacement ? 'bài đầu vào cho thấy bạn' : 'bạn tự đánh giá'} yếu hơn; mỗi ngày mục Kế hoạch hôm nay tự bù khi bạn học thiếu và giảm khi bạn học vượt.
              </p>
            </div>
          </div>
          <div className="relative min-h-[220px] bg-amber-300 border-t-2 lg:border-t-0 lg:border-l-2 border-slate-900">
            <Img src={PHOTOS.graduation} alt="Chúc mừng" wrapperClass="absolute inset-0" fallbackClass="bg-amber-300" />
          </div>
        </div>
      </Card>

      {plan && (
        <Card hard tone={plan.status === 'AT_RISK' ? 'yellow' : 'sky'} className="animate-fade-up">
          <p className="font-display font-bold text-slate-900">Kế hoạch về đích</p>
          <p className="mt-1 text-sm text-slate-700 leading-relaxed">
            Từ mức hiện tại lên <b>{isVstep ? `VSTEP ${target}` : `TOEIC ${target}`}</b> cần khoảng <b>{plan.hours} giờ</b> học.
            {plan.neededPerDay !== null && state.examDate ? (
              <>
                {' '}Có <b>{plan.studyDays} buổi</b> tới ngày thi {dmy(state.examDate)} → cần <b>{plan.neededPerDay} phút/buổi</b> (bạn chọn {state.minutesPerDay} phút).
                {plan.status === 'AT_RISK' && plan.suggestDate && (
                  <> Mức này vượt tối đa {plan.cap} phút/buổi: với {state.minutesPerDay} phút/buổi bạn sẽ đạt vào khoảng <b>{dmy(plan.suggestDate)}</b>; giữ ngày thi thì mục tiêu khả thi khoảng <b>{plan.reachableScore}</b>.</>
                )}
                {' '}Mỗi ngày, mục Kế hoạch hôm nay tự tính lại số phút theo khối lượng còn lại và số buổi còn lại — học thiếu thì bù, học vượt hoặc điểm thi thử tăng nhanh thì giảm.
              </>
            ) : (
              <> Chọn ngày thi để hệ thống chia khối lượng theo từng buổi và tự bù khi bạn học thiếu.</>
            )}
          </p>
          {plan.status === 'AT_RISK' && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" onClick={() => navigate('/onboarding/target')}>Đổi ngày thi / mục tiêu</Button>
              <Button size="sm" variant="ghost" onClick={() => navigate('/onboarding/schedule')}>Tăng thời gian học</Button>
            </div>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5">
        <Card hard tone="sky" className="flex flex-col items-center animate-fade-up" style={{ animationDelay: '120ms' }}>
          <p className="font-display font-bold text-slate-900 text-sm self-start mb-1">Bản đồ năng lực</p>
          <RadarChart data={RADAR_SKILLS} size={230} />
          <p className="text-[11px] text-slate-700 font-bold -mt-2">Cần cải thiện nhất: {weakest.label} ({weakest.value / 20}/5)</p>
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
