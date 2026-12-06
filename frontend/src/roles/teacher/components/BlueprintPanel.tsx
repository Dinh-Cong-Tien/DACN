/**
 * Tạo đề theo ma trận trong hộp thoại "Câu hỏi trong đề": giáo viên khai báo từng dòng Part · số câu · độ khó,
 * chọn lớp để tránh câu học viên đã làm → hệ thống chọn câu từ ngân hàng (POST /teacher/content/tests/:id/blueprint)
 * và điền vào danh sách bên trái để xem / sửa trước khi lưu. Độ khó theo tham số IRT b của câu.
 */
import React, { useState } from 'react';
import { Plus, Shuffle, Trash2, Wand2 } from 'lucide-react';
import type { ExamType } from '@/shared/types';
import type { BlueprintLevel, BlueprintRow } from '@/shared/api/teacher';
import { EXAM_PARTS, partLabel } from '@/shared/constants/staff';
import { TBtn, inputCls } from './TeacherKit';
import { cn } from '@/shared/utils';

export interface BlueprintItem {
  part: string;
  count: number;
  level: BlueprintLevel;
}
const LEVELS: { v: BlueprintLevel; label: string }[] = [
  { v: 'MIXED', label: 'Trộn 30/40/30' },
  { v: 'EASY', label: 'Dễ' },
  { v: 'MEDIUM', label: 'Vừa' },
  { v: 'HARD', label: 'Khó' },
];
/** Ma trận gợi ý theo cấu trúc đề thật (đề rút gọn ½) */
const PRESET: Record<ExamType, BlueprintItem[]> = {
  TOEIC: [
    { part: 'TOEIC_P1', count: 3, level: 'MIXED' },
    { part: 'TOEIC_P2', count: 12, level: 'MIXED' },
    { part: 'TOEIC_P3', count: 18, level: 'MIXED' },
    { part: 'TOEIC_P4', count: 15, level: 'MIXED' },
    { part: 'TOEIC_P5', count: 15, level: 'MIXED' },
    { part: 'TOEIC_P6', count: 8, level: 'MIXED' },
    { part: 'TOEIC_P7', count: 27, level: 'MIXED' },
  ],
  VSTEP: [
    { part: 'VSTEP_L1', count: 8, level: 'MIXED' },
    { part: 'VSTEP_L2', count: 12, level: 'MIXED' },
    { part: 'VSTEP_R1', count: 10, level: 'MIXED' },
    { part: 'VSTEP_R2', count: 10, level: 'MIXED' },
  ],
};

export const BlueprintPanel: React.FC<{
  examType: ExamType;
  classes?: { id: string; name: string }[];
  onRun: (items: BlueprintItem[], avoidClassId?: string) => Promise<BlueprintRow[]>;
}> = ({ examType, classes = [], onRun }) => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<BlueprintItem[]>(PRESET[examType]);
  const [avoid, setAvoid] = useState('');
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<BlueprintRow[] | null>(null);
  const parts = EXAM_PARTS.filter((p) => p.exam === examType);
  const total = items.reduce((a, i) => a + i.count, 0);
  const set = (i: number, patch: Partial<BlueprintItem>) => setItems((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const run = async () => {
    setBusy(true);
    try {
      setRows(await onRun(items.filter((i) => i.count > 0), avoid || undefined));
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mb-4 flex w-full items-center gap-2 rounded-xl border border-dashed border-indigo-400/60 bg-indigo-500/[0.04] px-4 py-3 text-left text-sm font-semibold text-indigo-700 hover:bg-indigo-500/[0.08]">
        <Wand2 className="h-4 w-4" /> Tạo nhanh theo ma trận đề — chọn số câu, độ khó từng Part, tránh câu lớp đã làm
      </button>
    );

  return (
    <section className="mb-4 rounded-xl border border-indigo-400/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Wand2 className="h-4 w-4 text-indigo-600" /> Ma trận đề · {total} câu
        </h3>
        <button type="button" onClick={() => setOpen(false)} className="text-[12px] font-medium text-slate-500 hover:text-slate-800">
          Thu gọn
        </button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[520px] text-[13px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">
              <th className="pb-1.5 font-semibold">Part</th>
              <th className="pb-1.5 font-semibold">Số câu</th>
              <th className="pb-1.5 font-semibold">Độ khó</th>
              {rows && <th className="pb-1.5 font-semibold">Kết quả</th>}
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => {
              const r = rows?.find((x) => x.part === it.part);
              return (
                <tr key={i} className="border-t border-slate-100">
                  <td className="py-1.5 pr-2">
                    <select aria-label="Part" value={it.part} onChange={(e) => set(i, { part: e.target.value })} className={cn(inputCls, 'h-8 w-40')}>
                      {parts.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 pr-2">
                    <input aria-label="Số câu" type="number" min={0} max={100} value={it.count} onChange={(e) => set(i, { count: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} className={cn(inputCls, 'h-8 w-20 tabular-nums')} />
                  </td>
                  <td className="py-1.5 pr-2">
                    <select aria-label="Độ khó" value={it.level} onChange={(e) => set(i, { level: e.target.value as BlueprintLevel })} className={cn(inputCls, 'h-8 w-36')}>
                      {LEVELS.map((l) => (
                        <option key={l.v} value={l.v}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  {rows && (
                    <td className="py-1.5 pr-2 text-[12px] tabular-nums text-slate-600">
                      {r ? (
                        <>
                          <b className={r.picked < r.requested ? 'text-rose-600' : 'text-slate-900'}>{r.picked}</b>/{r.requested} · D {r.easy} · V {r.medium} · K {r.hard}
                          {r.seen > 0 && <span className="text-amber-700"> · {r.seen} câu lớp đã làm</span>}
                          {!!r.short && (
                            <span className="block text-rose-600">
                              {r.reason === 'GROUP_SIZE' ? `Thiếu ${r.short} câu: câu theo đoạn lấy trọn nhóm — đổi số câu cho khớp cỡ nhóm` : `Ngân hàng chỉ còn ${r.picked} câu phù hợp`}
                            </span>
                          )}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  <td className="py-1.5 text-right">
                    <button type="button" aria-label={`Bỏ dòng ${partLabel(it.part)}`} onClick={() => setItems((l) => l.filter((_, j) => j !== i))} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <TBtn size="sm" variant="ghost" icon={<Plus />} onClick={() => setItems((l) => [...l, { part: parts[0]?.value ?? '', count: 10, level: 'MIXED' }])}>
          Thêm dòng
        </TBtn>
        {classes.length > 0 && (
          <select aria-label="Tránh câu lớp đã làm" value={avoid} onChange={(e) => setAvoid(e.target.value)} className={cn(inputCls, 'h-8 w-56')}>
            <option value="">Không tránh câu đã làm</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Tránh câu lớp {c.name} đã làm
              </option>
            ))}
          </select>
        )}
        <TBtn size="sm" variant="primary" icon={<Shuffle />} disabled={busy || total === 0} onClick={() => void run()} className="ml-auto">
          {busy ? 'Đang chọn câu…' : rows ? 'Chọn lại' : 'Chọn câu theo ma trận'}
        </TBtn>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Danh sách bên dưới sẽ được thay bằng câu đã chọn — xem lại, bỏ / thêm câu rồi bấm Lưu. Nhóm câu chung đoạn văn được lấy trọn nhóm nên số câu có thể lệch vài câu.</p>
    </section>
  );
};
