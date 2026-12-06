import React, { useEffect, useState } from 'react';
import { Lock, Save, Unlock } from 'lucide-react';
import { ConfirmDialog, Input, Modal } from '@/shared/components/ui';
import { errorMessage } from '@/shared/api/client';
import { teacherApi, useTeacherMutation, type GradebookConfig } from '@/shared/api/teacher';
import { useAuthStore } from '@/shared/stores/authStore';
import { toast } from '@/shared/stores/uiStore';
import { formatDateTime } from '@/shared/utils';
import { Panel, Status, TBtn } from './TeacherKit';

type Form = Omit<GradebookConfig, 'lockedAt' | 'lockedBy'>;

/** Cấu hình sổ điểm lớp: trọng số, trừ điểm nộp trễ, khoá sổ */
export const GradebookSettings: React.FC<{ classId: string; config: GradebookConfig }> = ({ classId, config }) => {
  const role = useAuthStore((s) => s.user?.role);
  const [form, setForm] = useState<Form>(config);
  const [confirmLock, setConfirmLock] = useState(false);
  useEffect(() => setForm(config), [config]);
  const save = useTeacherMutation((b: Form) => teacherApi.gradebookConfig(classId, b));
  const lock = useTeacherMutation((locked: boolean) => teacherApi.gradebookLock(classId, locked));
  const locked = !!config.lockedAt;
  const dirty = (['assignmentWeight', 'attendanceWeight', 'latePenaltyPct', 'latePenaltyMaxPct'] as const).some((k) => form[k] !== config[k]);
  const setNum = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) });

  return (
    <Panel
      title="Cấu hình điểm quá trình"
      sub="Điểm quá trình = (TB bài tập × trọng số bài tập + chuyên cần × trọng số chuyên cần) / tổng trọng số. Nộp trễ bị trừ theo số ngày trễ so với hạn (hoặc hạn gia hạn riêng)."
      action={locked ? <Status tone="amber">Đã khoá {formatDateTime(config.lockedAt!)}</Status> : <Status tone="green">Đang mở</Status>}
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Input label="Trọng số bài tập (%)" type="number" min={0} max={100} disabled={locked} value={form.assignmentWeight} onChange={setNum('assignmentWeight')} />
        <Input label="Trọng số chuyên cần (%)" type="number" min={0} max={100} disabled={locked} value={form.attendanceWeight} onChange={setNum('attendanceWeight')} />
        <Input label="Trừ mỗi ngày trễ (%)" type="number" min={0} max={100} disabled={locked} value={form.latePenaltyPct} onChange={setNum('latePenaltyPct')} />
        <Input label="Trừ tối đa (%)" hint="0 = không giới hạn" type="number" min={0} max={100} disabled={locked} value={form.latePenaltyMaxPct} onChange={setNum('latePenaltyMaxPct')} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {!locked && (
          <TBtn
            variant="primary"
            icon={<Save />}
            disabled={!dirty || save.isPending || form.assignmentWeight + form.attendanceWeight === 0}
            onClick={() => save.mutate(form, { onSuccess: () => toast.success('Đã lưu cấu hình sổ điểm'), onError: (e) => toast.error('Không lưu được', errorMessage(e)) })}
          >
            Lưu cấu hình
          </TBtn>
        )}
        {locked ? (
          (role === 'HEAD_TEACHER' || role === 'ADMIN') && (
            <TBtn icon={<Unlock />} disabled={lock.isPending} onClick={() => lock.mutate(false, { onSuccess: () => toast.success('Đã mở khoá sổ điểm'), onError: (e) => toast.error('Không mở khoá được', errorMessage(e)) })}>
              Mở khoá
            </TBtn>
          )
        ) : (
          <TBtn icon={<Lock />} disabled={lock.isPending || dirty} onClick={() => setConfirmLock(true)}>
            Khoá sổ điểm
          </TBtn>
        )}
      </div>
      {locked && role === 'TEACHER' && <p className="mt-2 text-right text-[12px] text-slate-500">Sổ đã khoá: điểm quá trình giữ theo lúc khoá; cần sửa điểm hãy đề nghị trưởng bộ môn mở khoá.</p>}
      <ConfirmDialog
        open={confirmLock}
        onClose={() => setConfirmLock(false)}
        onConfirm={() => {
          setConfirmLock(false);
          lock.mutate(true, { onSuccess: () => toast.success('Đã khoá sổ điểm'), onError: (e) => toast.error('Không khoá được', errorMessage(e)) });
        }}
        title="Khoá sổ điểm lớp?"
        message="Điểm quá trình hiện tại được chốt. Sau khi khoá không sửa được cấu hình, gia hạn hay chấm lại bài của lớp — chỉ trưởng bộ môn mở khoá được."
        confirmText="Khoá sổ"
      />
    </Panel>
  );
};

/** Gia hạn riêng một bài cho một học viên */
export const ExtensionDialog: React.FC<{ target: { assignmentId: string; title: string; studentId: string; studentName: string; dueDate?: string; current?: string } | null; onClose: () => void }> = ({ target, onClose }) => {
  const [value, setValue] = useState('');
  const set = useTeacherMutation((v: { dueAt: string | null }) => teacherApi.setExtension(target!.assignmentId, target!.studentId, v.dueAt));
  useEffect(() => {
    const base = target?.current ?? target?.dueDate;
    if (!base) return setValue('');
    const d = new Date(new Date(base).getTime() + (target?.current ? 0 : 3 * 86_400_000));
    setValue(new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
  }, [target]);
  const run = (dueAt: string | null) =>
    set.mutate({ dueAt }, { onSuccess: () => (toast.success(dueAt ? 'Đã gia hạn' : 'Đã bỏ gia hạn', target?.studentName), onClose()), onError: (e) => toast.error('Không gia hạn được', errorMessage(e)) });
  return (
    <Modal
      open={!!target}
      onClose={onClose}
      size="sm"
      title="Gia hạn riêng"
      description={target ? `${target.title} · ${target.studentName}${target.dueDate ? ` — hạn chung ${formatDateTime(target.dueDate)}` : ''}` : ''}
      footer={
        <>
          {target?.current && (
            <TBtn variant="ghost" disabled={set.isPending} onClick={() => run(null)}>
              Bỏ gia hạn
            </TBtn>
          )}
          <TBtn variant="primary" disabled={set.isPending || !value} onClick={() => run(new Date(value).toISOString())}>
            Lưu
          </TBtn>
        </>
      }
    >
      <Input label="Hạn mới" type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} hint="Phải sau hạn chung. Học viên được thông báo; nộp trước hạn mới không bị tính trễ." />
    </Modal>
  );
};
