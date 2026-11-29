/**
 * Phiên luyện Reading có phản hồi ngay — /app/reading/luyen?kind=…
 *   P5_TOPIC&tag=<skillTagId>&n=10 · P7_TYPE&type=VOCAB&n=10 · P7_MULTI&docs=2|3&n=2 · P7_SKIM&n=3 · P6_TEXT&n=4
 * PracticeEngine + đồng hồ nhịp từng câu (P5 20s · P6 30s · P7 60s); đọc lướt ẩn đoạn văn tới khi mở.
 * Khi xong nộp lượt (kèm thời gian từng câu) → chấm, sổ lỗi sai, SRS, XP.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, ListChecks, RotateCcw } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Breadcrumb, Button, EmptyState } from '@/shared/components/ui';
import { PracticeEngine } from '@/engines';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { submitAttempt, type AttemptPayload } from '@/shared/api/learner';
import { startReadingSession, useInvalidateReading, useReadingOverview, type P7Type, type ReadingKind, type ReadingSessionInput } from '@/shared/api/reading';
import { VocabCapture } from '@/shared/components/vocab/VocabCapture';
import { getCorrectKey } from '@/shared/utils';

type Cfg = {
  input: ReadingSessionInput | null;
  title: string;
  pace: number;
  back: { label: string; to: string };
  skim?: boolean;
};

export const StudentReadingSessionPage: React.FC = () => {
  const [params] = useSearchParams();
  const kind = (params.get('kind') ?? 'P5_TOPIC') as ReadingKind;
  const n = Number(params.get('n')) || undefined;
  const { data: o } = useReadingOverview();
  const invalidate = useInvalidateReading();

  // Cấu hình theo loại phiên: dữ liệu gửi backend, tiêu đề, nhịp chuẩn, trang quay lại
  const cfg: Cfg = useMemo(() => {
    const p7 = { label: 'Part 7 chuyên sâu', to: '/app/reading/part-7' };
    switch (kind) {
      case 'P7_TYPE': {
        const type = (params.get('type') ?? 'DETAIL') as P7Type;
        const t = o?.p7Types.find((x) => x.type === type);
        return {
          input: { kind, type, count: n ?? 10 },
          title: `Part 7 · ${t?.name ?? 'Theo dạng câu hỏi'}`,
          pace: 60,
          back: p7,
        };
      }
      case 'P7_MULTI': {
        const docs = params.get('docs') === '3' ? 3 : params.get('docs') === '2' ? 2 : undefined;
        return {
          input: { kind, docs, sets: n ?? 2 },
          title: docs === 3 ? 'Part 7 · Đoạn ba' : docs === 2 ? 'Part 7 · Đoạn kép' : 'Part 7 · Đoạn kép / ba',
          pace: 60,
          back: p7,
        };
      }
      case 'P7_SKIM':
        return {
          input: { kind, passages: n ?? 3 },
          title: 'Đọc lướt – tìm nhanh',
          pace: 60,
          back: p7,
          skim: true,
        };
      case 'P6_TEXT':
        return {
          input: { kind, passages: n ?? 4 },
          title: 'Part 6 · Hoàn thành đoạn văn',
          pace: 30,
          back: { label: 'Reading TOEIC', to: '/app/reading' },
        };
      default: {
        const tag = params.get('tag') ?? '';
        const topic = o?.topics.find((t) => t.tagId === tag);
        return {
          input: tag
            ? {
                kind: 'P5_TOPIC',
                tag,
                count: Math.min(30, Math.max(5, n ?? 10)),
              }
            : null,
          title: topic ? `Part 5 · ${topic.title}` : 'Part 5 theo chủ điểm',
          pace: 20,
          back: { label: 'Part 5 theo chủ điểm', to: '/app/reading/part-5' },
        };
      }
    }
  }, [kind, n, params, o]);
  useDocumentTitle(cfg.title);

  const [round, setRound] = useState(0);
  const [session, setSession] = useState<AttemptPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wrong = useRef(new Map<string, string>());
  const times = useRef(new Map<string, number>());
  const finds = useRef(new Map<string, number>());
  const submitted = useRef(false);
  // Một yêu cầu tạo phiên cho mỗi (cấu hình, lượt): StrictMode chạy effect 2 lần không tạo 2 lượt làm
  const pending = useRef<{ key: string; p: Promise<AttemptPayload> } | null>(null);
  const inputKey = JSON.stringify(cfg.input);

  useEffect(() => {
    if (!cfg.input) return setError('Chưa chọn nội dung luyện');
    let alive = true;
    setSession(null);
    setError(null);
    wrong.current.clear();
    times.current.clear();
    finds.current.clear();
    submitted.current = false;
    const key = `${inputKey}|${round}`;
    if (pending.current?.key !== key) pending.current = { key, p: startReadingSession(cfg.input) };
    pending.current.p.then((r) => alive && setSession(r)).catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputKey, round]);

  const questions = session ? session.test.sections.flatMap((s) => s.questions) : [];
  const avg = (m: Map<string, number>) => {
    const v = [...m.values()];
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length / 1000) : null;
  };

  const finish = () => {
    if (!session || submitted.current) return;
    submitted.current = true;
    // PracticeEngine bắt buộc trả lời mới sang câu: câu không sai = chọn đúng
    const answers = questions.map((q) => ({
      questionId: q.id,
      selectedKey: wrong.current.get(q.id) ?? getCorrectKey(q),
      timeSpentMs: times.current.get(q.id),
    }));
    submitAttempt(session.attempt.id, answers)
      .then((r) => {
        invalidate();
        if (r.xpGained) toast.success('Đã lưu kết quả', `+${r.xpGained} điểm nỗ lực.`);
      })
      .catch((e) => toast.error('Chưa lưu được kết quả', errorMessage(e)));
  };

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: 'Reading TOEIC', to: '/app/reading' }, ...(cfg.back.to !== '/app/reading' ? [cfg.back] : []), { label: cfg.title.replace(/^Part \d · /, '') }]} />
      {error ? (
        <EmptyState title="Chưa mở được phiên luyện" description={error} action={<Button to={cfg.back.to}>Quay lại</Button>} />
      ) : !session ? (
        <p className="text-sm text-slate-500">Đang chọn câu hỏi…</p>
      ) : (
        <VocabCapture barClassName={kind === 'P5_TOPIC' ? 'mx-auto max-w-3xl' : 'mx-auto max-w-6xl'}>
          <PracticeEngine
            key={session.attempt.id}
            title={cfg.title}
            questions={questions}
            exitTo="/app/reading"
            paceSec={cfg.pace}
            skim={cfg.skim}
            onSkimTimed={(id, t) => finds.current.set(id, t.findMs)}
            onAnswerTimed={(id, ms) => times.current.set(id, ms)}
            onMistakeRecorded={(qid, key) => wrong.current.set(qid, key)}
            onFinishPractice={finish}
            splitPassage={kind !== 'P5_TOPIC'}
            finishNote={({ correct, total }) => {
              const a = avg(times.current);
              const f = cfg.skim ? avg(finds.current) : null;
              return (
                <>
                  Đúng <b className="text-slate-800">{correct}</b>/{total} câu
                  {a !== null && (
                    <>
                      {' '}
                      · trung bình <b className={a <= cfg.pace ? 'text-emerald-700' : 'text-amber-700'}>{a} giây / câu</b> (chuẩn {cfg.pace} giây)
                    </>
                  )}
                  {f !== null && (
                    <>
                      {' '}
                      · tìm đáp án sau khi mở đoạn văn: <b className="text-slate-800">{f} giây</b>
                    </>
                  )}
                  . Câu sai đã lưu vào Sổ tay lỗi sai.
                </>
              );
            }}
            finishActions={() => (
              <>
                <Button variant="outline" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => setRound((x) => x + 1)}>
                  Luyện tiếp
                </Button>
                <Button variant="soft" leftIcon={<ListChecks className="h-4 w-4" />} to={cfg.back.to}>
                  {cfg.back.label}
                </Button>
                <Button rightIcon={<ArrowRight className="h-4 w-4" />} to="/app/reading">
                  Về Luyện Reading
                </Button>
              </>
            )}
          />
        </VocabCapture>
      )}
    </div>
  );
};
