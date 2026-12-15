import React, { useMemo } from 'react';
import { CrudEditor } from '@/engines';
import type { Column } from '@/shared/components/ui';
import { adminApi, useAdminCoupons, useAdminInvalidate, type AdminCoupon, type AdminPlan } from '@/shared/api/admin';
import { toast } from '@/shared/stores/uiStore';
import { Status } from '@/roles/teacher/components/TeacherKit';
import { formatVnd } from '@/shared/utils';

/** Dòng bảng = mã giảm giá + trường phẳng cho form (CRUD engine chỉ nhận trường đơn) */
type Row = AdminCoupon & { planKey: string; from: string; to: string; limit: number | '' };
const ymd = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10) : '');
const toRow = (c: AdminCoupon): Row => ({ ...c, planKey: c.planIds[0] ?? '', from: ymd(c.validFrom), to: ymd(c.validTo), limit: c.maxRedemptions ?? '' });
/** form → body API: ngày theo giờ VN (bắt đầu 00:00, kết thúc 23:59), số lượt 0 / trống = không giới hạn */
const toBody = (v: Partial<Row>) => ({
  ...(v.code !== undefined ? { code: v.code } : {}),
  ...(v.discountType !== undefined ? { discountType: v.discountType } : {}),
  ...(v.discountValue !== undefined ? { discountValue: Number(v.discountValue) } : {}),
  ...(v.planKey !== undefined ? { planIds: v.planKey ? [v.planKey] : [] } : {}),
  ...(v.limit !== undefined ? { maxRedemptions: Number(v.limit) > 0 ? Number(v.limit) : null } : {}),
  ...(v.from !== undefined ? { validFrom: v.from ? `${v.from}T00:00:00+07:00` : null } : {}),
  ...(v.to !== undefined ? { validTo: v.to ? `${v.to}T23:59:59+07:00` : null } : {}),
  ...(v.isActive !== undefined ? { isActive: v.isActive } : {}),
});

export const CouponsPanel: React.FC<{ plans: AdminPlan[] }> = ({ plans }) => {
  const { data, isLoading } = useAdminCoupons();
  const refresh = useAdminInvalidate();
  const rows = useMemo(() => (data ?? []).map(toRow), [data]);
  const paid = plans.filter((p) => p.price > 0);
  const planName = (id: string) => paid.find((p) => p.dbId === id || p.id === id)?.name ?? 'Gói đã ẩn';
  const now = Date.now();
  const state = (c: Row) =>
    !c.isActive ? { label: 'Đã tắt', tone: 'gray' as const }
    : c.validTo && new Date(c.validTo).getTime() < now ? { label: 'Hết hạn', tone: 'red' as const }
    : c.maxRedemptions !== null && c.redeemedCount >= c.maxRedemptions ? { label: 'Hết lượt', tone: 'amber' as const }
    : c.validFrom && new Date(c.validFrom).getTime() > now ? { label: 'Chưa tới ngày', tone: 'amber' as const }
    : { label: 'Đang dùng được', tone: 'green' as const };
  const columns: Column<Row>[] = [
    { key: 'code', header: 'Mã', render: (r) => <span className="font-mono font-semibold text-slate-900">{r.code}</span> },
    { key: 'discountValue', header: 'Giảm', render: (r) => (r.discountType === 'PERCENT' ? `${r.discountValue}%` : formatVnd(r.discountValue)) },
    { key: 'planKey', header: 'Áp dụng', render: (r) => (r.planIds.length ? r.planIds.map(planName).join(', ') : 'Mọi gói') },
    { key: 'redeemedCount', header: 'Đã dùng', align: 'center', render: (r) => <span className="tabular-nums">{r.redeemedCount}{r.maxRedemptions !== null ? ` / ${r.maxRedemptions}` : ''}{r.pendingCount ? <span className="text-slate-400"> (+{r.pendingCount} chờ)</span> : null}</span> },
    { key: 'to', header: 'Hiệu lực', render: (r) => <span className="text-[13px] text-slate-600">{r.from || r.to ? `${r.from ? r.from.split('-').reverse().join('/') : '…'} → ${r.to ? r.to.split('-').reverse().join('/') : '…'}` : 'Không thời hạn'}</span> },
    { key: 'isActive', header: 'Trạng thái', render: (r) => { const s = state(r); return <Status tone={s.tone}>{s.label}</Status>; } },
  ];
  return (
    <CrudEditor<Row>
      title="Mã giảm giá"
      description="Học viên nhập mã ở bước chọn gói. Mỗi học viên dùng 1 mã 1 lần; lượt dùng tính khi giao dịch được xác nhận."
      rows={rows}
      loading={isLoading}
      columns={columns}
      entityName="mã giảm giá"
      createLabel="Tạo mã"
      idPrefix="cp"
      searchKeys={['code']}
      defaultValues={{ discountType: 'PERCENT', isActive: true, planKey: '', limit: '' }}
      fields={[
        { key: 'code', label: 'Mã', required: true, placeholder: 'VD: TET2027', hint: 'Chữ, số, - và _ (tự viết hoa). Mã đã có người dùng thì không đổi được mã / mức giảm.' },
        { key: 'discountType', label: 'Kiểu giảm', type: 'select', required: true, options: [{ value: 'PERCENT', label: 'Theo %' }, { value: 'AMOUNT', label: 'Số tiền (đồng)' }] },
        { key: 'discountValue', label: 'Mức giảm', type: 'number', required: true, hint: 'Theo %: 1–100. Số tiền: đồng.' },
        { key: 'planKey', label: 'Áp dụng cho gói', type: 'select', options: [{ value: '', label: 'Mọi gói' }, ...paid.map((p) => ({ value: p.dbId, label: p.name }))] },
        { key: 'limit', label: 'Số lượt tối đa', type: 'number', hint: 'Để trống hoặc 0 = không giới hạn' },
        { key: 'from', label: 'Bắt đầu', type: 'date' },
        { key: 'to', label: 'Kết thúc', type: 'date' },
        { key: 'isActive', label: 'Đang bật', type: 'toggle' },
      ]}
      onCreate={async (v) => {
        const c = await adminApi.createCoupon(toBody(v));
        void refresh();
        return toRow(c);
      }}
      onUpdate={async (row, v) => {
        // chỉ gửi trường đổi → mã đã dùng vẫn sửa được hạn / số lượt mà không chạm mã / mức giảm
        const diff = Object.fromEntries(Object.entries(v).filter(([k, x]) => (row as unknown as Record<string, unknown>)[k] !== x)) as Partial<Row>;
        const c = await adminApi.updateCoupon(row.id, toBody(diff));
        void refresh();
        return toRow(c);
      }}
      onDelete={async (row) => {
        const r = await adminApi.deleteCoupon(row.id);
        if (r.disabled) toast.info('Đã tắt mã', `${row.code} đã gắn với giao dịch nên được tắt thay vì xoá (giữ lịch sử).`);
        void refresh();
      }}
    />
  );
};
