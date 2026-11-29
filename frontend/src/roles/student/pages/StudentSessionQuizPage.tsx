/**
 * Kiểm tra nhanh cuối buổi — /app/courses/:courseId/buoi/:no/kiem-tra
 * Tối đa 10 câu trộn từ bài tập các bài đã hoàn thành trong buổi; đạt ≥ 80% → buổi "đã củng cố". Lưu điểm cao nhất.
 * Dùng lại LessonExercises (cùng giao diện bài tập sau bài học).
 */
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Circle } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Breadcrumb, Button, EmptyState, Skeleton } from '@/shared/components/ui';
import { LessonExercises } from '@/engines/lesson/LessonExercises';
import { errorMessage } from '@/shared/api/client';
import { submitSessionQuiz, useSessionQuiz } from '@/shared/api/learner';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';

export const StudentSessionQuizPage: React.FC = () => {
  const { courseId = '', no: noParam = '' } = useParams<{ courseId: string; no: string }>();
  const no = Number(noParam) || undefined;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useSessionQuiz(courseId, no);
  const [best, setBest] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  useDocumentTitle(no ? `Kiểm tra nhanh · Buổi ${no}` : 'Kiểm tra nhanh');

  const coursePath = data ? `/courses/${data.course.slug}` : '/courses';
  const crumbs = [{ label: 'Khoá học', to: '/courses' }, { label: data?.course.title ?? '…', to: coursePath }, { label: no ? `Buổi ${no}` : 'Buổi' }, { label: 'Kiểm tra nhanh' }];
  if (isLoading) return <Skeleton className="h-72" />;
  if (error || !data)
    return (
      <div className="space-y-4">
        <Breadcrumb items={crumbs} />
        <EmptyState title="Chưa làm được kiểm tra nhanh" description={errorMessage(error)} action={<Button onClick={() => navigate(-1)}>Quay lại</Button>} />
      </div>
    );

  const top = Math.max(best ?? 0, data.best?.best ?? 0);
  const passed = top >= data.passPct;
  const nextNo = data.session.no < data.session.total ? data.session.no + 1 : null;

  return (
    <div className="space-y-5">
      <Breadcrumb items={crumbs} />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <LessonExercises
            key={round}
            title={`Buổi ${data.session.no} · ${data.session.sectionTitle}`}
            kind="quiz"
            eyebrow="Kiểm tra nhanh cuối buổi"
            goal="củng cố buổi học"
            passNote="buổi học đã được củng cố."
            nextLabel={nextNo ? `Sang buổi ${nextNo}` : 'Về khoá học'}
            exercises={data.exercises}
            passPct={data.passPct}
            done={passed}
            onPassed={() => undefined}
            onFinish={(pct) =>
              submitSessionQuiz(courseId, data.session.no, pct)
                .then((r) => {
                  setBest(r.best);
                  qc.invalidateQueries({ queryKey: ['learner', 'course-mastery', courseId] });
                  if (pct >= data.passPct) toast.success('Buổi học đã được củng cố', `Đúng ${pct}% — điểm cao nhất ${r.best}%.`);
                })
                .catch((e) => toast.error('Chưa lưu được kết quả', errorMessage(e)))
            }
            onNext={() => navigate(nextNo ? `${coursePath}#buoi-${nextNo}` : coursePath)}
          />
          <div className="mt-3 flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void refetch();
                setRound((r) => r + 1);
              }}
            >
              Đổi bộ câu khác
            </Button>
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Điểm cao nhất</p>
            <p className={cn('mt-1 flex items-center gap-2 font-display text-3xl font-extrabold tabular-nums', passed ? 'text-emerald-600' : 'text-slate-900')}>
              {data.best || best !== null ? `${top}%` : '—'}
              {passed && <Award className="h-6 w-6" />}
            </p>
            <p className="mt-1 text-[12px] text-slate-500">
              {passed ? 'Đã củng cố buổi này.' : `Đạt từ ${data.passPct}% để củng cố buổi.`}
              {data.best ? ` · đã làm ${data.best.attempts + (best !== null ? 1 : 0)} lần` : ''}
            </p>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Câu hỏi lấy từ các bài đã học</p>
            <ul className="mt-2 space-y-1.5">
              {data.lessons.map((l) => (
                <li key={l.id} className={cn('flex items-start gap-2 text-[13px]', l.completed ? 'text-slate-800' : 'text-slate-400')}>
                  {l.completed ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                  <span className="min-w-0">{l.title}</span>
                </li>
              ))}
            </ul>
            {data.lessons.some((l) => !l.completed) && <p className="mt-2 text-[11px] text-slate-400">Bài chưa hoàn thành chưa có câu trong đề.</p>}
          </section>
        </aside>
      </div>
    </div>
  );
};
