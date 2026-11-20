/**
 * Luyện Reading TOEIC — trang tổng quan /app/reading.
 * Điểm Reading ước tính (từ 200 câu gần nhất mỗi Part), độ chính xác + nhịp giây / câu từng Part,
 * chủ điểm Part 5 yếu nhất, các công cụ luyện, kỷ lục Speed Part 5, phiên gần đây.
 */
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpenText, ChevronRight, Gauge, Layers, ListChecks, Newspaper, Target, Timer, Zap } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, PageHeader, Skeleton } from '@/shared/components/ui';
import { PART_LABEL, useReadingOverview, type ReadingOverview, type ReadingPart, type ReadingSessionRow } from '@/shared/api/reading';
import { cn } from '@/shared/utils';
import { AccuracyBar, PaceTag, fmtDay, fmtDuration } from './readingUi';

/** Luyện từng Part: Part 5 vào trang chủ điểm; Part 6 / 7 dùng phiên luyện Part sẵn có */
const PART_LINK: Record<ReadingPart, string> = { PART_5: '/app/reading/part-5', PART_6: '/app/reading/luyen?kind=P6_TEXT&n=4', PART_7: '/app/reading/part-7' };
const CONF: Record<string, string> = { LOW: 'Độ tin cậy thấp', MEDIUM: 'Độ tin cậy vừa', HIGH: 'Độ tin cậy cao' };

const EstimateCard: React.FC<{ o: ReadingOverview }> = ({ o }) => {
  const e = o.estimate;
  if (e.score === null)
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Điểm Reading ước tính</p>
        <p className="mt-2 font-display text-lg font-bold text-slate-900">Làm thêm {e.needed} câu Reading để có điểm ước tính</p>
        <p className="mt-1 text-sm text-slate-500">Hệ thống tính từ độ chính xác của bạn ở Part 5, 6, 7 quy về thang điểm 5–495.</p>
        <Button to="/app/reading/part-5" className="mt-4" rightIcon={<ArrowRight className="h-4 w-4" />}>
          Bắt đầu với Part 5
        </Button>
      </section>
    );
  const pct = (v: number) => `${(v / 495) * 100}%`;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Điểm Reading ước tính</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-slate-900">
            {e.score}
            <span className="text-lg font-semibold text-slate-400">/495</span>
          </p>
          <p className="text-sm text-slate-500">
            Khoảng {e.low}–{e.high} · dựa trên {e.answered} câu gần nhất
          </p>
        </div>
        <span className="rounded-full bg-slate-900/[0.05] px-2.5 py-1 text-xs font-semibold text-slate-600">{CONF[e.confidence ?? 'LOW']}</span>
      </div>
      {/* Thang 0–495: vùng tin cậy, điểm hiện tại, mốc tiếp theo */}
      <div className="relative mt-5 h-2 rounded-full bg-slate-900/[0.07]">
        <div className="absolute inset-y-0 rounded-full bg-indigo-500/25" style={{ left: pct(e.low!), width: `calc(${pct(e.high!)} - ${pct(e.low!)})` }} />
        <div className="absolute inset-y-0 left-0 rounded-full bg-indigo-600" style={{ width: pct(e.score) }} />
        {e.next && <span className="absolute -top-1 h-4 w-0.5 rounded bg-amber-500" style={{ left: pct(e.next.target) }} title={`Mốc ${e.next.target}`} />}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-slate-400">
        <span>5</span>
        {e.next && <span className="text-amber-700">Mốc {e.next.target}</span>}
        <span>495</span>
      </div>
      {o.goal && (
        <p className="mt-3 text-sm text-slate-600">
          Mục tiêu TOEIC <b className="text-slate-900">{o.goal.targetTotal}</b> → Reading cần khoảng <b className="text-slate-900">{o.goal.target}</b>
          {o.goal.needCorrect ? (
            <>
              {' '}
              · còn thiếu <b className="text-rose-700">{o.goal.needCorrect} câu đúng</b> / 100
            </>
          ) : (
            <span className="text-emerald-700"> · bạn đang đạt mục tiêu Reading</span>
          )}
          {o.goal.targetDate && <span className="text-slate-400"> · thi ngày {new Date(o.goal.targetDate).toLocaleDateString('vi-VN')}</span>}
        </p>
      )}
      {e.next && (
        <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-slate-700">
          Đúng thêm <b className="text-slate-900">{e.next.needCorrect}</b> câu trên 100 câu Reading để lên <b className="text-slate-900">{e.next.target}</b>. Bạn đang mất nhiều điểm nhất ở{' '}
          <b className="text-slate-900">{PART_LABEL[e.next.focusPart].name}</b> ({e.lost?.find((l) => l.part === e.next!.focusPart)?.lost ?? 0} câu sai / {e.next.focusPart === 'PART_7' ? 54 : e.next.focusPart === 'PART_6' ? 16 : 30}).
        </p>
      )}
    </section>
  );
};

const PartsTable: React.FC<{ o: ReadingOverview }> = ({ o }) => (
  <section className="rounded-2xl border border-slate-200 bg-white">
    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
      <p className="font-semibold text-slate-900">Theo từng Part</p>
      <span className="text-xs text-slate-500">200 câu gần nhất mỗi Part</span>
    </div>
    <ul className="divide-y divide-slate-200">
      {o.parts.map((p) => (
        <li key={p.part} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-3 sm:grid-cols-[150px_1fr_120px_auto]">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900">{PART_LABEL[p.part].name}</p>
            <p className="text-xs text-slate-500">
              {PART_LABEL[p.part].vi} · {p.answered} câu
            </p>
          </div>
          <AccuracyBar value={p.accuracy} className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" />
          <div className="max-sm:hidden">
            <PaceTag avgSec={p.avgSec} targetSec={p.targetSec} />
            {p.slowPct !== null && p.slowPct > 0 && <p className="mt-0.5 text-[11px] text-slate-500">{p.slowPct}% câu quá nhịp</p>}
          </div>
          <Link to={PART_LINK[p.part]} className="inline-flex items-center gap-0.5 text-sm font-semibold text-indigo-700 hover:underline">
            Luyện <ChevronRight className="h-4 w-4" />
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

const TOOLS = [
  { to: '/app/reading/part-5', icon: ListChecks, title: 'Part 5 theo chủ điểm', desc: 'Chọn chủ điểm ngữ pháp / từ vựng, 10 câu kèm giải thích, xem độ chính xác từng chủ điểm.' },
  { to: '/app/reading/speed', icon: Zap, title: 'Speed Part 5', desc: '30 câu trong 10 phút (20 giây / câu) như đề thật, chấm khi nộp, so với kỷ lục.' },
  { to: '/app/reading/mo-phong', icon: Timer, title: 'Mô phỏng Reading 75 phút', desc: 'Đề 100 câu (hoặc 50 câu) đúng cấu trúc, mốc nhịp từng Part, điểm quy đổi và phân tích sau khi nộp.' },
  { to: '/app/reading/luyen?kind=P6_TEXT&n=4', icon: Layers, title: 'Part 6 · Hoàn thành đoạn văn', desc: '4 đoạn văn, mỗi đoạn 4 chỗ trống: ngữ pháp, từ vựng, từ nối và chọn câu phù hợp.' },
  { to: '/app/reading/part-7', icon: Newspaper, title: 'Part 7 chuyên sâu', desc: 'Luyện theo 9 dạng câu hỏi, đoạn kép / đoạn ba, đọc lướt – tìm nhanh.' },
];

const SpeedCard: React.FC<{ o: ReadingOverview }> = ({ o }) => {
  const { best, recent } = o.speed;
  const rows = [...recent].reverse();
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-slate-900">Speed Part 5</p>
        <Zap className="h-4 w-4 text-amber-500" />
      </div>
      {best ? (
        <>
          <p className="mt-2 text-sm text-slate-500">Kỷ lục</p>
          <p className="font-display text-2xl font-bold tabular-nums text-slate-900">
            {best.correct}/{best.total} <span className="text-sm font-medium text-slate-500">· {Math.round(best.timeSec / best.total)}s / câu</span>
          </p>
          {/* Các lần gần đây: cột = % đúng */}
          <div className="mt-3 flex h-14 items-end gap-1.5" aria-label="Các lần Speed gần đây">
            {rows.map((r) => (
              <div key={r.attemptId} className="flex-1 rounded-t bg-indigo-500/80" style={{ height: `${Math.max(6, (r.correct / r.total) * 100)}%` }} title={`${fmtDay(r.date)}: ${r.correct}/${r.total} · ${fmtDuration(r.timeSec)}`} />
            ))}
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-slate-500">Chưa có lượt nào. Thử 30 câu trong 10 phút để biết tốc độ hiện tại.</p>
      )}
      <Button to="/app/reading/speed" variant="outline" size="sm" fullWidth className="mt-4" leftIcon={<Timer className="h-4 w-4" />}>
        {best ? 'Phá kỷ lục' : 'Làm lượt đầu tiên'}
      </Button>
    </section>
  );
};

const KIND_LABEL: Record<string, string> = { P5_TOPIC: 'Chủ điểm', P5_SPEED: 'Speed', P7_TYPE: 'Dạng câu', P7_MULTI: 'Đoạn kép', P7_SKIM: 'Đọc lướt', P6_TEXT: 'Part 6', R_SIM: 'Mô phỏng' };
const RecentCard: React.FC<{ rows: ReadingSessionRow[] }> = ({ rows }) => (
  <section className="rounded-2xl border border-slate-200 bg-white">
    <p className="border-b border-slate-200 px-5 py-3 font-semibold text-slate-900">Phiên gần đây</p>
    {rows.length ? (
      <ul className="divide-y divide-slate-200">
        {rows.map((r) => (
          <li key={r.attemptId} className="flex items-center gap-3 px-5 py-2.5 text-sm">
            <span className="w-16 shrink-0 rounded-md bg-slate-900/[0.05] px-1.5 py-0.5 text-center text-[11px] font-semibold text-slate-600">{KIND_LABEL[r.kind] ?? r.kind}</span>
            <span className="min-w-0 flex-1 truncate text-slate-700">{r.label}</span>
            <span className="shrink-0 tabular-nums text-slate-900">
              {r.correct}/{r.total}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="px-5 py-4 text-sm text-slate-500">Các phiên luyện Reading sẽ hiện ở đây.</p>
    )}
  </section>
);

export const StudentReadingPage: React.FC = () => {
  useDocumentTitle('Luyện Reading TOEIC');
  const { data: o, isLoading } = useReadingOverview();
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Luyện tập', to: '/app/practice' }, { label: 'Reading TOEIC' }]} title="Luyện Reading TOEIC" />
      <p className="-mt-4 mb-6 max-w-2xl text-sm text-slate-500">Part 5 · 6 · 7 trong 75 phút. Theo dõi điểm ước tính, độ chính xác và tốc độ từng Part, luyện đúng chỗ đang mất điểm.</p>
      {isLoading || !o ? (
        <div className="space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-48" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-6">
            <EstimateCard o={o} />
            <PartsTable o={o} />

            {o.weakTopics.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                  <p className="inline-flex items-center gap-2 font-semibold text-slate-900">
                    <Target className="h-4 w-4 text-rose-600" /> Chủ điểm Part 5 cần luyện
                  </p>
                  <Link to="/app/reading/part-5" className="text-xs font-semibold text-indigo-700 hover:underline">
                    Tất cả chủ điểm
                  </Link>
                </div>
                <ul className="divide-y divide-slate-200">
                  {o.weakTopics.map((t) => (
                    <li key={t.tagId} className="flex items-center gap-4 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{t.title}</p>
                        <AccuracyBar value={t.accuracy} className="mt-1 max-w-xs" />
                      </div>
                      <Button size="sm" variant="outline" onClick={() => navigate(`/app/reading/luyen?kind=P5_TOPIC&tag=${t.tagId}`)}>
                        Luyện 10 câu
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <p className="mb-3 font-semibold text-slate-900">Công cụ luyện Reading</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {TOOLS.map((t) => (
                  <Link key={t.to} to={t.to} className="group flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-400">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700">
                      <t.icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 font-semibold text-slate-900">
                        {t.title} <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-slate-500">{t.desc}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          </div>

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
            <SpeedCard o={o} />
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="inline-flex items-center gap-2 font-semibold text-slate-900">
                <Gauge className="h-4 w-4 text-indigo-600" /> Nhịp chuẩn 75 phút
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {[
                  ['Part 5 · 30 câu', '10 phút', '20s / câu'],
                  ['Part 6 · 16 câu', '8 phút', '30s / câu'],
                  ['Part 7 · 54 câu', '55 phút', '~60s / câu'],
                  ['Dò lại', '2 phút', ''],
                ].map(([a, b, c]) => (
                  <li key={a} className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">{a}</span>
                    <span className="tabular-nums text-slate-900">
                      {b} {c && <span className="text-xs text-slate-400">· {c}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <RecentCard rows={o.recent} />
            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <p className="font-semibold text-slate-900">Từ lưu từ đoạn văn</p>
                <Link to="/app/vocabulary" className="text-xs font-semibold text-indigo-700 hover:underline">
                  Sổ từ
                </Link>
              </div>
              {o.savedWords.length ? (
                <ul className="divide-y divide-slate-200">
                  {o.savedWords.slice(0, 6).map((w) => (
                    <li key={w.wordId} className="px-5 py-2.5 text-sm">
                      <p>
                        <b className="text-slate-900">{w.word}</b> <span className="text-slate-600">— {w.meaning}</span>
                      </p>
                      {w.sentence && <p className="mt-0.5 line-clamp-2 text-xs italic text-slate-500">{w.sentence}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-4 text-sm text-slate-500">Khi luyện Part 6 / 7, bôi đen một từ trong đoạn văn để xem nghĩa và lưu kèm câu ví dụ.</p>
              )}
            </section>
            <Link to="/app/mistakes" className={cn('flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-700 hover:border-slate-400')}>
              <BookOpenText className="h-4 w-4 text-amber-600" /> Câu Reading làm sai được lưu ở Sổ tay lỗi sai
              <ChevronRight className="ml-auto h-4 w-4 text-slate-400" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
};
