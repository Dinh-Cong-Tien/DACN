import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useDocumentTitle } from '@/shared/hooks';
import { Badge, Breadcrumb, EmptyState, Button } from '@/shared/components/ui';
import { RotateCcw, Sparkles } from 'lucide-react';
import { PracticeEngine } from '@/engines';
import { toast } from '@/shared/stores/uiStore';
import { ApiError, apiUrl, errorMessage, tokenStore } from '@/shared/api/client';
import { saveAnswers, startAttempt, submitAttempt, usePartsInfo, type AttemptPayload } from '@/shared/api/learner';
import { VocabCapture } from '@/shared/components/vocab/VocabCapture';
import { getCorrectKey } from '@/shared/utils';

/** Số câu mỗi phiên luyện (Part có bài đọc/hội thoại lấy trọn nhóm câu) */
const SESSION_SIZE = 10;

export const StudentPracticeSessionPage: React.FC = () => {
  const { part = 'PART_5' } = useParams<{ part: string }>();
  // /practice/session/similar: phiên luyện câu tương tự lỗi sai (danh sách câu do Sổ lỗi sai chọn)
  const location = useLocation();
  const similar = part === 'similar' ? ((location.state ?? null) as { questionIds?: string[]; title?: string } | null) : null;
  const { data: partsInfo = [] } = usePartsInfo('TOEIC');
  const info = partsInfo.find((p) => p.id === part);
  const title = similar ? (similar.title ?? 'Câu tương tự lỗi sai') : info ? `${info.name} · ${info.nameVi}` : part === 'VSTEP_READING' ? 'VSTEP Reading' : part === 'VSTEP_LISTENING' ? 'VSTEP Listening' : part.replace('_', ' ');
  useDocumentTitle(`Luyện ${title}`);

  const [session, setSession] = useState<AttemptPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wrongKeys = useRef(new Map<string, string>());
  // thời gian trả lời từng câu (ms) → attempt_answers.time_spent_ms (thống kê nhịp giây / câu)
  const times = useRef(new Map<string, number>());
  const submitted = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  // Thời gian học thực (giây): chỉ cộng khi tab đang hiển thị VÀ có thao tác trong 3 phút gần nhất (đọc lời giải vẫn tính,
  // treo tab đi chỗ khác thì không) — dùng cho phút học của kế hoạch về đích
  const activeSec = useRef(0);
  const lastAct = useRef(Date.now());
  const lastSaved = useRef(Date.now());
  // Máy chủ đã tự chốt phiên (im lặng quá 30 phút) → báo + mở phiên mới, không âm thầm mất câu trả lời
  const [closed, setClosed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const onSaveError = (e: unknown) => {
    if (e instanceof ApiError && e.code === 'ALREADY_SUBMITTED') {
      submitted.current = true;
      setClosed(true);
      return true;
    }
    return false;
  };
  useEffect(() => {
    const touch = () => (lastAct.current = Date.now());
    const it = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastAct.current < 180_000) {
        activeSec.current += 5;
        // nhịp lưu 5 phút/lần khi đang học (đọc đoạn dài, xem lời giải…) → máy chủ không coi phiên là bỏ dở
        if (Date.now() - lastSaved.current > 300_000) {
          dirty.current = true;
          persistRef.current();
        }
      }
    }, 5000);
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    window.addEventListener('scroll', touch, { passive: true });
    return () => {
      clearInterval(it);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
      window.removeEventListener('scroll', touch);
    };
  }, []);

  // Mỗi lần vào trang = một lượt luyện (exam_attempts mode PART_SESSION); câu sai được ghi vào Sổ tay lỗi sai khi kết thúc
  useEffect(() => {
    let alive = true;
    setSession(null);
    setError(null);
    setClosed(false);
    wrongKeys.current.clear();
    times.current.clear();
    submitted.current = false;
    activeSec.current = 0;
    lastAct.current = Date.now();
    lastSaved.current = Date.now();
    if (part === 'similar' && !similar?.questionIds?.length) {
      setError('Hãy chọn nhóm lỗi trong Sổ tay lỗi sai để luyện câu tương tự.');
      return;
    }
    (similar?.questionIds?.length ? startAttempt({ questionIds: similar.questionIds }) : startAttempt({ parts: [part], questionCount: SESSION_SIZE, examType: part.startsWith('VSTEP') ? 'VSTEP' : 'TOEIC' }))
      .then((r) => alive && setSession(r))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => {
      alive = false;
      // đổi Part / mở phiên mới trong ứng dụng: lưu nốt câu của phiên cũ TRƯỚC khi xoá dữ liệu phiên
      if (saveTimer.current) clearTimeout(saveTimer.current);
      persistRef.current(true);
    };
  }, [part, nonce]);

  const questions = session ? session.test.sections.flatMap((s) => s.questions) : [];
  /** Câu đã trả lời (lần chọn đầu): sai → đáp án đã chọn sai; còn lại = đúng (PracticeEngine buộc chọn đúng mới sang câu) */
  const answeredItems = () =>
    questions.filter((q) => times.current.has(q.id)).map((q) => ({ questionId: q.id, selectedKey: wrongKeys.current.get(q.id) ?? getCorrectKey(q), timeSpentMs: times.current.get(q.id) }));
  const spentSec = () => Math.max(activeSec.current, Math.round([...times.current.values()].reduce((a, ms) => a + Math.min(ms, 180_000), 0) / 1000));

  // Tự lưu từng câu ngay khi trả lời: thoát giữa chừng vẫn giữ kết quả — máy chủ tự chốt phiên sau 30 phút (stale-attempts.ts),
  // ghi phút học + câu sai đúng ngày đã học
  const persist = (beacon = false) => {
    if (!session || submitted.current || !dirty.current) return;
    const answers = answeredItems();
    if (!answers.length) return;
    dirty.current = false;
    lastSaved.current = Date.now();
    if (beacon) {
      const token = tokenStore.get()?.accessToken;
      void fetch(apiUrl(`/api/v1/learner/attempts/${session.attempt.id}/answers`), {
        method: 'PUT',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ answers, timeSpentSec: spentSec() }),
      }).catch(() => undefined);
    } else
      void saveAnswers(session.attempt.id, answers, spentSec()).catch((e) => {
        if (!onSaveError(e)) dirty.current = true;
      });
  };
  const schedulePersist = () => {
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    // chờ engine báo xong câu (đúng / sai) rồi mới lưu
    saveTimer.current = setTimeout(() => persist(), 1200);
  };
  const mistakeHinted = useRef(false);
  const persistRef = useRef(persist);
  persistRef.current = persist;
  useEffect(() => {
    const onHide = () => persistRef.current(true);
    const onVis = () => document.visibilityState === 'hidden' && persistRef.current(true);
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      // rời trang trong ứng dụng (chuyển route) → lưu nốt
      persistRef.current(true);
    };
  }, [session?.attempt.id]);
  const sel = session?.attempt.selection ?? null;
  const cnt = sel?.parts.reduce((a, p) => ({ NEW: a.NEW + p.counts.NEW, REVIEW: a.REVIEW + p.counts.REVIEW, REPEAT: a.REPEAT + p.counts.REPEAT }), { NEW: 0, REVIEW: 0, REPEAT: 0 });
  const PRIOR = { FULL: 'đề full gần nhất', GOAL: 'trình độ trong mục tiêu', NONE: 'mức trung bình' } as const;

  const finish = () => {
    if (!session || submitted.current) return;
    submitted.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    // Câu không sai = chọn đúng đáp án (PracticeEngine bắt buộc trả lời mới sang câu)
    const answers = questions.map((q) => ({ questionId: q.id, selectedKey: wrongKeys.current.get(q.id) ?? getCorrectKey(q), timeSpentMs: times.current.get(q.id) }));
    submitAttempt(session.attempt.id, answers, spentSec())
      .then((r) => r.xpGained && toast.success('Đã lưu kết quả luyện tập', `+${r.xpGained} điểm nỗ lực.`))
      .catch((e) => (onSaveError(e) ? undefined : toast.error('Chưa lưu được kết quả', errorMessage(e))));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap animate-fade-down">
        <Breadcrumb items={[{ label: 'Luyện tập', to: '/app/practice' }, { label: title }]} />
        {info && (
          <span className="sticker tilt-2 !text-[10px]">
            {info.questions} câu trong đề thật · {info.skill}
          </span>
        )}
      </div>
      {closed ? (
        <EmptyState
          title="Phiên luyện đã được tự lưu"
          description="Bạn rời phiên quá 30 phút nên hệ thống đã chốt các câu đã làm (phút học và câu sai đã được ghi lại). Bắt đầu phiên mới để luyện tiếp."
          action={<Button onClick={() => setNonce((n) => n + 1)}>Bắt đầu phiên mới</Button>}
        />
      ) : error ? (
        <EmptyState title="Chưa mở được phiên luyện" description={error} action={<Button to="/app/practice">Quay lại</Button>} />
      ) : !session ? (
        <p className="text-sm text-slate-500">Đang chọn câu hỏi…</p>
      ) : (
        <>
        {/* Cách chọn câu của phiên (practice-picker.ts): câu mới vừa sức + câu sai đến hạn ôn */}
        {sel && cnt && (
          <p className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-indigo-500/5 px-3 py-2 text-[12px] text-slate-600">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            {cnt.NEW > 0 && (
              <span>
                <b className="text-slate-900">{cnt.NEW} câu mới</b> độ khó vừa sức (≈ 70% đúng)
              </span>
            )}
            {cnt.REVIEW > 0 && (
              <span>
                <b className="text-amber-700">{cnt.REVIEW} câu ôn lại</b> từ Sổ tay lỗi sai
              </span>
            )}
            {cnt.REPEAT > 0 && (
              <span>
                <b className="text-slate-900">{cnt.REPEAT} câu làm lại</b> (đã làm hết câu mới)
              </span>
            )}
            <span className="text-slate-400">
              {sel.parts.some((p) => p.thetaN >= 10) ? `Độ khó tính theo ${Math.max(...sel.parts.map((p) => p.thetaN))} câu phần này bạn đã làm` : `Độ khó tạm tính theo ${PRIOR[sel.prior.source]}${sel.prior.score !== null ? ` (${sel.prior.score})` : ''} — làm thêm để chọn sát hơn`}
            </span>
          </p>
        )}
        <VocabCapture barClassName="mx-auto max-w-6xl">
        <PracticeEngine
          key={session.attempt.id}
          title={title}
          questions={questions}
          exitTo="/app/practice"
          onAnswerTimed={(id, ms) => {
            times.current.set(id, ms);
            schedulePersist();
          }}
          onMistakeRecorded={(qid, key) => {
            wrongKeys.current.set(qid, key);
            schedulePersist();
            // báo 1 lần mỗi phiên (toast mỗi câu sai che nút "Câu tiếp theo"); câu sai vào Sổ tay khi phiên được chốt
            if (!mistakeHinted.current) {
              mistakeHinted.current = true;
              toast.info('Câu sai sẽ vào Sổ tay lỗi sai', 'Khi kết thúc phiên (hoặc tự chốt sau 30 phút rời đi), các câu sai được đưa vào lịch ôn.');
            }
          }}
          onFinishPractice={finish}
          questionTag={(q) =>
            sel?.reasons[q.id] === 'REVIEW' ? (
              <Badge tone="amber" icon={<RotateCcw className="w-3 h-3" />} title="Bạn từng làm sai câu này — làm đúng 2 lần (cách nhau ≥ 20 giờ) để gỡ khỏi Sổ tay lỗi sai">
                Ôn lại câu từng sai
              </Badge>
            ) : null
          }
        />
        </VocabCapture>
        </>
      )}
    </div>
  );
};
