import React, { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { Button, Switch } from '@/shared/components/ui';
import { toast } from '@/shared/stores/uiStore';
import { disableReminders, enableReminders, isNative, reminderPermission, remindersSupported, sendTestReminder, useRemindersPref } from './sessionReminders';

function useReminderToggle() {
  const pref = useRemindersPref();
  const [busy, setBusy] = useState(false);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  useEffect(() => {
    void reminderPermission().then(setPerm).catch(() => undefined);
  }, [pref]);
  const on = pref === 'on' && perm === 'granted';
  const turnOn = async () => {
    setBusy(true);
    try {
      const r = await enableReminders();
      setPerm(await reminderPermission());
      if (!r.ok) return toast.error('Chưa bật được nhắc lịch', r.reason);
      toast.success('Đã bật nhắc lịch học', isNative() ? 'Điện thoại sẽ báo trước mỗi buổi học/dạy, kể cả khi tắt app.' : r.push ? 'Máy sẽ báo trước mỗi buổi học/dạy, kể cả khi đã đóng tab (trình duyệt vẫn chạy).' : 'Máy sẽ báo trước mỗi buổi học/dạy khi trang OrbiLingo đang mở.');
      await sendTestReminder().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    await disableReminders().catch(() => undefined);
    setBusy(false);
    toast.info('Đã tắt nhắc lịch học trên thiết bị này');
  };
  return { on, busy, perm, turnOn, turnOff };
}

/** Mục trong Cài đặt → Thông báo */
export const SessionReminderSetting: React.FC = () => {
  const t = useReminderToggle();
  if (!remindersSupported()) return <p className="text-[13px] text-slate-500">Thiết bị này không hỗ trợ thông báo nhắc lịch.</p>;
  return (
    <div className="space-y-2">
      <Switch
        checked={t.on}
        disabled={t.busy}
        onChange={(v) => void (v ? t.turnOn() : t.turnOff())}
        label="Nhắc lịch học / dạy trên thiết bị này"
        description={isNative() ? 'Thông báo trên điện thoại 30 phút trước mỗi buổi, kể cả khi tắt app.' : 'Thông báo hệ thống (góc màn hình Windows / thanh thông báo điện thoại) 30 phút trước mỗi buổi.'}
      />
      {t.perm === 'denied' && <p className="text-[12px] text-rose-600">Thông báo đang bị chặn. Bấm biểu tượng ổ khoá cạnh địa chỉ trang (hoặc Cài đặt điện thoại → OrbiLingo) → Thông báo → Cho phép.</p>}
      {t.on && (
        <Button size="xs" variant="soft" onClick={() => void sendTestReminder().then(() => toast.info('Đã gửi thông báo thử'))}>
          Gửi thông báo thử
        </Button>
      )}
    </div>
  );
};

const DISMISS = 'orbi.reminder-banner.dismissed';
/** Banner gợi ý bật nhắc (trang lịch dạy / lớp của tôi) — ẩn khi đã bật hoặc đã đóng */
export const SessionReminderBanner: React.FC<{ className?: string }> = ({ className }) => {
  const t = useReminderToggle();
  const [hidden, setHidden] = useState(() => localStorage.getItem(DISMISS) === '1');
  if (hidden || t.on || !remindersSupported() || t.perm === 'denied') return null;
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 ${className ?? ''}`}>
      <BellRing className="h-5 w-5 shrink-0 text-indigo-600" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">Bật nhắc lịch để không lỡ buổi học</p>
        <p className="text-[13px] text-slate-600">{isNative() ? 'Điện thoại sẽ báo 30 phút trước mỗi buổi, kể cả khi tắt app.' : 'Máy tính / điện thoại sẽ hiện thông báo 30 phút trước mỗi buổi, kể cả khi đã đóng tab.'}</p>
      </div>
      <Button size="sm" loading={t.busy} onClick={() => void t.turnOn()}>
        Bật nhắc lịch
      </Button>
      <button
        type="button"
        aria-label="Đóng"
        onClick={() => {
          localStorage.setItem(DISMISS, '1');
          setHidden(true);
        }}
        className="rounded-md p-1 text-slate-400 hover:bg-slate-900/[0.05] hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
