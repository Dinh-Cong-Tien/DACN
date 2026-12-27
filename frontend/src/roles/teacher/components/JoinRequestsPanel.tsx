import React, { useState } from 'react';
import { Check, Inbox, UserPlus, X } from 'lucide-react';
import { useClassCandidates, useClassJoinRequests, useDecideJoinRequest, useInviteCandidates } from '@/shared/api/teacher';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { Avatar, Modal, Textarea } from '@/shared/components/ui';
import { formatDate, formatDateTime } from '@/shared/utils';
import { Panel, Status, TBtn, tbl } from './TeacherKit';

/** Duyệt yêu cầu vào lớp (mã mời / xin vào) + mời học viên đã đăng ký khoá chưa có lớp */
export const JoinRequestsPanel: React.FC<{ classId: string; hasCourse: boolean }> = ({ classId, hasCourse }) => {
  const { data: requests = [], isLoading } = useClassJoinRequests(classId);
  const { data: candidates = [] } = useClassCandidates(classId, hasCourse);
  const decide = useDecideJoinRequest(classId);
  const invite = useInviteCandidates(classId);
  const [rejecting, setRejecting] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState('');

  const approve = (id: string, name: string) =>
    decide.mutate({ requestId: id, approve: true }, { onSuccess: () => toast.success('Đã nhận vào lớp', name), onError: (e) => toast.error('Chưa duyệt được', errorMessage(e)) });
  const reject = () => {
    if (!rejecting) return;
    decide.mutate(
      { requestId: rejecting.id, approve: false, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          toast.info('Đã từ chối yêu cầu', rejecting.name);
          setRejecting(null);
          setReason('');
        },
        onError: (e) => toast.error('Chưa từ chối được', errorMessage(e)),
      }
    );
  };
  const add = (id: string, name: string) =>
    invite.mutate([id], { onSuccess: () => toast.success('Đã thêm vào lớp', name), onError: (e) => toast.error('Chưa thêm được', errorMessage(e)) });

  return (
    <div className="space-y-5">
      <Panel title="Yêu cầu vào lớp" sub="Học viên nhập mã mời hoặc bấm “Xin vào lớp” — chỉ vào lớp khi bạn duyệt. Kiểm tra VIP / đăng ký khoá trước khi nhận." icon={Inbox} flush>
        {isLoading ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Đang tải…</p>
        ) : requests.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Không có yêu cầu nào đang chờ.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={tbl.table}>
              <thead className={tbl.thead}>
                <tr>
                  <th className={tbl.th}>Học viên</th>
                  <th className={tbl.th}>Căn cứ</th>
                  <th className={tbl.th}>Gửi lúc</th>
                  <th className={tbl.th} />
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id} className={tbl.tr}>
                    <td className={tbl.td}>
                      <div className="flex items-center gap-3">
                        <Avatar name={r.name} src={r.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{r.name}</p>
                          <p className="text-[12px] text-slate-500">{r.email}</p>
                          {r.note && <p className="mt-0.5 text-[12px] italic text-slate-600">{`“${r.note}”`}</p>}
                        </div>
                      </div>
                    </td>
                    <td className={tbl.td}>
                      <div className="flex flex-col gap-1">
                        <Status tone={r.vip ? 'green' : 'gray'}>{r.vip ? 'Có gói VIP' : 'Chưa có VIP'}</Status>
                        <Status tone={r.enrolledCourse ? 'green' : 'amber'}>{r.enrolledCourse ? 'Đã đăng ký khoá' : 'Chưa đăng ký khoá'}</Status>
                        {r.otherClasses.length > 0 && <Status tone="amber">{`Đang học lớp ${r.otherClasses.join(', ')}`}</Status>}
                        <span className="text-[12px] text-slate-500">{r.via === 'CODE' ? 'Nhập mã mời' : 'Xin vào từ danh sách lớp'}</span>
                      </div>
                    </td>
                    <td className={`${tbl.td} whitespace-nowrap text-[13px] text-slate-600`}>{formatDateTime(r.createdAt)}</td>
                    <td className={`${tbl.td} text-right`}>
                      <div className="flex justify-end gap-2">
                        <TBtn size="sm" variant="ghost" icon={<X />} disabled={decide.isPending} onClick={() => setRejecting({ id: r.id, name: r.name })}>
                          Từ chối
                        </TBtn>
                        <TBtn size="sm" variant="primary" icon={<Check />} disabled={decide.isPending} onClick={() => approve(r.id, r.name)}>
                          Duyệt
                        </TBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {hasCourse && (
        <Panel title="Học viên của khoá chưa có lớp" sub="Đã đăng ký khoá học của lớp này nhưng chưa vào lớp nào. Khi bạn mở lớp mới họ đã được thông báo; có thể thêm thẳng vào lớp." icon={UserPlus} flush>
          {candidates.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">Không còn học viên nào của khoá chưa có lớp.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className={tbl.table}>
                <thead className={tbl.thead}>
                  <tr>
                    <th className={tbl.th}>Học viên</th>
                    <th className={tbl.th}>Gói</th>
                    <th className={tbl.th}>Đăng ký khoá</th>
                    <th className={tbl.th}>Tiến độ</th>
                    <th className={tbl.th} />
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c) => (
                    <tr key={c.id} className={tbl.tr}>
                      <td className={tbl.td}>
                        <div className="flex items-center gap-3">
                          <Avatar name={c.name} src={c.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">{c.name}</p>
                            <p className="text-[12px] text-slate-500">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className={tbl.td}>
                        <Status tone={c.vip ? 'green' : 'gray'}>{c.vip ? 'VIP' : 'Miễn phí'}</Status>
                      </td>
                      <td className={`${tbl.td} text-[13px] text-slate-600`}>{formatDate(c.enrolledAt)}</td>
                      <td className={`${tbl.td} text-[13px] text-slate-600`}>{`${Math.round(c.progressPct)}%`}</td>
                      <td className={`${tbl.td} text-right`}>
                        {c.pending ? (
                          <span className="text-[13px] font-medium text-amber-600">Đang xin vào ↑</span>
                        ) : (
                          <TBtn size="sm" icon={<UserPlus />} disabled={invite.isPending} onClick={() => add(c.id, c.name)}>
                            Thêm vào lớp
                          </TBtn>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title={`Từ chối ${rejecting?.name ?? ''}`}
        description="Lý do sẽ được gửi kèm thông báo cho học viên (không bắt buộc)."
        footer={
          <>
            <TBtn variant="ghost" onClick={() => setRejecting(null)}>
              Huỷ
            </TBtn>
            <TBtn variant="primary" onClick={reject} disabled={decide.isPending}>
              Từ chối
            </TBtn>
          </>
        }
      >
        <Textarea label="Lý do" placeholder="Vd. Bạn chưa đăng ký khoá học này — liên hệ trung tâm để đăng ký." maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
};
