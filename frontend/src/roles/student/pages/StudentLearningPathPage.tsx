import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, CheckCircle2, Lock, Play, Clock, PlayCircle, Layers, FileText, RotateCcw, BookOpen, Target, CalendarDays, Check, Gift, MapPin } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { useAuthStore } from '@/shared/stores/authStore';
import { Badge, Button, Card, LoadErrorBanner, PageHeader, ProgressBar, StatCard } from '@/shared/components/ui';
import { Stagger } from '@/shared/components/motion';
import { Img, PHOTOS } from '@/shared/components/media/Img';
import { useCompletePathItem, usePath, useToday, type PathStats } from '@/shared/api/learner';
import { toast } from '@/shared/stores/uiStore';
import { GoalPaceCard, TodayPlanCard } from '@/roles/student/components/TodayPlan';
import type { PathItemType, PathStatus } from '@/shared/types';
import { cn, daysUntil } from '@/shared/utils';
import { Books3DIcon, OwlMascotIcon, VideoBadgeIcon, BlueCirclePlayIcon } from '@/shared/components/media/EdmicroIcons';

const TYPE_META: Record<PathItemType, { icon: React.ElementType; label: string; subLabel: string; cls: string }> = {
  LESSON: { icon: PlayCircle, label: 'Bài giảng', subLabel: 'Video', cls: 'bg-indigo-100 text-indigo-800' },
  PRACTICE: { icon: Layers, label: 'Luyện tập', subLabel: 'Luyện tập', cls: 'bg-sky-100 text-sky-800' },
  MOCK_TEST: { icon: FileText, label: 'Thi thử', subLabel: 'Đề thi', cls: 'bg-violet-100 text-violet-800' },
  REVIEW: { icon: RotateCcw, label: 'Ôn tập', subLabel: 'Ôn tập', cls: 'bg-amber-100 text-amber-800' },
  VOCAB: { icon: BookOpen, label: 'Từ vựng', subLabel: 'Flashcard', cls: 'bg-emerald-100 text-emerald-800' },
};

const STATUS_META: Record<PathStatus, { tone: 'emerald' | 'indigo' | 'slate'; label: string }> = {
  DONE: { tone: 'emerald', label: 'Hoàn thành' },
  CURRENT: { tone: 'indigo', label: 'Đang học' },
  LOCKED: { tone: 'slate', label: 'Chưa mở' },
};

/** Bạn đang ở đâu + đã học được gì từ ngày bắt đầu lộ trình */
const PathProgressPanel: React.FC<{ s: PathStats; where: string; next?: { title: string; progress?: { done: number; need: number; unit: string } } }> = ({ s, where, next }) => {
  const hrs = Math.round((s.minutes / 60) * 10) / 10;
  const cells: [string, React.ReactNode, string?][] = [
    ['Ngày học', <>{s.day}{s.totalDays ? <span className="text-base text-slate-400">/{s.totalDays}</span> : null}</>, s.totalDays ? `còn ${Math.max(0, s.totalDays - s.day)} ngày tới ngày thi · đã học ${s.activeDays} ngày` : `đã học ${s.activeDays} ngày`],
    ['Từ vựng đã học', <>{s.wordsLearned}<span className="text-base text-slate-400">/{s.wordsTotal}</span></>, `thuộc chắc ${s.wordsMastered} từ · đã ôn ${s.cardsReviewed} lượt thẻ`],
    ['Câu đã làm', s.questions, s.correctPct !== null ? `đúng ${s.correctPct}%` : 'chưa có câu chấm được'],
    ['Bài học xong', s.lessons, `${s.mockTests} đề thi thử đã nộp`],
    ['Thời gian học', <>{hrs}<span className="text-base text-slate-400"> giờ</span></>, 'tính từ ngày bắt đầu lộ trình'],
  ];
  return (
    <Card hard className="mb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <MapPin className="h-3.5 w-3.5" /> Bạn đang ở đâu
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-slate-900">{where}</p>
          {next && (
            <p className="mt-0.5 text-sm text-slate-600">
              Bước hiện tại: <b className="text-slate-900">{next.title}</b>
              {next.progress && (
                <>
                  {' '}
                  — đã làm <b className="tabular-nums text-indigo-700">{next.progress.done}/{next.progress.need}</b> {next.progress.unit}, còn {next.progress.need - next.progress.done} {next.progress.unit} nữa là xong
                </>
              )}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {cells.map(([label, value, sub]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
            {sub && <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{sub}</p>}
          </div>
        ))}
      </div>
    </Card>
  );
};

const PHASE_PHOTO = [PHOTOS.notes, PHOTOS.laptop, PHOTOS.graduation];
const PHASE_TONE = ['bg-emerald-400', 'bg-indigo-600', 'bg-violet-500'];

export const StudentLearningPathPage: React.FC = () => {
  useDocumentTitle('Lộ trình của tôi');
  const user = useAuthStore((s) => s.user);
  const daysLeft = user?.target?.examDate ? Math.max(0, daysUntil(user.target.examDate)) : null;
  const pathQ = usePath();
  const complete = useCompletePathItem();
  const todayQ = useToday();
  const { data: path, isLoading } = pathQ;
  const { data: today, isLoading: todayLoading } = todayQ;
  const failed = [pathQ, todayQ].filter((q) => q.isError);
  const LEARNING_PATH = path?.milestones ?? [];
  const allItems = LEARNING_PATH.flatMap((m) => m.items);
  const done = allItems.filter((i) => i.status === 'DONE').length;
  const totalMin = allItems.reduce((a, i) => a + i.durationMin, 0);

  return (
    <div>
      <PageHeader
        icon={<Compass />}
        eyebrow="Lộ trình 3 chặng"
        title={
          <>
            Lộ trình <span className="mark">cá nhân hoá</span>
          </>
        }
        description={`Sinh tự động từ mục tiêu của bạn và cập nhật theo từng bài làm.${user?.target ? ` Mục tiêu: ${user.target.examType} ${user.target.score}.` : ''}`}
        actions={
          daysLeft !== null ? (
            <span className="sticker tilt-2 !bg-amber-300">
              <CalendarDays className="w-3.5 h-3.5" /> Còn {daysLeft} ngày tới kỳ thi
            </span>
          ) : undefined
        }
      />

      <LoadErrorBanner className="mb-6" errors={failed.map((q) => q.error)} onRetry={() => failed.forEach((q) => void q.refetch())} />
      {/* lỗi tải lộ trình ≠ chưa có lộ trình: không mời tạo lộ trình mới khi chỉ là lỗi mạng */}
      {!path && !pathQ.isError && (
        <Card hard className="mb-8">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display font-extrabold text-slate-900">{isLoading ? 'Đang tải lộ trình…' : 'Bạn chưa có lộ trình'}</p>
              {!isLoading && <p className="text-sm text-slate-500 mt-1">Đặt mục tiêu điểm và ngày thi, hệ thống sẽ lập lộ trình 3 chặng cho bạn.</p>}
            </div>
            {!isLoading && (
              <Button to="/onboarding/goal" leftIcon={<Play className="w-4 h-4" />}>
                Đặt mục tiêu
              </Button>
            )}
          </div>
        </Card>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-6 mb-8">
        <GoalPaceCard pace={today?.pace} />
        <TodayPlanCard data={today} loading={todayLoading} />
      </section>

      {/* điều chỉnh hằng tuần theo mức thành thạo (máy chủ) */}
      {!!path?.replan?.notes.length && (
        <Card hard tone="sky" className="mb-8">
          <p className="font-display font-extrabold text-slate-900 text-sm">Lộ trình đã được điều chỉnh theo kết quả học tuần qua</p>
          <ul className="mt-2 space-y-1 text-xs font-semibold text-slate-700 list-disc pl-5">
            {path.replan.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Card>
      )}

      {/* chưa có lộ trình → không hiện số liệu 0 vô nghĩa */}
      {path && (
      <Stagger className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8" step={70}>
        <StatCard label="Tiến độ tổng" value={Math.round((done / Math.max(1, allItems.length)) * 100)} suffix="%" icon={<Target />} tone="indigo" />
        <StatCard label="Mục đã hoàn thành" value={done} suffix={`/${allItems.length}`} icon={<CheckCircle2 />} tone="emerald" />
        <StatCard label="Thời lượng còn lại" value={Math.round((totalMin - allItems.filter((i) => i.status === 'DONE').reduce((a, i) => a + i.durationMin, 0)) / 60)} suffix="giờ" icon={<Clock />} tone="amber" />
        <StatCard label="Chặng hiện tại" value={`${LEARNING_PATH.find((m) => m.status === 'CURRENT')?.phase ?? 1}/3`} icon={<Compass />} tone="violet" />
      </Stagger>
      )}

      {path?.stats && (() => {
        const cur = LEARNING_PATH.find((m) => m.status === 'CURRENT');
        const curItem = allItems.find((i) => i.status === 'CURRENT');
        const where = cur
          ? `${cur.title} · bước ${cur.items.findIndex((i) => i.status === 'CURRENT') + 1}/${cur.items.length} · đã xong ${done}/${allItems.length} mục cả lộ trình`
          : allItems.length && done === allItems.length
            ? 'Bạn đã hoàn thành toàn bộ lộ trình'
            : 'Đang tải…';
        return <PathProgressPanel s={path.stats} where={where} next={curItem} />;
      })()}

      <div className="space-y-8">
        {LEARNING_PATH.map((m, mi) => {
          const locked = m.status === 'LOCKED';
          const current = m.status === 'CURRENT';
          return (
            <div key={m.id} className={cn('animate-fade-up', locked && 'opacity-80')} style={{ animationDelay: `${mi * 120}ms` }}>
              <Card hard padding="none" className={cn('overflow-hidden', current && 'shadow-hard-lg')}>
                <div className="grid grid-cols-1 md:grid-cols-[260px_1fr]">
                  {/* Ảnh chặng */}
                  <div className="relative min-h-[180px] md:min-h-full border-b-2 md:border-b-0 md:border-r-2 border-slate-900">
                    <Img src={PHASE_PHOTO[mi]} alt={m.title} wrapperClass="absolute inset-0" fallbackClass={PHASE_TONE[mi]} className={cn(locked && 'grayscale')} />
                    <span className={cn('absolute top-3 left-3 w-14 h-14 rounded-2xl border-2 border-slate-900 shadow-hard-sm flex items-center justify-center font-display text-2xl font-extrabold', m.status === 'DONE' ? 'bg-emerald-400 text-slate-900' : current ? 'bg-amber-300 text-slate-900' : 'bg-white text-slate-400')}>
                      {m.status === 'DONE' ? <CheckCircle2 className="w-7 h-7" /> : locked ? <Lock className="w-6 h-6" /> : `0${m.phase}`}
                    </span>
                    <span className="absolute bottom-3 left-3 sticker tilt-3 !text-[10px]">{m.weeks}</span>
                  </div>
                  <div>
                    <div className={cn('p-5 md:p-6 border-b-2 border-slate-900/10', current && 'bg-amber-50')}>
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h2 className="font-display text-xl font-extrabold text-slate-900">{m.title}</h2>
                            <Badge tone={STATUS_META[m.status].tone} dot solid={current}>
                              {STATUS_META[m.status].label}
                            </Badge>
                            <span className="text-xs text-slate-500 font-bold">{m.subtitle}</span>
                          </div>
                          <p className="text-sm text-slate-600">{m.description}</p>
                          {m.reward && (
                            <p className={cn('mt-2 inline-flex items-start gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold', m.status === 'DONE' ? 'bg-emerald-500/10 text-emerald-800' : 'bg-violet-500/10 text-violet-800')}>
                              <Gift className="mt-px h-3.5 w-3.5 shrink-0" />
                              <span>
                                {m.status === 'DONE' ? 'Đã nhận: ' : 'Học xong chặng này: '}
                                {m.reward}
                              </span>
                            </p>
                          )}
                          {locked && <p className="mt-1.5 text-xs font-semibold text-slate-500">Hoàn thành hết các mục của chặng trước để mở chặng này.</p>}
                        </div>
                        <div className="md:w-44 shrink-0">
                          <ProgressBar value={m.progress} showValue size="sm" tone={m.status === 'DONE' ? 'emerald' : 'indigo'} label={`${m.items.filter((i) => i.status === 'DONE').length}/${m.items.length} mục`} />
                        </div>
                      </div>
                    </div>
                    <div className="relative pl-3 sm:pl-6 pr-4 py-4">
                      {/* Đường nối timeline giữa các bài */}
                      {/* tâm biểu tượng 44px = padding khung (12 / 24px) + padding dòng (12 / 16px) + 22px → đường 2px đặt ở 45 / 61px */}
                      <div className="absolute left-[45px] sm:left-[61px] top-6 bottom-6 w-[2px] bg-slate-200 -z-0" />
                      <ul className="relative space-y-3">
                        {m.items.map((it, ii) => {
                          const meta = TYPE_META[it.type];
                          // mục LESSON gồm: bài giảng khoá học (video) · bài đọc hướng dẫn · chủ điểm ngữ pháp
                          const sub = it.manual ? 'Bài đọc' : it.link.startsWith('/app/grammar') ? 'Ngữ pháp' : meta.subLabel;
                          const itemLocked = it.status === 'LOCKED';
                          const isDone = it.status === 'DONE';
                          const isCurrent = it.status === 'CURRENT';
                          const inner = (
                            <div className={cn('flex items-center gap-3.5 sm:gap-4 px-3 sm:px-4 py-3 rounded-2xl transition-all', !itemLocked && 'hover:bg-sky-500/[0.06] hover:translate-x-0.5', isCurrent && 'bg-sky-500/10 ring-1 ring-inset ring-sky-500/30')}>
                              {/* Mascot / Video Node */}
                              <div className="relative shrink-0">
                                {sub === 'Video' ? <VideoBadgeIcon size={44} /> : <OwlMascotIcon size={44} />}
                                {isDone && (
                                  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#00d284] text-white shadow-sm">
                                    <Check className="h-3 w-3 stroke-[3]" />
                                  </span>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={cn('text-sm font-semibold truncate', isCurrent ? 'font-bold text-slate-900' : itemLocked ? 'text-slate-400' : 'text-slate-900')}>{it.title}</p>
                                {it.note && <p className="text-[11px] font-semibold text-violet-700 mt-0.5">{it.note}</p>}
                                {it.progress && (
                                  <div className="mt-1.5 flex items-center gap-2">
                                    <span className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-500/15">
                                      <span className="block h-full rounded-full bg-sky-500" style={{ width: `${(it.progress.done / Math.max(1, it.progress.need)) * 100}%` }} />
                                    </span>
                                    <span className="text-[11px] font-bold tabular-nums text-sky-700">
                                      {it.progress.done}/{it.progress.need} {it.progress.unit}
                                    </span>
                                  </div>
                                )}
                                <div className="flex items-center gap-2 mt-1 text-xs font-semibold text-sky-700 flex-wrap">
                                  <span className="inline-flex items-center gap-1">
                                    <BlueCirclePlayIcon size={13} />
                                    {sub}
                                  </span>
                                  {it.skill && (
                                    <>
                                      <span className="text-slate-300">·</span>
                                      <span className="text-slate-500 font-normal">{it.skill}</span>
                                    </>
                                  )}
                                  <span className="text-slate-300">·</span>
                                  <span className="flex items-center gap-0.5 text-slate-400 font-normal">
                                    <Clock className="w-3 h-3" /> {it.durationMin} phút
                                  </span>
                                </div>
                              </div>
                              {isCurrent && (
                                <span className="inline-flex h-8 items-center gap-1 rounded-full bg-sky-600 px-3 text-xs font-bold text-white shadow-sm shrink-0">
                                  <Play className="w-3 h-3 fill-current" /> Học ngay
                                </span>
                              )}
                              {isDone && (
                                <span className="flex shrink-0 items-center gap-2">
                                  <span className="text-xs font-bold text-emerald-600">Xong</span>
                                  <span className="inline-flex h-8 items-center gap-1 rounded-full border-2 border-slate-900 bg-white px-3 text-xs font-bold text-slate-900 shadow-hard-sm transition hover:-translate-y-0.5">
                                    <RotateCcw className="h-3 w-3" /> Làm lại
                                  </span>
                                </span>
                              )}
                              {itemLocked && (
                                <Lock className="w-4 h-4 text-slate-300 shrink-0" />
                              )}
                            </div>
                          );
                          return (
                            <li key={it.id} className="animate-fade-in relative z-10" style={{ animationDelay: `${mi * 120 + ii * 40}ms` }}>
                              {itemLocked ? <div className="cursor-not-allowed">{inner}</div> : <Link to={it.link}>{inner}</Link>}
                              {isCurrent && it.manual && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-[60px] sm:pl-[64px] text-xs text-slate-500">
                                  <span>Đọc xong bài hướng dẫn thì bấm để mở bước tiếp theo.</span>
                                  <Button
                                    size="xs"
                                    leftIcon={<Check className="h-3.5 w-3.5" />}
                                    loading={complete.isPending}
                                    onClick={() => complete.mutate(it.id, { onSuccess: () => toast.success('Đã học xong', it.title), onError: () => toast.error('Chưa lưu được', 'Thử lại sau ít phút.') })}
                                  >
                                    Đã học xong
                                  </Button>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          );
        })}
      </div>
    </div>
  );
};
