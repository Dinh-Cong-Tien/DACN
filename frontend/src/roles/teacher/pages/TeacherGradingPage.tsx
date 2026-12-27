import React, { useEffect, useMemo, useState } from 'react';
import { AiFeedbackPanel } from '@/shared/components/ai/AiFeedbackPanel';
import { useNavigate, useParams } from 'react-router-dom';
import { Bot, Mic } from 'lucide-react';
import { useAiStatus } from '@/shared/api/aiGrading';
import { useDocumentTitle } from '@/shared/hooks';
import { toast } from '@/shared/stores/uiStore';
import { errorMessage } from '@/shared/api/client';
import { bandOf, teacherApi, useGradingQueue, useTeacherMutation, type GradingCriterion } from '@/shared/api/teacher';
import type { Submission } from '@/shared/types';
import { cn, formatDateTime } from '@/shared/utils';
import { Avatar } from '@/shared/components/ui';
import { Panel, Status, TBtn, TPageHead, TTabs, inputCls } from '../components/TeacherKit';
import { TError, TLoading } from '../components/TeacherState';

const FEEDBACK_BANK = {
  ESSAY: ['Bố cục rõ, đủ mở bài – thân bài – kết bài.', 'Cần thêm ví dụ cụ thể cho mỗi luận điểm.', 'Chú ý chia động từ và mạo từ.', 'Dùng câu phức nhiều hơn để tăng điểm ngữ pháp.'],
  SPEAKING: ['Nói khá trôi chảy, ít ngập ngừng.', 'Chú ý âm cuối /s/, /t/, /d/.', 'Nên đưa lý do rồi mới so sánh các phương án.', 'Từ vựng còn lặp, thử dùng từ đồng nghĩa.'],
} as const;

const SCORE_STEPS = Array.from({ length: 21 }, (_, i) => i / 2);
const STATUS_TEXT: Record<Submission['status'], [ 'amber' | 'red' | 'green', string]> = { PENDING: ['amber', 'Chờ chấm'], LATE: ['red', 'Nộp muộn'], GRADED: ['green', 'Đã chấm'] };

/** Điểm bài = trung bình có trọng số các tiêu chí, làm tròn 0,5 (khớp cách backend tính) */
const weightedAvg = (criteria: GradingCriterion[], scores: Record<string, number>) => {
  const w = criteria.reduce((a, c) => a + (c.weight ?? 1), 0);
  return w ? Math.round((criteria.reduce((a, c) => a + scores[c.key] * (c.weight ?? 1), 0) / w) * 2) / 2 : 0;
};

/** Bàn chấm bài tự luận: đề bài đúng như học viên đã làm (Luyện Viết / Luyện Nói), chấm theo cùng bộ tiêu chí học viên nhìn thấy */
export const TeacherGradingPage: React.FC = () => {
  useDocumentTitle('Chấm bài');
  const { submissionId } = useParams();
  const navigate = useNavigate();
  const { data: subs = [], isLoading, error, refetch } = useGradingQueue('all');
  const [tab, setTab] = useState<'TODO' | 'GRADED'>('TODO');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState('');
  const grade = useTeacherMutation((v: { id: string; criteria: Record<string, number>; feedback: string; release: boolean }) => teacherApi.grade(v.id, { criteria: v.criteria, feedback: v.feedback || null, release: v.release }));

  // AI chấm trước: các bài đang chờ chưa có bản chấm AI → giáo viên chỉ cần duyệt / chỉnh điểm
  const { data: aiStatus } = useAiStatus();
  const [pregrading, setPregrading] = useState(false);
  const waitingAi = subs.filter((s) => s.status !== 'GRADED' && !(s as Submission & { ai?: unknown }).ai).length;
  const pregrade = async () => {
    setPregrading(true);
    try {
      let r = await teacherApi.aiPregrade({ limit: 10 });
      // chạy nền phía máy chủ → hỏi tiến độ tới khi xong (tối đa ~5 phút)
      for (let i = 0; r.running && i < 150; i++) {
        await new Promise((ok) => setTimeout(ok, 2000));
        r = (await teacherApi.aiPregradeStatus()) ?? { ...r, running: false };
        if (i % 3 === 2) void refetch();
      }
      if (r.running) return void toast.info('AI vẫn đang chấm', `Đã xong ${r.graded}/${r.total} bài — tải lại trang sau ít phút.`);
      if (r.failed.length) toast.warning(`AI đã chấm ${r.graded} bài, lỗi ${r.failed.length} bài`, r.failed[0].error);
      else toast.success(`AI đã chấm trước ${r.graded} bài`, r.remaining ? `Còn ${r.remaining} bài chờ — bấm tiếp để chấm.` : 'Mở từng bài để duyệt điểm gợi ý.');
      void refetch();
    } catch (e) {
      toast.error('AI chưa chấm được', errorMessage(e));
    } finally {
      setPregrading(false);
    }
  };

  const inTab = (s: Submission) => (tab === 'GRADED' ? s.status === 'GRADED' : s.status !== 'GRADED');
  const list = subs.filter(inTab).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const selected = useMemo(() => subs.find((s) => s.id === submissionId) ?? list[0], [subs, submissionId, list]);
  const criteria = selected?.rubric?.criteria ?? [];
  const wordCount = selected?.type === 'ESSAY' && selected.content ? selected.content.trim().split(/\s+/).length : 0;
  const minWords = selected?.minWords;
  const filled = criteria.length > 0 && criteria.every((c) => scores[c.key] !== undefined);
  const avg = filled ? weightedAvg(criteria, scores) : null;

  // Đổi bài: nạp lại điểm từng tiêu chí / nhận xét đã lưu
  useEffect(() => {
    setFeedback(selected?.feedback ?? '');
    setScores(selected?.criteriaScores ?? {});
  }, [selected?.id, selected?.criteriaScores]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (id: string) => navigate(`/teacher/grading/${encodeURIComponent(id)}`);

  const save = (release: boolean) => {
    if (!selected || avg === null) return toast.error('Chưa chấm đủ tiêu chí', `Chọn điểm cho cả ${criteria.length} tiêu chí.`);
    const cur = selected;
    const nextSub = list.find((s) => s.id !== cur.id);
    grade.mutate(
      { id: cur.id, criteria: scores, feedback: feedback.trim(), release },
      {
        onSuccess: (r) => {
          toast.success(release ? 'Đã trả bài' : 'Đã lưu nháp điểm', `${cur.studentName} · ${avg}/10${release ? ' · học viên nhận được thông báo' : ''}${r.reviewSampled ? ' · bài được chọn để trưởng bộ môn kiểm định' : ''}`);
          if (release && nextSub && tab === 'TODO') go(nextSub.id);
        },
        onError: (e) => {
          // bài vừa bị khoá (kiểm định / phúc khảo) → tải lại để hiện trạng thái khoá
          const code = (e as { code?: string })?.code;
          if (code === 'REVIEW_LOCKED' || code === 'APPEAL_OPEN' || code === 'SUPERSEDED') void refetch();
          toast.error('Không lưu được điểm', errorMessage(e));
        },
      }
    );
  };

  if (isLoading) return <TLoading />;
  if (error) return <TError error={error} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <TPageHead
        eyebrow="Giảng dạy"
        title="Bàn chấm bài"
        sub="Bài Viết và bài Nói học viên nộp từ bài tập được giao. Bài trắc nghiệm, ngữ pháp, từ vựng được chấm tự động."
        actions={
          aiStatus?.enabled && waitingAi > 0 ? (
            <TBtn icon={<Bot />} disabled={pregrading} onClick={() => void pregrade()} title="AI chấm nháp theo rubric (tối đa 10 bài / lần) — điểm chỉ là gợi ý, bạn duyệt rồi mới trả điểm">
              {pregrading ? 'AI đang chấm…' : `AI chấm trước ${Math.min(10, waitingAi)}/${waitingAi} bài`}
            </TBtn>
          ) : undefined
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Panel flush className="lg:sticky lg:top-20">
          <div className="px-4 pt-2">
            <TTabs
              value={tab}
              onChange={(k) => setTab(k as typeof tab)}
              items={[
                { key: 'TODO', label: 'Cần chấm', count: subs.filter((s) => s.status !== 'GRADED').length },
                { key: 'GRADED', label: 'Đã chấm', count: subs.filter((s) => s.status === 'GRADED').length },
              ]}
            />
          </div>
          {list.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">{tab === 'TODO' ? 'Không còn bài nào chờ chấm.' : 'Chưa có bài nào đã chấm.'}</p>
          ) : (
            <ul className="max-h-[65vh] divide-y divide-slate-100 overflow-y-auto">
              {list.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => go(s.id)} className={cn('flex w-full items-start gap-3 px-4 py-3 text-left transition-colors', selected?.id === s.id ? 'bg-indigo-500/[0.06]' : 'hover:bg-slate-50')}>
                    <Avatar name={s.studentName} src={s.avatarUrl} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-900">{s.studentName}</span>
                        {s.score !== undefined ? <span className="text-[13px] tabular-nums text-slate-700">{s.score}</span> : <span className="shrink-0 text-[12px] text-slate-500">{s.type === 'ESSAY' ? 'Viết' : 'Nói'}</span>}
                      </span>
                      <span className="block truncate text-[12px] text-slate-500">{s.assignmentTitle}</span>
                      <span className={cn('block text-[12px]', s.status === 'LATE' || s.late ? 'text-rose-600' : 'text-slate-400')}>
                        {s.status === 'LATE' || s.late ? 'Nộp muộn · ' : ''}
                        {s.submittedAt ? formatDateTime(s.submittedAt) : ''}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {selected ? (
          <div className="min-w-0 space-y-6" key={selected.id}>
            <Panel
              title={selected.assignmentTitle}
              sub={`${selected.studentName}${selected.className ? ` · ${selected.className}` : ''}${selected.submittedAt ? ` · nộp lúc ${formatDateTime(selected.submittedAt)}` : ''}`}
              action={<Status tone={STATUS_TEXT[selected.status][0]}>{STATUS_TEXT[selected.status][1]}</Status>}
            >
              {selected.prompt && (
                <div className="mb-4 rounded-md bg-slate-50 px-4 py-3">
                  <p className="text-[12px] font-medium text-slate-500">
                    Đề bài · {selected.type === 'ESSAY' ? 'Viết' : 'Nói'}
                    {minWords ? ` · tối thiểu ${minWords} từ` : ''}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800">{selected.prompt}</p>
                  {selected.promptImageUrl && <img src={selected.promptImageUrl} alt="Hình của đề" className="mt-3 max-h-56 rounded-md border border-slate-200" />}
                </div>
              )}

              {selected.type === 'ESSAY' ? (
                <div>
                  <div className="mb-2 flex items-center justify-between text-[13px] text-slate-500">
                    <span>Bài làm</span>
                    <span className={cn('tabular-nums', minWords && wordCount < minWords && 'text-rose-600')}>
                      {wordCount} từ{minWords && wordCount < minWords ? ` · thiếu ${minWords - wordCount} từ` : ''}
                    </span>
                  </div>
                  <div className="max-h-96 overflow-y-auto whitespace-pre-line rounded-md border border-slate-200 px-5 py-4 font-serif text-[15px] leading-[1.85] text-slate-800">{selected.content || <span className="font-sans text-sm text-slate-400">Học viên chưa nhập nội dung.</span>}</div>
                </div>
              ) : (
                <div className="flex items-center gap-4 rounded-md border border-slate-200 px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                    <Mic className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {selected.audioUrl ? <audio controls src={selected.audioUrl} className="w-full" /> : <p className="text-sm text-slate-500">Không có file ghi âm.</p>}
                    {selected.content && <p className="mt-1 text-[12px] text-slate-500">{selected.content}</p>}
                  </div>
                </div>
              )}
            </Panel>

            {selected.ai && (
              <div className="space-y-2">
                <AiFeedbackPanel data={selected.ai} exam={selected.rubric?.name?.startsWith('TOEIC') ? 'TOEIC' : 'VSTEP'} compact text={selected.type === 'ESSAY' ? selected.content ?? undefined : undefined} title="Gợi ý chấm của AI (Gemini)" />
                {criteria.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const ai = selected.ai!;
                      setScores(Object.fromEntries(criteria.map((c) => [c.key, ai.criteria.find((x) => x.key === c.key)?.score ?? scores[c.key]]).filter(([, v]) => v !== undefined)) as Record<string, number>);
                      if (!feedback.trim()) setFeedback(ai.overall);
                    }}
                    className="text-[13px] font-semibold text-indigo-700 hover:underline"
                  >
                    Dùng điểm AI làm điểm khởi đầu (vẫn chỉnh được trước khi lưu)
                  </button>
                )}
              </div>
            )}

            <Panel title="Chấm điểm" sub={`${selected.rubric ? `${selected.rubric.name} · ` : ''}Thang 0–10 cho mỗi tiêu chí, điểm bài là trung bình ${criteria.length} tiêu chí (làm tròn 0,5).${selected.maxScore && selected.maxScore !== 10 ? ` Quy về thang ${selected.maxScore} của bài giao.` : ''}`}>
              {criteria.length === 0 && <p className="mb-4 rounded-md bg-amber-500/10 px-3 py-2 text-[13px] text-amber-800">Chưa cấu hình bộ tiêu chí chấm cho loại bài này.</p>}
              <div className="overflow-hidden rounded-md border border-slate-200">
                {criteria.map((c, i) => (
                  <div key={c.key} className={cn('flex items-center justify-between gap-4 px-4 py-2.5', i > 0 && 'border-t border-slate-100')}>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{c.label}</p>
                      <p className="text-[12px] text-slate-500">{c.desc}</p>
                      {/* mô tả mức điểm đang chọn — chấm theo cùng thang mô tả với AI và trưởng bộ môn */}
                      {bandOf(c.bands, scores[c.key]) && (
                        <p className="mt-0.5 text-[12px] text-indigo-700">
                          Mức {bandOf(c.bands, scores[c.key])!.min}–{bandOf(c.bands, scores[c.key])!.max}: {bandOf(c.bands, scores[c.key])!.text}
                        </p>
                      )}
                    </div>
                    <select value={scores[c.key] ?? ''} onChange={(e) => setScores((s) => ({ ...s, [c.key]: Number(e.target.value) }))} className={cn(inputCls, 'w-24 text-right tabular-nums')} aria-label={c.label}>
                      <option value="" disabled>
                        —
                      </option>
                      {SCORE_STEPS.map((v) => (
                        <option key={v} value={v}>
                          {v.toFixed(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5">
                  <p className="text-sm font-medium text-slate-900">Điểm bài</p>
                  <p className="w-24 pr-3 text-right text-lg font-semibold tabular-nums text-slate-900">{avg === null ? '—' : avg.toFixed(1)}</p>
                </div>
              </div>

              <label className="mt-5 block">
                <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Nhận xét cho học viên</span>
                <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={4} placeholder="Điểm làm tốt, lỗi cần sửa, việc nên luyện thêm" className={cn(inputCls, 'h-auto w-full py-2 leading-relaxed')} />
              </label>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <span className="text-[12px] text-slate-500">Chèn nhanh:</span>
                {FEEDBACK_BANK[selected.type === 'SPEAKING' ? 'SPEAKING' : 'ESSAY'].map((f) => (
                  <button key={f} type="button" onClick={() => setFeedback((v) => (v ? `${v} ${f}` : f))} className="text-[12px] text-indigo-700 hover:underline">
                    {f}
                  </button>
                ))}
              </div>

              {selected.locked && (
                <p className="mt-5 rounded-md bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
                  Bài đã được trưởng bộ môn kiểm định / phúc khảo — điểm đã chốt, không chấm lại được. Cần sửa điểm: đề nghị trưởng bộ môn xử lý qua phúc khảo.
                </p>
              )}
              {!selected.locked && selected.draft && (
                <p className="mt-5 rounded-md bg-slate-50 px-4 py-2 text-[12px] text-slate-600">Đang mở bản nháp — học viên vẫn thấy điểm đã trả trước đó cho tới khi bạn bấm “Cập nhật điểm”.</p>
              )}
              <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
                <TBtn onClick={() => save(false)} disabled={grade.isPending || !!selected.locked}>
                  Lưu nháp
                </TBtn>
                <TBtn variant="primary" onClick={() => save(true)} disabled={grade.isPending || !!selected.locked}>
                  {grade.isPending ? 'Đang lưu…' : selected.status === 'GRADED' ? 'Cập nhật điểm' : 'Trả bài'}
                </TBtn>
              </div>
            </Panel>
          </div>
        ) : (
          <Panel>
            <p className="py-10 text-center text-sm text-slate-500">{subs.length ? 'Chọn một bài ở danh sách bên trái để chấm.' : 'Chưa có bài Viết / Nói nào học viên nộp. Bài nộp từ bài tập được giao và bài tự luyện của học viên trong lớp sẽ hiện ở đây.'}</p>
          </Panel>
        )}
      </div>
    </div>
  );
};
