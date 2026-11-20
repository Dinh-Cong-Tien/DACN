/**
 * Phiên luyện Reading có phản hồi ngay — /app/reading/luyen?kind=P5_TOPIC&tag=<skillTagId>&n=10.
 * PracticeEngine + đồng hồ nhịp từng câu; khi xong nộp lượt (kèm thời gian từng câu) → chấm, sổ lỗi sai, SRS, XP.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, ListChecks, RotateCcw } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Breadcrumb, Button, EmptyState } from '@/shared/components/ui';
import { PracticeEngine } from '@/engines';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { submitAttempt, type AttemptPayload } from '@/shared/api/learner';
import { startReadingSession, useInvalidateReading, useReadingOverview } from '@/shared/api/reading';
import { getCorrectKey } from '@/shared/utils';

export const StudentReadingSessionPage: React.FC = () => {
  const [params] = useSearchParams();
  const tag = params.get('tag') ?? '';
  const count = Math.min(30, Math.max(5, Number(params.get('n')) || 10));
  const { data: o } = useReadingOverview();
  const topic = o?.topics.find((t) => t.tagId === tag);
  const pace = o?.pace.PART_5 ?? 20;
  const title = topic ? `Part 5 · ${topic.title}` : 'Part 5 theo chủ điểm';
  useDocumentTitle(title);
  const invalidate = useInvalidateReading();

  const [round, setRound] = useState(0);
  const [session, setSession] = useState<AttemptPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wrong = useRef(new Map<string, string>());
  const times = useRef(new Map<string, number>());
  const submitted = useRef(false);
  // Một yêu cầu tạo phiên cho mỗi (chủ điểm, số câu, lượt): StrictMode chạy effect 2 lần không tạo 2 lượt làm
  const pending = useRef<{ key: string; p: Promise<AttemptPayload> } | null>(null);

  useEffect(() => {
    if (!tag) return setError('Chưa chọn chủ điểm');
    let alive = true;
    setSession(null);
    setError(null);
    wrong.current.clear();
    times.current.clear();
    submitted.current = false;
    const key = `${tag}|${count}|${round}`;
    if (pending.current?.key !== key) pending.current = { key, p: startReadingSession({ kind: 'P5_TOPIC', tag, count }) };
    pending.current.p
      .then((r) => alive && setSession(r))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [tag, count, round]);

  const questions = session ? session.test.sections.flatMap((s) => s.questions) : [];
  const avgSec = () => {
    const v = [...times.current.values()];
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length / 1000) : null;
  };

  const finish = () => {
    if (!session || submitted.current) return;
    submitted.current = true;
    // PracticeEngine bắt buộc trả lời mới sang câu: câu không sai = chọn đúng
    const answers = questions.map((q) => ({ questionId: q.id, selectedKey: wrong.current.get(q.id) ?? getCorrectKey(q), timeSpentMs: times.current.get(q.id) }));
    submitAttempt(session.attempt.id, answers)
      .then((r) => {
        invalidate();
        if (r.xpGained) toast.success('Đã lưu kết quả', `+${r.xpGained} điểm nỗ lực.`);
      })
      .catch((e) => toast.error('Chưa lưu được kết quả', errorMessage(e)));
  };

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: 'Reading TOEIC', to: '/app/reading' }, { label: 'Part 5 theo chủ điểm', to: '/app/reading/part-5' }, { label: topic?.title ?? 'Phiên luyện' }]} />
      {error ? (
        <EmptyState title="Chưa mở được phiên luyện" description={error} action={<Button to="/app/reading/part-5">Chọn chủ điểm khác</Button>} />
      ) : !session ? (
        <p className="text-sm text-slate-500">Đang chọn câu hỏi…</p>
      ) : (
        <PracticeEngine
          key={session.attempt.id}
          title={title}
          questions={questions}
          exitTo="/app/reading"
          paceSec={pace}
          onAnswerTimed={(id, ms) => times.current.set(id, ms)}
          onMistakeRecorded={(qid, key) => wrong.current.set(qid, key)}
          onFinishPractice={finish}
          finishNote={({ correct, total }) => {
            const a = avgSec();
            return (
              <>
                Đúng <b className="text-slate-800">{correct}</b>/{total} câu
                {a !== null && (
                  <>
                    {' '}
                    · trung bình <b className={a <= pace ? 'text-emerald-700' : 'text-amber-700'}>{a} giây / câu</b> (chuẩn {pace} giây)
                  </>
                )}
                . Câu sai đã lưu vào Sổ tay lỗi sai.
              </>
            );
          }}
          finishActions={() => (
            <>
              <Button variant="outline" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => setRound((n) => n + 1)}>
                Luyện tiếp chủ điểm này
              </Button>
              <Button variant="soft" leftIcon={<ListChecks className="h-4 w-4" />} to="/app/reading/part-5">
                Chọn chủ điểm khác
              </Button>
              <Button rightIcon={<ArrowRight className="h-4 w-4" />} to="/app/reading">
                Về Luyện Reading
              </Button>
            </>
          )}
        />
      )}
    </div>
  );
};
