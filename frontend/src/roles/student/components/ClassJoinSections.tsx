import React, { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Clock3, Hourglass, MapPin, UserRound, Users, XCircle } from 'lucide-react';
import type { OpenClassDto } from '@toeic-vstep/shared';
import { useCancelJoinRequest, useMyJoinRequests, useOpenClasses, useRequestJoinClass } from '@/shared/api/learner';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { formatDate, formatDateTime } from '@/shared/utils';

/** Yêu cầu vào lớp của học viên: đang chờ (huỷ được) + bị từ chối kèm lý do. Được duyệt → làm mới danh sách lớp. */
export const MyJoinRequests: React.FC<{ classIds: string[] }> = ({ classIds }) => {
  const qc = useQueryClient();
  const { data = [] } = useMyJoinRequests();
  const cancel = useCancelJoinRequest();
  // giáo viên vừa duyệt (lớp chưa có trong "Lớp của tôi") → tải lại lớp + bài tập
  const seen = useRef(new Set<string>());
  useEffect(() => {
    const fresh = data.filter((r) => r.status === 'APPROVED' && !classIds.includes(r.classId) && !seen.current.has(r.id));
    if (!fresh.length) return;
    fresh.forEach((r) => seen.current.add(r.id));
    void qc.invalidateQueries({ queryKey: ['learner', 'classes'] });
    void qc.invalidateQueries({ queryKey: ['learner', 'assignments'] });
  }, [data, classIds, qc]);
  // bị từ chối nhưng đã gửi lại / đã vào lớp đó → ẩn yêu cầu cũ (danh sách đã sắp mới nhất trước)
  const shown = data.filter((r, i) => r.status === 'PENDING' || (r.status === 'REJECTED' && !classIds.includes(r.classId) && !data.slice(0, i).some((x) => x.classId === r.classId)));
  if (!shown.length) return null;
  return (
    <section>
      <h2 className="text-[17px] font-semibold text-slate-900">Yêu cầu vào lớp</h2>
      <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {shown.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            {r.status === 'PENDING' ? <Hourglass className="h-4 w-4 shrink-0 text-amber-500" /> : <XCircle className="h-4 w-4 shrink-0 text-rose-500" />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">
                {r.className}
                {r.courseTitle && <span className="font-normal text-slate-500">{` · ${r.courseTitle}`}</span>}
              </p>
              <p className="text-[12px] text-slate-500">
                {r.status === 'PENDING'
                  ? `Đang chờ GV ${r.teacherName} duyệt · gửi ${formatDateTime(r.createdAt)}`
                  : `GV ${r.teacherName} chưa duyệt${r.reason ? `: ${r.reason}` : ''}`}
              </p>
            </div>
            {r.status === 'PENDING' && (
              <button
                type="button"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate(r.id, { onSuccess: () => toast.info('Đã huỷ yêu cầu', r.className), onError: (e) => toast.error('Chưa huỷ được', errorMessage(e)) })}
                className="h-8 rounded-md px-2.5 text-[13px] text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-900"
              >
                Huỷ yêu cầu
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const OpenClassCard: React.FC<{ c: OpenClassDto }> = ({ c }) => {
  const request = useRequestJoinClass();
  const send = () =>
    request.mutate(
      { classId: c.id },
      {
        onSuccess: () => toast.success('Đã gửi yêu cầu vào lớp', `${c.name} — giáo viên duyệt xong bạn sẽ nhận thông báo.`),
        onError: (e) => toast.error('Chưa gửi được', errorMessage(e)),
      }
    );
  const full = !!c.maxStudents && c.studentsCount >= c.maxStudents;
  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-[12px] text-slate-500">{c.course?.title}</p>
      <h3 className="mt-0.5 text-[16px] font-semibold text-slate-900">
        {c.name}
        {c.level && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 align-middle text-[11px] font-semibold text-slate-600">{c.level}</span>}
      </h3>
      <dl className="mt-2 space-y-1 text-[13px] text-slate-600">
        <div className="flex items-center gap-2"><UserRound className="h-3.5 w-3.5 text-slate-400" />{`GV ${c.teacherName}`}</div>
        {c.schedule && <div className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-slate-400" />{c.schedule}</div>}
        {c.startDate && <div className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 text-slate-400" />{`Khai giảng ${formatDate(c.startDate)}`}</div>}
        {c.room && <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400" />{c.room}</div>}
        <div className="flex items-center gap-2"><Users className="h-3.5 w-3.5 text-slate-400" />{c.maxStudents ? `${c.studentsCount}/${c.maxStudents} học viên` : `${c.studentsCount} học viên`}</div>
      </dl>
      <div className="mt-3 flex-1" />
      {c.myRequest === 'PENDING' ? (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-center text-[13px] font-medium text-amber-700">Đã gửi yêu cầu · chờ duyệt</p>
      ) : (
        <button type="button" disabled={request.isPending || full} onClick={send} className="h-9 rounded-md bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {full ? 'Lớp đã đủ sĩ số' : c.myRequest === 'REJECTED' ? 'Gửi lại yêu cầu' : 'Xin vào lớp'}
        </button>
      )}
    </article>
  );
};

/** Lớp đang mở của các khoá học viên đã đăng ký mà chưa có lớp — xin vào không cần mã, giáo viên duyệt */
export const OpenClasses: React.FC = () => {
  const { data = [] } = useOpenClasses();
  if (!data.length) return null;
  return (
    <section id="open-classes" className="scroll-mt-24">
      <h2 className="text-[17px] font-semibold text-slate-900">Lớp đang mở cho khoá bạn học</h2>
      <p className="mt-1 text-[13px] text-slate-500">Bạn đã đăng ký khoá nhưng chưa có lớp. Chọn lớp hợp lịch rồi gửi yêu cầu, giáo viên duyệt xong bạn sẽ được thông báo.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((c) => (
          <OpenClassCard key={c.id} c={c} />
        ))}
      </div>
    </section>
  );
};
