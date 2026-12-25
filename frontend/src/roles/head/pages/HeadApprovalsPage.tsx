import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckSquare, Check, Clock, X, Eye, FileText, Database, Video, Newspaper } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { toast } from '@/shared/stores/uiStore';
import { headApi, useHeadApprovals, useHeadInvalidate, type HeadApproval } from '@/shared/api/head';
import { errorMessage } from '@/shared/api/client';
import type { ApprovalRequest } from '@/shared/types';
import { cn, timeAgo, formatDateTime } from '@/shared/utils';
import { Avatar, Button, EmptyState, Modal, Textarea } from '@/shared/components/ui';
import { Figures, IconTile, Panel, Status, TBtn, TPageHead, TTabs, type Tone } from '@/roles/teacher/components/TeacherKit';

const TYPE: Record<ApprovalRequest['type'], { label: string; tone: Tone; icon: React.ElementType; cls: string }> = {
  TEST: { label: 'Đề thi', tone: 'indigo', icon: FileText, cls: 'bg-indigo-500/10 text-indigo-700' },
  QUESTION: { label: 'Câu hỏi', tone: 'violet', icon: Database, cls: 'bg-violet-500/10 text-violet-700' },
  LESSON: { label: 'Bài giảng', tone: 'sky', icon: Video, cls: 'bg-sky-500/10 text-sky-700' },
  POST: { label: 'Bài viết', tone: 'amber', icon: Newspaper, cls: 'bg-amber-500/15 text-amber-800' },
};

const EMPTY: HeadApproval[] = [];

/** Nội dung cần thẩm định: lựa chọn, đáp án đúng, lời giải của từng câu (đề → mọi câu) */
const ApprovalContent: React.FC<{ type: string; id: string }> = ({ type, id }) => {
  const enabled = ['QUESTION', 'TEST', 'PASSAGE'].includes(type);
  const { data, isLoading, isError } = useQuery({ queryKey: ['head', 'approval-detail', type, id], queryFn: () => headApi.approvalDetail(type, id), enabled });
  if (!enabled) return null;
  if (isLoading) return <p className="text-xs text-slate-500">Đang tải nội dung…</p>;
  if (isError || !data) return <p className="text-xs text-rose-600">Chưa tải được nội dung câu hỏi.</p>;
  const noExp = data.questions.filter((q) => !q.hasExplanation && q.options.length > 0).length;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700">
        {data.questions.length} câu{noExp ? ` · ${noExp} câu trắc nghiệm chưa có lời giải` : ' · đủ lời giải'}
      </p>
      <ol className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
        {data.questions.map((q, i) => (
          <li key={q.id} className="rounded-xl border border-slate-200 p-3">
            <p className="text-[12px] text-slate-500">
              Câu {i + 1} · {q.part.replace(/^TOEIC_P/, 'Part ').replace(/^VSTEP_/, 'VSTEP ').replace(/_/g, ' ')}
              {q.passageTitle ? ` · ${q.passageTitle}` : ''}
            </p>
            <p className="mt-1 whitespace-pre-line text-slate-900">{q.stem}</p>
            {q.options.length > 0 && (
              <ul className="mt-1.5 grid gap-1">
                {q.options.map((o) => (
                  <li key={o.key} className={cn('flex gap-2 rounded-md px-2 py-1 text-[13px]', o.key === q.correctAnswer ? 'bg-emerald-500/10 font-medium text-emerald-800' : 'text-slate-600')}>
                    <span className="w-4 font-semibold">{o.key}</span>
                    <span className="flex-1">{o.text || '—'}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className={cn('mt-1.5 border-t border-slate-100 pt-1.5 text-[12px]', q.explanation ? 'text-slate-600' : 'text-amber-700')}>{q.explanation || 'Chưa có lời giải'}</p>
          </li>
        ))}
      </ol>
    </div>
  );
};

export const HeadApprovalsPage: React.FC = () => {
  useDocumentTitle('Phê duyệt học liệu');
  const { data, isLoading } = useHeadApprovals();
  const refresh = useHeadInvalidate();
  const items = data ?? EMPTY;
  const avatarOf = useMemo(() => {
    const m = new Map<string, string | undefined>();
    for (const a of items) if (a.authorAvatar && !m.has(a.author)) m.set(a.author, a.authorAvatar);
    return m;
  }, [items]);
  const authorAvatar = (name: string) => avatarOf.get(name);
  const typeOf = (a: ApprovalRequest) => (a as HeadApproval).resourceType ?? a.type;
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<ApprovalRequest['status']>('PENDING');
  const [detail, setDetail] = useState<ApprovalRequest | null>(null);
  const [rejecting, setRejecting] = useState<ApprovalRequest | null>(null);
  const [reason, setReason] = useState('');

  const list = items.filter((a) => a.status === tab);
  // hàng chờ có thể hàng nghìn mục → hiện dần từng trang (vẽ hết làm trang đứng hình)
  const PAGE = 40;
  const [shown, setShown] = useState(PAGE);
  const count = (s: ApprovalRequest['status']) => items.filter((a) => a.status === s).length;

  const approve = async (a: ApprovalRequest) => {
    setBusy(true);
    try {
      await headApi.approve(typeOf(a), a.id);
      setDetail(null);
      toast.success('Đã phê duyệt', `${a.title} đã được xuất bản cho học viên.`);
      await refresh();
    } catch (e) {
      toast.error('Không phê duyệt được', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const reject = async () => {
    if (!rejecting) return;
    if (!reason.trim()) return toast.error('Vui lòng nhập lý do từ chối');
    setBusy(true);
    try {
      await headApi.reject(typeOf(rejecting), rejecting.id, reason.trim());
      toast.info('Đã từ chối', `${rejecting.author} sẽ nhận được phản hồi.`);
      setRejecting(null);
      setDetail(null);
      setReason('');
      await refresh();
    } catch (e) {
      toast.error('Không từ chối được', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <TPageHead eyebrow="Học liệu" title="Phê duyệt học liệu" sub="Thẩm định đề kiểm tra, câu hỏi, bài giảng và bài viết do giáo viên gửi lên trước khi xuất bản tới học viên." />
      <Figures
        items={[
          { label: 'Chờ duyệt', value: count('PENDING'), note: 'cần thẩm định', icon: Clock, tone: 'amber' },
          { label: 'Đã duyệt', value: count('APPROVED'), note: 'đã xuất bản', icon: CheckSquare, tone: 'emerald' },
          { label: 'Từ chối', value: count('REJECTED'), note: 'trả lại giáo viên', icon: X, tone: 'rose' },
        ]}
      />
      <TTabs
        value={tab}
        onChange={(k) => {
          setTab(k as ApprovalRequest['status']);
          setShown(PAGE);
        }}
        items={[
          { key: 'PENDING', label: 'Chờ duyệt', count: count('PENDING') },
          { key: 'APPROVED', label: 'Đã duyệt', count: count('APPROVED') },
          { key: 'REJECTED', label: 'Từ chối', count: count('REJECTED') },
        ]}
      />

      {list.length === 0 ? (
        <Panel>
          <EmptyState icon={<CheckSquare />} title={isLoading ? "Đang tải…" : "Không có yêu cầu"} description={isLoading ? "" : "Chưa có học liệu nào ở trạng thái này."} />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {list.slice(0, shown).map((a) => {
            const t = TYPE[a.type];
            return (
              <section key={`${a.id}-${a.status}-${a.submittedAt}`} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-16px_rgba(16,24,40,0.12)] transition-shadow hover:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_16px_32px_-16px_rgba(16,24,40,0.2)]">
                <div className="flex flex-1 items-start gap-4 p-5">
                  <IconTile icon={t.icon} tone={t.tone} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className={cn('rounded-md px-2 py-0.5 font-semibold', t.cls)}>{t.label}</span>
                      <span title={formatDateTime(a.submittedAt)}>{timeAgo(a.submittedAt)}</span>
                    </div>
                    <h3 className="mt-2 font-display text-[17px] font-bold leading-snug text-slate-900">{a.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{a.summary}</p>
                    {a.status === 'REJECTED' && (a as HeadApproval).note && (
                      <p className="mt-2 border-l-2 border-rose-300 pl-3 text-[13px] text-slate-700">
                        <span className="text-slate-500">Lý do từ chối{(a as HeadApproval).reviewer ? ` (${(a as HeadApproval).reviewer})` : ''}:</span> {(a as HeadApproval).note}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={a.author} src={authorAvatar(a.author)} size="sm" />
                    <div className="leading-tight">
                      <p className="text-[13px] font-semibold text-slate-800">{a.author}</p>
                      <p className="text-xs text-slate-500">Người soạn</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <TBtn size="sm" variant="ghost" icon={<Eye />} onClick={() => setDetail(a)}>
                      Chi tiết
                    </TBtn>
                    {a.status === 'PENDING' ? (
                      <>
                        <TBtn size="sm" icon={<X />} onClick={() => setRejecting(a)}>
                          Từ chối
                        </TBtn>
                        <TBtn size="sm" variant="primary" icon={<Check />} disabled={busy} onClick={() => void approve(a)}>
                          Phê duyệt
                        </TBtn>
                      </>
                    ) : (
                      <Status tone={a.status === 'APPROVED' ? 'green' : 'red'}>{a.status === 'APPROVED' ? 'Đã duyệt' : 'Đã từ chối'}</Status>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
      {list.length > shown && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-slate-500">
            Đang hiện {shown.toLocaleString('vi-VN')} / {list.length.toLocaleString('vi-VN')} mục
          </p>
          <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
            Xem thêm {Math.min(PAGE, list.length - shown)} mục
          </Button>
        </div>
      )}

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.title}
        description={detail ? `${TYPE[detail.type].label} · gửi bởi ${detail.author} · ${timeAgo(detail.submittedAt)}` : ''}
        size="lg"
        footer={
          detail?.status === 'PENDING' ? (
            <>
              <Button variant="outline" onClick={() => setRejecting(detail)}>
                Từ chối
              </Button>
              <Button variant="success" loading={busy} onClick={() => detail && void approve(detail)}>
                Phê duyệt
              </Button>
            </>
          ) : undefined
        }
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border-l-4 border-indigo-400 bg-indigo-500/[0.05] p-4 leading-relaxed">{detail.summary}</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Loại học liệu', TYPE[detail.type].label],
                ['Trạng thái', detail.status === 'PENDING' ? 'Chờ duyệt' : detail.status === 'APPROVED' ? 'Đã duyệt' : 'Từ chối'],
                ['Tác giả', detail.author],
                ['Mã yêu cầu', detail.id.toUpperCase()],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <p className="text-xs text-slate-500">{k}</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{v}</p>
                </div>
              ))}
            </div>
            {detail.status === 'PENDING' && <ApprovalContent type={typeOf(detail)} id={detail.id} />}
            <p className="text-xs text-slate-600">Checklist thẩm định: đúng format đề thi · không trùng lặp ngân hàng · có lời giải · độ khó phù hợp mục tiêu.</p>
          </div>
        )}
      </Modal>

      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Từ chối học liệu"
        description={rejecting?.title}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejecting(null)}>
              Huỷ
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void reject()}>
              Xác nhận từ chối
            </Button>
          </>
        }
      >
        <Textarea label="Lý do / yêu cầu chỉnh sửa" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: Trùng đề ETS 2023, cần biên soạn lại câu 5–10..." />
      </Modal>
    </div>
  );
};
