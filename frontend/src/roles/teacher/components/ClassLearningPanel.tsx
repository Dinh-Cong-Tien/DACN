/**
 * Tab "Tiến độ học viên" trong trang lớp của giáo viên:
 *   - Bảng từng học viên: bài học, từ đã nhớ, thẻ quá hạn, câu dịch đạt, bài giao, điểm thi thử gần nhất, phút học tuần này, cảnh báo
 *   - Từ cả lớp hay quên (flashcard khoá học + sổ từ) — gợi ý ôn lại trên lớp
 *   - Part yếu nhất của lớp 30 ngày qua
 * Dữ liệu: GET /teacher/classes/:id/insights
 */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, Download, Flame, Languages } from 'lucide-react';
import { useClassInsights } from '@/shared/api/teacher';
import { Avatar } from '@/shared/components/ui';
import { cn } from '@/shared/utils';
import { Panel, TBtn, tbl } from './TeacherKit';
import { TEmpty, TError, TLoading } from './TeacherState';
import { downloadCsv } from '@/shared/utils/csv';

const PART: Record<string, string> = { PART_1: 'Part 1 · Mô tả tranh', PART_2: 'Part 2 · Hỏi đáp', PART_3: 'Part 3 · Hội thoại', PART_4: 'Part 4 · Bài nói', PART_5: 'Part 5 · Câu chưa hoàn chỉnh', PART_6: 'Part 6 · Hoàn thành đoạn', PART_7: 'Part 7 · Đọc hiểu', VSTEP_LISTENING: 'VSTEP Nghe', VSTEP_READING: 'VSTEP Đọc' };
type Sort = 'flags' | 'name' | 'minutes' | 'words';

export const ClassLearningPanel: React.FC<{ classId: string }> = ({ classId }) => {
  const { data, isLoading, error, refetch } = useClassInsights(classId);
  const [sort, setSort] = useState<Sort>('flags');
  const [copied, setCopied] = useState(false);
  const rows = useMemo(() => {
    const list = [...(data?.students ?? [])];
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    if (sort === 'minutes') list.sort((a, b) => b.weekMinutes - a.weekMinutes);
    if (sort === 'words') list.sort((a, b) => b.wordsLearned - a.wordsLearned);
    return list;
  }, [data, sort]);

  if (isLoading) return <TLoading />;
  if (error || !data) return <TError error={error} onRetry={() => void refetch()} />;
  if (!data.students.length) return <TEmpty title="Lớp chưa có học viên" sub="Mời học viên vào lớp bằng mã lớp để theo dõi tiến độ." />;

  const flagged = data.students.filter((s) => s.flags.length).length;
  const hardList = data.hardWords.slice(0, 20);
  const copyWords = () => {
    void navigator.clipboard?.writeText(hardList.map((w) => `${w.word}${w.meaning ? ` — ${w.meaning}` : ''}`).join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  /** Xuất bảng tiến độ ra CSV (UTF-8 có BOM — mở thẳng bằng Excel không lỗi tiếng Việt) */
  const exportCsv = () => {
    const header = ['Học viên', 'Bài học xong', 'Tổng bài', 'Từ đã nhớ', 'Từ đã học', 'Thẻ quá hạn', 'Câu dịch đạt', 'Bài giao đã làm', 'Tổng bài giao', 'Điểm bài giao TB (%)', 'Thi thử gần nhất', 'Phút học 7 ngày', 'Học gần nhất', 'Cảnh báo'];
    const lines = rows.map((s) => [
      s.name,
      s.lessonsDone,
      s.lessonsTotal,
      s.wordsLearned,
      s.wordsStudied,
      s.dueCards,
      s.translationPassed,
      s.assignmentsDone,
      s.assignmentsTotal,
      s.assignmentAvgPct ?? '',
      s.latestTest ? `${s.latestTest.examType ?? ''} ${s.latestTest.score}` : '',
      s.weekMinutes,
      s.lastActive ?? '',
      s.flags.join('; '),
    ]);
    downloadCsv(`tien-do-hoc-vien-${new Date().toISOString().slice(0, 10)}`, [header, ...lines]);
  };

  return (
    <div className="space-y-5">
      {flagged > 0 && (
        <p className="flex items-center gap-2 rounded-md bg-amber-500/10 px-4 py-2.5 text-[13px] text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {flagged} học viên cần theo dõi (lâu chưa học, thiếu bài giao, điểm hoặc tỉ lệ đúng đang giảm…) — xếp ở đầu bảng.
        </p>
      )}

      <Panel
        title="Tiến độ từng học viên"
        sub="Bài học của khoá lớp · từ vựng flashcard · luyện dịch · bài giao · thi thử · thời gian học 7 ngày"
        action={
          <div className="flex items-center gap-2">
            <select aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-8 rounded-md border border-slate-300 bg-white px-2 text-[13px]">
              <option value="flags">Cần theo dõi trước</option>
              <option value="name">Theo tên</option>
              <option value="minutes">Học nhiều nhất tuần</option>
              <option value="words">Nhớ nhiều từ nhất</option>
            </select>
            <TBtn size="sm" icon={<Download />} onClick={exportCsv}>
              Xuất CSV
            </TBtn>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className={tbl.table}>
            <thead>
              <tr>
                <th className={tbl.th}>Học viên</th>
                {data.courseId && <th className={cn(tbl.th, 'text-right')}>Bài học</th>}
                <th className={cn(tbl.th, 'text-right')}>Từ đã nhớ</th>
                <th className={cn(tbl.th, 'text-right')}>Thẻ quá hạn</th>
                <th className={cn(tbl.th, 'text-right')}>Câu dịch đạt</th>
                <th className={cn(tbl.th, 'text-right')}>Bài giao</th>
                <th className={cn(tbl.th, 'text-right')}>Thi thử gần nhất</th>
                <th className={cn(tbl.th, 'text-right')}>Phút / 7 ngày</th>
                <th className={tbl.th}>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className={cn(s.flags.length && 'bg-amber-500/[0.04]')}>
                  <td className={tbl.td}>
                    <Link to={`/teacher/students?lop=${classId}&id=${s.id}`} className="flex items-center gap-2.5 hover:text-indigo-700">
                      <Avatar name={s.name} src={s.avatarUrl} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-slate-900">{s.name}</span>
                        <span className="flex items-center gap-1 text-[11px] text-slate-500">
                          {s.streak > 0 && (
                            <>
                              <Flame className="h-3 w-3 text-orange-500" /> {s.streak} ngày ·
                            </>
                          )}
                          {s.lastActive ? `học gần nhất ${new Date(s.lastActive).toLocaleDateString('vi-VN')}` : 'chưa học'}
                        </span>
                      </span>
                    </Link>
                  </td>
                  {data.courseId && (
                    <td className={cn(tbl.td, 'text-right tabular-nums')}>
                      {s.lessonsDone}
                      <span className="text-slate-400">/{s.lessonsTotal}</span>
                    </td>
                  )}
                  <td className={cn(tbl.td, 'text-right tabular-nums')}>
                    {s.wordsLearned}
                    <span className="text-slate-400">/{s.wordsStudied}</span>
                  </td>
                  <td className={cn(tbl.td, 'text-right tabular-nums', s.dueCards >= 30 ? 'font-semibold text-rose-600' : 'text-slate-600')}>{s.dueCards}</td>
                  <td className={cn(tbl.td, 'text-right tabular-nums')}>{s.translationPassed}</td>
                  <td className={cn(tbl.td, 'text-right tabular-nums')}>
                    {s.assignmentsDone}
                    <span className="text-slate-400">/{s.assignmentsTotal}</span>
                    {s.assignmentAvgPct !== null && <span className="block text-[11px] text-slate-500">TB {s.assignmentAvgPct}%</span>}
                  </td>
                  <td className={cn(tbl.td, 'text-right tabular-nums')}>
                    {s.latestTest ? (
                      <>
                        {s.latestTest.score}
                        <span className="block text-[11px] text-slate-500">{s.latestTest.examType}</span>
                      </>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className={cn(tbl.td, 'text-right tabular-nums', s.weekMinutes === 0 && 'text-slate-400')}>{s.weekMinutes}</td>
                  <td className={tbl.td}>
                    <span className="flex flex-wrap gap-1">
                      {s.flags.map((f) => (
                        <span key={f} className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                          {f}
                        </span>
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Từ cả lớp hay quên"
          sub="Xếp theo số học viên đã chọn “Quên” — gợi ý ôn lại đầu buổi học"
          action={
            hardList.length ? (
              <button type="button" onClick={copyWords} className="text-[13px] font-medium text-indigo-700 hover:underline">
                {copied ? 'Đã sao chép' : 'Sao chép danh sách'}
              </button>
            ) : undefined
          }
        >
          {!hardList.length ? (
            <p className="py-6 text-center text-sm text-slate-500">Chưa có dữ liệu — từ xuất hiện khi học viên ôn flashcard và chọn “Quên”.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {hardList.map((w) => (
                <li key={w.word} className="flex items-center gap-3 py-2">
                  <BookOpen className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium text-slate-900">{w.word}</span>
                    {w.meaning && <span className="text-[13px] text-slate-500"> — {w.meaning}</span>}
                    <span className="block text-[11px] text-slate-400">{w.sources.join(' · ')}</span>
                  </span>
                  <span className="text-right text-[12px] tabular-nums text-slate-600">
                    <b className="text-slate-900">{w.students}</b> học viên
                    <span className="block text-slate-400">{w.forgot} lần quên</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Phần thi yếu nhất của lớp" sub="Tỉ lệ đúng 30 ngày qua (từ 5 câu trở lên)">
          {!data.weakParts.length ? (
            <p className="py-6 text-center text-sm text-slate-500">Chưa đủ dữ liệu luyện đề trong 30 ngày.</p>
          ) : (
            <ul className="space-y-3">
              {data.weakParts.map((p) => (
                <li key={p.part}>
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="font-medium text-slate-800">{PART[p.part] ?? p.part}</span>
                    <span className="tabular-nums text-slate-500">
                      {p.correct}/{p.total} · <b className="text-slate-900">{p.pct}%</b>
                    </span>
                  </div>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <span className={cn('block h-full rounded-full', p.pct >= 70 ? 'bg-emerald-500' : p.pct >= 50 ? 'bg-amber-500' : 'bg-rose-500')} style={{ width: `${p.pct}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 flex items-center gap-1.5 text-[12px] text-slate-500">
            <Languages className="h-3.5 w-3.5" /> Giao thêm bài luyện dịch / flashcard buổi ở tab Bài tập để lớp luyện đúng phần yếu.
          </p>
        </Panel>
      </div>
    </div>
  );
};
