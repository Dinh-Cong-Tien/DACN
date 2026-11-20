/**
 * Part 7 chuyên sâu — /app/reading/part-7.
 * Luyện theo 9 dạng câu hỏi (độ chính xác + nhịp + mẹo từng dạng), đoạn kép / đoạn ba (tab từng văn bản),
 * đọc lướt – tìm nhanh (đọc câu hỏi trước, mở đoạn văn sau). Chỉ dùng đoạn văn có văn bản gốc tiếng Anh.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Files, Lightbulb, ScanSearch, FileStack } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, PageHeader, Skeleton } from '@/shared/components/ui';
import { useReadingOverview, type P7TypeStat } from '@/shared/api/reading';
import { AccuracyBar, PaceTag } from './readingUi';

export const StudentReadingPart7Page: React.FC = () => {
  useDocumentTitle('Part 7 chuyên sâu');
  const { data: o, isLoading } = useReadingOverview();
  const navigate = useNavigate();
  const go = (q: string) => navigate(`/app/reading/luyen?${q}`);
  // dạng có dưới 3 câu tiếng Anh chưa đủ để luyện thành phiên → ghi chú "đang bổ sung"
  const types = (o?.p7Types ?? []).filter((t) => t.questions >= 3);
  const thin = (o?.p7Types ?? []).filter((t) => t.questions < 3);
  const weakest = [...types].filter((t) => t.answered >= 3).sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))[0] as P7TypeStat | undefined;
  const pool = o?.pool;

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Reading TOEIC', to: '/app/reading' }, { label: 'Part 7 chuyên sâu' }]} title="Part 7 chuyên sâu" />
      <p className="-mt-4 mb-6 max-w-2xl text-sm text-slate-500">54 câu, khoảng 55 phút — phần quyết định điểm Reading. Luyện theo dạng câu bạn hay sai, làm quen đoạn kép / ba và tập đọc lướt để tìm thông tin nhanh.</p>

      {isLoading || !o ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="space-y-6">
          {/* Ba cách luyện */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700">
                <Files className="h-5 w-5" />
              </span>
              <p className="mt-3 font-semibold text-slate-900">Đoạn kép</p>
              <p className="mt-1 flex-1 text-[13px] text-slate-500">2 văn bản (e-mail + hoá đơn, quảng cáo + thư…), có câu phải đối chiếu cả hai. {pool?.double.passages ?? 0} bộ.</p>
              <Button size="sm" className="mt-4" disabled={!pool?.double.passages} onClick={() => go('kind=P7_MULTI&docs=2&n=2')}>
                Luyện 2 bộ
              </Button>
            </div>
            <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700">
                <FileStack className="h-5 w-5" />
              </span>
              <p className="mt-3 font-semibold text-slate-900">Đoạn ba</p>
              <p className="mt-1 flex-1 text-[13px] text-slate-500">3 văn bản (trang web + biểu mẫu + e-mail…), câu 196–200 trong đề thật. {pool?.triple.passages ?? 0} bộ.</p>
              <Button size="sm" className="mt-4" disabled={!pool?.triple.passages} onClick={() => go('kind=P7_MULTI&docs=3&n=2')}>
                Luyện 2 bộ
              </Button>
            </div>
            <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700">
                <ScanSearch className="h-5 w-5" />
              </span>
              <p className="mt-3 font-semibold text-slate-900">Đọc lướt – tìm nhanh</p>
              <p className="mt-1 flex-1 text-[13px] text-slate-500">Đoạn văn ẩn: đọc câu hỏi, gạch từ khoá rồi mới mở đoạn văn để dò. Đo riêng thời gian tìm đáp án.</p>
              <Button size="sm" className="mt-4" variant="outline" disabled={!pool?.single.passages} onClick={() => go('kind=P7_SKIM&n=3')}>
                Luyện 3 đoạn
              </Button>
            </div>
          </div>

          {/* Dạng câu hỏi */}
          <section className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <p className="font-semibold text-slate-900">Theo dạng câu hỏi</p>
              {weakest && (
                <p className="text-xs text-slate-500">
                  Yếu nhất: <b className="text-rose-700">{weakest.name}</b> ({weakest.accuracy}%)
                </p>
              )}
            </div>
            <ul className="divide-y divide-slate-200">
              {types.map((t) => (
                <li key={t.type} className="px-5 py-3">
                  <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 md:grid-cols-[1fr_180px_110px_auto]">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                      <p className="text-xs text-slate-500">
                        {t.questions} câu trong kho{t.answered ? ` · đã làm ${t.answered}` : ''}
                      </p>
                    </div>
                    <AccuracyBar value={t.accuracy} className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto" />
                    <div className="max-md:hidden">{t.answered ? <PaceTag avgSec={t.avgSec} targetSec={60} /> : <span className="text-xs text-slate-400">Chưa luyện</span>}</div>
                    <Button size="sm" variant={t === weakest ? 'primary' : 'outline'} onClick={() => go(`kind=P7_TYPE&type=${t.type}&n=${Math.min(10, t.questions)}`)}>
                      Luyện {Math.min(10, t.questions)} câu
                    </Button>
                  </div>
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-500">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" /> {t.hint}
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-xs text-slate-400">
            Kho luyện: {pool?.single.passages ?? 0} đoạn đơn · {pool?.double.passages ?? 0} đoạn kép · {pool?.triple.passages ?? 0} đoạn ba có văn bản gốc tiếng Anh.
            {thin.length > 0 && ` Đang bổ sung câu cho dạng: ${thin.map((t) => t.name).join(', ')}.`}
          </p>
        </div>
      )}
    </div>
  );
};
