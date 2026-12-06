import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Modal } from '@/shared/components/ui';
import { errorMessage } from '@/shared/api/client';
import { useItemAnalysis, type ItemFlag, type ItemStat, type TAssignment } from '@/shared/api/teacher';
import { cn } from '@/shared/utils';
import { partLabel } from '@/shared/constants/teacher';
import { Status, tbl, type StatusTone } from './TeacherKit';

/** Ngưỡng diễn giải theo quy ước đo lường giáo dục (Ebel): D ≥ 0,4 tốt · 0,2–0,4 chấp nhận · < 0,2 kém */
const FLAG: Record<ItemFlag, [StatusTone, string, string]> = {
  NEG_DISC: ['red', 'Phân biệt âm', 'Học viên giỏi làm sai nhiều hơn học viên yếu — kiểm tra lại đáp án / đề'],
  DISTRACTOR_TOP: ['red', 'Nhiễu hút nhóm giỏi', 'Một phương án sai được nhóm điểm cao chọn nhiều hơn đáp án — có thể đáp án sai hoặc câu mơ hồ'],
  LOW_DISC: ['amber', 'Phân biệt kém', 'Câu không tách được học viên giỏi / yếu (D < 0,2)'],
  TOO_HARD: ['amber', 'Quá khó', 'Dưới 30% làm đúng'],
  TOO_EASY: ['gray', 'Quá dễ', 'Trên 90% làm đúng'],
  DEAD_DISTRACTOR: ['gray', 'Nhiễu không ai chọn', 'Có phương án sai không học viên nào chọn'],
};
const pct = (x: number | null | undefined) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)}%`);
const disc = (x: number | null | undefined) => (x === null || x === undefined ? '—' : x.toFixed(2));
const discTone = (x: number | null) => (x === null ? 'text-slate-400' : x < 0 ? 'text-rose-700' : x < 0.2 ? 'text-amber-700' : x >= 0.4 ? 'text-emerald-700' : 'text-slate-700');

export const ItemAnalysisDialog: React.FC<{ assignment: TAssignment | null; onClose: () => void }> = ({ assignment, onClose }) => {
  const q = useItemAnalysis(assignment?.id);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const items = useMemo(() => (q.data?.items ?? []).filter((i) => !onlyFlagged || i.flags.length), [q.data, onlyFlagged]);
  const flagged = q.data?.items.filter((i) => i.flags.length).length ?? 0;

  return (
    <Modal open={!!assignment} onClose={onClose} size="xl" icon={<BarChart3 />} title={`Phân tích câu hỏi · ${assignment?.title ?? ''}`} description="Tính trên lượt nộp gần nhất của mỗi học viên. Độ phân biệt D (point-biserial): ≥ 0,4 tốt, 0,2–0,4 chấp nhận được, < 0,2 cần xem lại.">
      {q.isLoading ? (
        <p className="py-10 text-center text-sm text-slate-500">Đang phân tích…</p>
      ) : q.error ? (
        <p className="py-10 text-center text-sm text-rose-600">{errorMessage(q.error)}</p>
      ) : !q.data?.attempts ? (
        <p className="py-10 text-center text-sm text-slate-500">Chưa có lượt nộp nào để phân tích.</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-600">
            <span>
              {q.data.attempts} lượt nộp · {q.data.items.length} câu · <b className={flagged ? 'text-rose-700' : ''}>{flagged}</b> câu cần xem lại
              {q.data.attempts < 5 && <span className="ml-2 text-amber-700">(dưới 5 lượt — chưa kết luận độ phân biệt)</span>}
            </span>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} /> Chỉ câu cần xem lại
            </label>
          </div>
          <div className="max-h-[60vh] overflow-auto rounded-md border border-slate-200">
            <table className={tbl.table}>
              <thead className={tbl.thead}>
                <tr>
                  <th className={tbl.th}>Câu</th>
                  <th className={cn(tbl.th, 'text-right')}>Đúng</th>
                  <th className={cn(tbl.th, 'text-right')}>D</th>
                  <th className={cn(tbl.th, 'text-right')} title="Số liệu toàn ngân hàng câu hỏi">Ngân hàng</th>
                  <th className={tbl.th}>Cảnh báo</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <React.Fragment key={i.questionId}>
                    <tr className={cn(tbl.tr, 'cursor-pointer')} onClick={() => setOpen(open === i.questionId ? null : i.questionId)}>
                      <td className={cn(tbl.td, 'min-w-[260px]')}>
                        <p className="text-[13px] text-slate-900">
                          <b className="tabular-nums">#{i.no}</b> <span className="text-slate-500">{partLabel(i.part)}</span> · {i.stem || '—'}
                        </p>
                      </td>
                      <td className={cn(tbl.td, 'text-right tabular-nums')}>{pct(i.correctRate)}</td>
                      <td className={cn(tbl.td, 'text-right font-medium tabular-nums', discTone(i.discrimination))}>{disc(i.discrimination)}</td>
                      <td className={cn(tbl.td, 'whitespace-nowrap text-right text-[12px] tabular-nums text-slate-500')}>
                        {pct(i.bankRate)} · {disc(i.bankDisc)}
                      </td>
                      <td className={tbl.td}>
                        <span className="flex flex-wrap gap-1">
                          {i.flags.map((f) => (
                            <span key={f} title={FLAG[f][2]}>
                              <Status tone={FLAG[f][0]}>{FLAG[f][1]}</Status>
                            </span>
                          ))}
                        </span>
                      </td>
                    </tr>
                    {open === i.questionId && <Distribution item={i} />}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-slate-500">Bấm vào câu để xem phân bố phương án theo nhóm điểm cao (27% trên) / thấp (27% dưới).</p>
        </div>
      )}
    </Modal>
  );
};

const Distribution: React.FC<{ item: ItemStat }> = ({ item }) => (
  <tr>
    <td colSpan={5} className="bg-slate-50 px-4 py-3">
      <table className="w-full text-[13px]">
        <thead className="text-[12px] text-slate-500">
          <tr>
            <th className="py-1 text-left">Phương án</th>
            <th className="py-1 text-right">Tất cả</th>
            <th className="py-1 text-right">Nhóm cao</th>
            <th className="py-1 text-right">Nhóm thấp</th>
          </tr>
        </thead>
        <tbody>
          {item.distribution.map((d) => (
            <tr key={d.key} className={d.isKey ? 'font-semibold text-emerald-700' : 'text-slate-700'}>
              <td className="py-1">
                {d.key}
                {d.isKey && ' ✓'}
              </td>
              <td className="py-1 text-right tabular-nums">
                {d.count} ({pct(d.pct)})
              </td>
              <td className={cn('py-1 text-right tabular-nums', !d.isKey && d.top > d.bottom && 'text-rose-700')}>{pct(d.top)}</td>
              <td className="py-1 text-right tabular-nums">{pct(d.bottom)}</td>
            </tr>
          ))}
          <tr className="text-slate-500">
            <td className="py-1">Bỏ trống</td>
            <td className="py-1 text-right tabular-nums">{item.blank}</td>
            <td />
            <td />
          </tr>
        </tbody>
      </table>
    </td>
  </tr>
);
