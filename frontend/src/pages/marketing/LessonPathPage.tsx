import React from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, BellPlus, BellRing, CalendarDays, Check, ChevronDown, ChevronRight, Layers, Lock } from 'lucide-react';
import { courseHref, useCourse, useCourses } from '@/shared/api/catalog';
import { COURSE_PART_NOTE } from '@/shared/constants/public';
import { SkeletonCard } from '@/shared/components/ui';
import { useDocumentTitle, useGate } from '@/shared/hooks';
import { useAuthStore } from '@/shared/stores/authStore';
import { cn, stageOf } from '@/shared/utils';
import { TRACK_LABEL, type Course, type Lesson } from '@/shared/types';
import { ActionButton, ActionLink } from './shared/PageKit';
import { useCourseFollow, useRecordCourseView, useRelatedCourses } from '@/shared/api/courseReco';
import { CourseRecoList } from '@/shared/components/course/CourseRecoList';
import { useReschedulePlan, useStudyPlan } from '@/shared/api/learner';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { PlanProgress, SessionBoard, type BoardView, type LessonLink } from './course/CourseSessions';
import { Books3DIcon, OwlMascotIcon, VideoBadgeIcon, BlueCirclePlayIcon } from '@/shared/components/media/EdmicroIcons';
import { NotInClassNotice, isNotInClass } from '@/shared/components/course/NotInClassNotice';

/** Nhãn đầu trang theo mục chính (TOEIC / VSTEP / THPT) và nhóm trong mục; `muc` = tham số tab ở trang Khoá học */
const copyOf = (c: Course): { eyebrow: string; title: React.ReactNode; track: string; muc: string } => ({
  eyebrow: [c.track && TRACK_LABEL[c.track], c.trackGroup].filter(Boolean).join(' · ') || 'Khoá học',
  title: c.title,
  track: c.track ? TRACK_LABEL[c.track] : 'Khoá học',
  muc: (c.track ?? 'TOEIC').toLowerCase(),
});

const getLessonSubLabel = (l: Lesson) => {
  if (l.type === 'QUIZ') return 'Quiz';
  if (l.title.toLowerCase().includes('tổng hợp') || l.title.toLowerCase().includes('document') || l.title.toLowerCase().includes('lý thuyết')) return 'Document';
  if (l.title.toLowerCase().includes('tự luyện') || l.title.toLowerCase().includes('dictation') || l.title.toLowerCase().includes('chính tả')) return 'Dictation';
  if (l.type === 'READING') return 'Document';
  if (l.exerciseCount && l.exerciseCount > 0 && !l.videoUrl) return 'Practice';
  return 'Video';
};

const STEPS = ['Học bài: xem video bài giảng, ôn ý chính và kiến thức trong bài, bấm vào từ để tra nghĩa.', 'Làm bài tập ngay sau bài, đúng từ 70% để hoàn thành bài.', 'Bài tiếp theo tự mở. Cuối mỗi chặng có bài kiểm tra hoặc Review.'];

/**
 * Trang một mục Khoá học (/courses/:slug): 2 cách xem
 * - Theo buổi (mặc định): bài gom thành Buổi 1, 2… theo số phút/ngày; học viên có ngày học, cúp, tiến độ so với kế hoạch.
 * - Theo chương: danh sách bài đánh số từ Bài 1, chia theo chặng.
 * Học viên thấy bài đã học / đang học / còn khoá; khách bấm bài sẽ được đưa tới đăng ký hoặc đăng nhập.
 */
export const LessonPathPage: React.FC = () => {
  const { slug } = useParams();
  const { data: course, isLoading, isError, error } = useCourse(slug);
  // học viên mở trang khoá → ghi lượt xem (tín hiệu gợi ý khoá học), kể cả khi khoá chưa thuộc lớp
  useRecordCourseView(slug);
  const related = useRelatedCourses(isNotInClass(error) ? slug : undefined);
  if (isLoading)
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={8} />
      </div>
    );
  // học viên mở khoá không thuộc lớp mình → hướng dẫn nhập mã lớp
  if (isNotInClass(error))
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <NotInClassNotice />
        {related.data && <FollowLockedCourse course={related.data.course} />}
        <CourseRecoList className="mt-12" eyebrow="Khám phá thêm" title="Khoá học liên quan" items={related.data?.items ?? []} cols={3} />
      </div>
    );
  return course && !isError ? <PathView key={course.id} course={course} /> : <Navigate to="/courses" replace />;
};

/** Khoá chưa thuộc lớp: học viên vẫn theo dõi được để lưu lại + nhận gợi ý khoá tương tự */
const FollowLockedCourse: React.FC<{ course: { id: string; title: string } }> = ({ course }) => {
  const follow = useCourseFollow(course.id);
  if (!follow.enabled) return null;
  return (
    <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
      <p className="min-w-0 flex-1 text-[14px] text-slate-600">
        Quan tâm khoá <b className="text-slate-900">{course.title}</b>? Theo dõi để lưu vào mục Đã lưu và nhận gợi ý khoá học phù hợp.
      </p>
      <FollowButton follow={follow} />
    </div>
  );
};

/** Nút Theo dõi / Đang theo dõi khoá học */
const FollowButton: React.FC<{ follow: ReturnType<typeof useCourseFollow> }> = ({ follow }) => (
  <ActionButton
    type="button"
    variant="secondary"
    aria-pressed={follow.following}
    disabled={follow.pending}
    onClick={follow.toggle}
    title={follow.following ? 'Bỏ theo dõi khoá học' : 'Theo dõi để nhận gợi ý khoá học phù hợp'}
    className="shrink-0"
  >
    {follow.following ? <BellRing className="h-4 w-4 text-amber-500" /> : <BellPlus className="h-4 w-4" />}
    {follow.following ? 'Đang theo dõi' : 'Theo dõi'}
  </ActionButton>
);

const PathView: React.FC<{ course: Course }> = ({ course }) => {
  const copy = copyOf(course);
  // Gợi ý các khoá khác cùng mục chính (TOEIC / VSTEP / THPT), theo thứ tự học
  const { data: courseList = [] } = useCourses();
  const others = courseList.filter((c) => c.id !== course.id && c.track === course.track);
  useDocumentTitle(course.title);
  const gate = useGate();
  const isStudent = useAuthStore((s) => s.user?.role === 'STUDENT');
  const follow = useCourseFollow(course.id);
  const related = useRelatedCourses(course.slug);

  const all = course.sections.flatMap((s) => s.lessons);
  const doneCount = all.filter((l) => l.isCompleted).length;
  const current = all.find((l) => !l.isCompleted && !l.isLocked) ?? all[0];
  const totalMin = all.reduce((a, l) => a + l.durationMin, 0);
  const lessonUrl = (l: Lesson) => `/app/courses/${course.id}/lessons/${l.id}`;
  const numberOf = (l: Lesson) => all.indexOf(l) + 1;
  const parts = [...new Set(course.sections.map((s) => s.part).filter(Boolean))];
  // khoá trọn gói: Chặng (phần lớn) → Chương → Bài
  const staged = parts.length > 0 && course.sections.every((s) => stageOf(s.part));
  // chỉ mở sẵn chương đang học (khách: chương đầu) — khoá dài không bung hết hàng trăm bài
  const currentSec = course.sections.find((s) => s.lessons.some((l) => l.id === current?.id))?.id ?? course.sections[0]?.id;
  const [open, setOpen] = React.useState<Set<string>>(() => new Set(currentSec ? [currentSec] : []));
  const allOpen = open.size === course.sections.length;
  // Cách xem: theo buổi (lịch học) hoặc theo chương
  // ?xem=chuong giữ chế độ Theo chương khi tải lại / gửi link
  const [params, setParams] = useSearchParams();
  const mode: 'sessions' | 'chapters' = params.get('xem') === 'chuong' ? 'chapters' : 'sessions';
  const setMode = (m: 'sessions' | 'chapters') => {
    const next = new URLSearchParams(params);
    if (m === 'chapters') next.set('xem', 'chuong');
    else next.delete('xem');
    setParams(next, { replace: true });
  };
  const [view, setView] = React.useState<BoardView>('roadmap');
  const { data: plan, isLoading: planLoading } = useStudyPlan(course.id);
  const reschedule = useReschedulePlan();
  const tracked = isStudent && !!plan?.enrolled;
  const byId = new Map(all.map((l) => [l.id, l]));
  const sessionLink: LessonLink = (id) => {
    const l = byId.get(id);
    if (!l) return null;
    if (isStudent) return l.isLocked ? null : lessonUrl(l);
    return gate(lessonUrl(l), l.isFree ? '/auth/register' : '/auth/login');
  };
  // Nối 2 chế độ xem: bài → buổi, chương → khoảng buổi; nhảy qua lại và cuộn tới đúng chỗ
  const sessionOf = new Map((plan?.sessions ?? []).flatMap((x) => x.lessons.map((l) => [l.id, x.no] as const)));
  const sessionRange = (sectionId: string) => {
    const nos = (plan?.sessions ?? []).filter((x) => x.sectionId === sectionId).map((x) => x.no);
    return nos.length ? (nos.length === 1 ? `Buổi ${nos[0]}` : `Buổi ${nos[0]}–${nos.at(-1)}`) : null;
  };
  const scrollTo = (id: string) => setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  const openChapter = (sectionId: string) => {
    setOpen((prev) => new Set(prev).add(sectionId));
    setMode('chapters');
    scrollTo(`chuong-${sectionId}`);
  };
  const openSession = (no: number) => {
    setMode('sessions');
    scrollTo(`buoi-${no}`);
  };
  const doReschedule = () =>
    reschedule.mutate(course.id, {
      onSuccess: () => toast.success('Đã xếp lại lịch', 'Các buổi chưa hoàn thành bắt đầu lại từ hôm nay.'),
      onError: (e) => toast.error('Chưa xếp lại được lịch', errorMessage(e)),
    });
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const primary = isStudent ? (
    <ActionLink to={lessonUrl(current)} icon={<ArrowRight className="w-4 h-4" />} className="shrink-0">
      {doneCount === 0 ? 'Bắt đầu Bài 1' : doneCount === all.length ? 'Xem lại từ Bài 1' : `Học tiếp Bài ${numberOf(current)}`}
    </ActionLink>
  ) : (
    <ActionLink to={gate(lessonUrl(all[0]), '/auth/register')} icon={<ArrowRight className="w-4 h-4" />}>
      Học Bài 1 miễn phí
    </ActionLink>
  );

  return (
    <div className="bg-page">
      {/* Đầu trang gọn kiểu ứng dụng học: tên khoá, số liệu, tiến độ — trọng tâm là roadmap các buổi bên dưới */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[13px] text-slate-500">
          {[{ label: 'Khoá học', to: '/courses' }, { label: copy.track, to: `/courses?muc=${copy.muc}` }].map((c) => (
            <React.Fragment key={c.label}>
              <Link to={c.to} className="hover:text-slate-900 hover:underline underline-offset-2">
                {c.label}
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </React.Fragment>
          ))}
          <span className="text-slate-700">{course.title}</span>
        </nav>

        <div className="mt-3 flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-700">
              {copy.eyebrow}
              {course.myClasses?.map((k) => (
                <Link key={k.id} to="/app/classes" className="rounded-md border border-slate-900/15 px-1.5 py-px text-[11px] font-medium text-slate-600 hover:border-slate-900/30">
                  Lớp <b className="text-slate-900">{k.code}</b> · Mã học viên <b className="text-slate-900">{k.studentCode}</b>
                </Link>
              ))}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 md:text-[1.75rem]">{course.title}</h1>
            <p className="mt-1 text-[13px] text-slate-500">
              {all.length} bài · {plan ? `${plan.sessions.length} buổi · ` : ''}
              {staged ? `${parts.length} chặng · ` : ''}
              {Math.round(totalMin / 60)} giờ · {course.level}
            </p>
          </div>
          {isStudent ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:w-[540px]">
              <div className="flex-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Đã học</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {doneCount}/{all.length} bài
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-900/[0.07]">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(doneCount / Math.max(1, all.length)) * 100}%` }} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                {primary}
                {follow.enabled && <FollowButton follow={follow} />}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {primary}
              <ActionLink to="/courses" variant="secondary">
                Các khoá khác
              </ActionLink>
            </div>
          )}
        </div>

        <div className="mt-6">
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_300px]">
          <div className="space-y-6">
            <div role="tablist" aria-label="Cách xem khoá học" className="flex gap-1 border-b border-slate-200">
              {(
                [
                  { k: 'sessions', label: 'Theo buổi', icon: CalendarDays },
                  { k: 'chapters', label: 'Theo chương', icon: Layers },
                ] as const
              ).map(({ k, label, icon: Icon }) => (
                <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={cn('relative -mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors', mode === k ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800')}>
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
            {mode === 'sessions' ? (
              <SessionBoard plan={plan} loading={planLoading} link={sessionLink} tracked={tracked} view={view} onView={setView} onChapter={openChapter} />
            ) : (
            <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] text-slate-500">
                {course.sections.length} {staged ? 'chương' : 'chặng'} · bấm tên chương để xem bài
              </p>
              <button type="button" onClick={() => setOpen(allOpen ? new Set(currentSec ? [currentSec] : []) : new Set(course.sections.map((s) => s.id)))} className="text-[13px] font-semibold text-indigo-700 hover:underline underline-offset-2">
                {allOpen ? 'Thu gọn' : 'Mở tất cả chương'}
              </button>
            </div>
            {course.sections.map((sec, si) => {
              const isOpen = open.has(sec.id);
              const secDone = sec.lessons.filter((l) => l.isCompleted).length;
              const secPercent = sec.lessons.length > 0 ? Math.round((secDone / sec.lessons.length) * 100) : 0;
              const partStart = sec.part && sec.part !== course.sections[si - 1]?.part;
              return (
                <React.Fragment key={sec.id}>
                {partStart && (
                  <div className="rounded-2xl bg-slate-900/[0.035] px-5 py-4 ring-1 ring-inset ring-slate-200">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">{staged ? `Chặng ${stageOf(sec.part)!.no}` : `Phần ${parts.indexOf(sec.part!) + 1}`}</p>
                    <p className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 md:text-[1.75rem]">{staged ? stageOf(sec.part)!.name : sec.part}</p>
                    {COURSE_PART_NOTE[sec.part!] && <p className="mt-1 text-[14px] text-slate-600">{COURSE_PART_NOTE[sec.part!]}</p>}
                  </div>
                )}
                <section id={`chuong-${sec.id}`} aria-labelledby={sec.id} className="scroll-mt-28 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm transition-all hover:shadow-md">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggle(sec.id)}
                    className="group flex w-full flex-col gap-4 text-left sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <Books3DIcon size={56} className="transition-transform group-hover:scale-105" />
                      <div>
                        <h2 id={sec.id} className="font-display text-lg font-bold text-slate-900 transition-colors group-hover:text-indigo-700 sm:text-xl">
                          {sec.title}
                        </h2>
                        <p className="mt-0.5 text-xs font-medium text-slate-400 sm:text-sm">
                          {sec.lessons.length} {sec.lessons.length === 1 ? 'lesson' : 'lessons'}
                          {sessionRange(sec.id) && <span className="text-slate-500"> · {sessionRange(sec.id)}</span>}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100 sm:w-56">
                        <div
                          className="h-full rounded-full bg-[#00d284] transition-all duration-500"
                          style={{ width: `${secPercent}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-display text-xs font-bold text-slate-500 tabular-nums sm:text-sm">
                        {secPercent}%
                      </span>
                      <ChevronDown className={cn('h-5 w-5 text-slate-400 transition-transform duration-200 group-hover:text-slate-700', isOpen && 'rotate-180')} />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="relative mt-4 border-t border-slate-100 pl-2 pt-4 sm:pl-4">
                      {sessionRange(sec.id) && (
                        <button
                          type="button"
                          onClick={() => {
                            const first = plan?.sessions.find((x) => x.sectionId === sec.id);
                            if (first) openSession(first.no);
                          }}
                          className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-indigo-700 hover:underline underline-offset-2"
                        >
                          <CalendarDays className="h-4 w-4" /> Chương này học trong {sessionRange(sec.id)} · xem trên lộ trình
                        </button>
                      )}
                      {/* Vertical timeline line connecting nodes */}
                      <div className="absolute bottom-6 left-[28px] top-7 w-[2px] bg-slate-200 sm:left-[36px]" />
                      <ol className="relative space-y-3">
                        {sec.lessons.map((l, li) => (
                          <LessonRow
                            key={l.id}
                            lesson={l}
                            n={numberOf(l)}
                            last={li === sec.lessons.length - 1}
                            session={sessionOf.get(l.id)}
                            state={!isStudent ? 'guest' : l.isCompleted ? 'done' : l.id === current.id ? 'current' : l.isLocked ? 'locked' : 'open'}
                            to={isStudent ? lessonUrl(l) : gate(lessonUrl(l), l.isFree ? '/auth/register' : '/auth/login')}
                          />
                        ))}
                      </ol>
                    </div>
                  )}
                </section>
                </React.Fragment>
              );
            })}
            </>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            {!isStudent && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <p className="font-semibold text-slate-900">Học theo thứ tự</p>
                <ol className="mt-3 space-y-3">
                  {STEPS.map((t, i) => (
                    <li key={t} className="flex gap-3 text-[13px] leading-relaxed text-slate-600">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900/[0.06] text-[11px] font-bold text-slate-700">{i + 1}</span>
                      {t}
                    </li>
                  ))}
                </ol>
                <p className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500">Lộ trình miễn phí, chỉ cần tạo tài khoản để lưu tiến độ.</p>
              </div>
            )}
            {mode === 'sessions' && tracked && plan && <PlanProgress plan={plan} link={sessionLink} onReschedule={doReschedule} rescheduling={reschedule.isPending} />}
            {others.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-2">
              <p className="px-3 pb-1 pt-2 text-[12px] text-slate-500">Khoá khác trong mục {copy.track}</p>
              {others.map((o) => (
                <Link key={o.id} to={courseHref(o)} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-slate-900/[0.03]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900 group-hover:text-indigo-700">{o.title}</span>
                    <span className="block text-[13px] text-slate-500">
                      {o.lessonsCount} bài · {o.durationHours} giờ
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              ))}
            </div>
            )}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-[12px] text-slate-500">Khi đã vững kiến thức chung</p>
              <p className="mt-1 text-[14px] leading-relaxed text-slate-600">Chuyển sang luyện đề theo kỳ thi bạn chọn.</p>
              <div className="mt-3 flex flex-col gap-1.5">
                {(['TOEIC', 'VSTEP'] as const).map((e) => (
                  <Link key={e} to={`/${e.toLowerCase()}`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-indigo-700 hover:underline underline-offset-2">
                    Luyện thi {e} <ChevronRight className="w-4 h-4" />
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
        </div>
        <CourseRecoList className="mt-14" eyebrow="Khám phá thêm" title="Khoá học liên quan" lead="Cùng lộ trình, trình độ kế tiếp hoặc được học viên của khoá này chọn học thêm." items={related.data?.items ?? []} cols={3} />
      </div>
    </div>
  );
};

type RowState = 'done' | 'current' | 'open' | 'locked' | 'guest';

/** Dòng bài học theo style Edmicro TOEIC với mascot/video badge tròn và timeline nối dọc */
const LessonRow: React.FC<{ lesson: Lesson; n: number; last: boolean; state: RowState; to: string; session?: number }> = ({ lesson, n, last, state, to, session }) => {
  const locked = state === 'locked';
  const isDone = state === 'done';
  const isCurrent = state === 'current';
  const subLabel = getLessonSubLabel(lesson);

  const body = (
    <>
      {/* Mascot / Video Icon Node */}
      <div className="relative shrink-0">
        {subLabel === 'Video' ? <VideoBadgeIcon size={44} /> : <OwlMascotIcon size={44} />}
        {isDone && (
          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#00d284] text-white shadow-sm">
            <Check className="h-3 w-3 stroke-[3]" />
          </span>
        )}
      </div>

      {/* Thông tin bài học */}
      <div className="min-w-0 flex-1">
        <h3 className={cn('text-[15px] font-semibold leading-snug transition-colors', isCurrent ? 'font-bold text-slate-900' : locked ? 'text-slate-400' : 'text-slate-800 group-hover:text-indigo-700')}>
          {lesson.title}
        </h3>
        <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-sky-700">
          <BlueCirclePlayIcon size={14} />
          <span>{subLabel}</span>
          {lesson.durationMin > 0 && <span className="text-[11px] font-normal text-slate-400">· {lesson.durationMin} phút</span>}
          {session && <span className="ml-1 rounded-md border border-slate-900/15 px-1.5 py-px text-[11px] font-semibold text-slate-600">Buổi {session}</span>}
        </div>
      </div>

      {/* Trạng thái / Hành động */}
      <div className="flex items-center gap-2 self-center shrink-0">
        {isDone && <span className="hidden text-xs font-bold text-emerald-600 sm:inline">Hoàn thành</span>}
        {isCurrent && (
          <span className="inline-flex h-8 items-center gap-1 rounded-full bg-sky-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700">
            Học tiếp
          </span>
        )}
        {state === 'guest' && lesson.isFree && (
          <span className="inline-flex h-8 items-center rounded-full bg-emerald-50 px-3 text-xs font-bold text-emerald-700">
            Học thử
          </span>
        )}
        {locked ? (
          <span className="flex items-center gap-1 text-xs text-slate-400" title={`Mở sau Bài ${n - 1}`}>
            <Lock className="h-4 w-4" />
          </span>
        ) : (
          !isCurrent && <ChevronRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600" />
        )}
      </div>
    </>
  );

  const cls = cn(
    'group relative flex items-center gap-3.5 sm:gap-4 rounded-xl p-2.5 sm:p-3 transition-all',
    isCurrent ? 'bg-indigo-500/10 ring-1 ring-inset ring-indigo-500/30' : !locked && 'hover:bg-slate-900/[0.03]'
  );

  return (
    <li className="relative z-10">
      {locked ? (
        <div className={cls} aria-disabled>
          {body}
        </div>
      ) : (
        <Link to={to} className={cls}>
          {body}
        </Link>
      )}
    </li>
  );
};
