/**
 * Luyện Reading TOEIC — trang tổng quan /app/reading.
 * Thứ tự đọc: (1) chọn Part để luyện — mỗi thẻ Part gộp số liệu của tôi + cách luyện của Part đó,
 * (2) làm bài tính giờ (Speed Part 5, Mô phỏng 75 phút), (3) điểm ước tính + chủ điểm yếu.
 * Cột phải: phiên gần đây, từ đã lưu, sổ lỗi sai.
 */
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpenText, ChevronRight, Layers, ListChecks, Newspaper, Target, Timer, Zap, type LucideIcon } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, PageHeader, Skeleton } from '@/shared/components/ui';
import { PART_LABEL, useReadingOverview, type ReadingOverview, type ReadingPart, type ReadingSessionRow } from '@/shared/api/reading';
import { cn } from '@/shared/utils';
import { AccuracyBar, PaceTag } from './readingUi';

/** Cấu hình thẻ luyện từng Part: cấu trúc trong đề + cách luyện chính + cách luyện phụ */
const PART_CFG: Record<
  ReadingPart,
  {
    icon: LucideIcon;
    spec: string;
    desc: string;
    main: { label: string; to: string };
    more: { label: string; to: string }[];
  }
> = {
  PART_5: {
    icon: ListChecks,
    spec: '30 câu · 10 phút · 20 giây / câu',
    desc: 'Điền từ vào câu: ngữ pháp và từ vựng. Chọn chủ điểm, làm 10 câu, xem giải thích ngay.',
    main: { label: 'Luyện theo chủ điểm', to: '/app/reading/part-5' },
    more: [{ label: 'Speed 30 câu / 10 phút', to: '/app/reading/speed' }],
  },
  PART_6: {
    icon: Layers,
    spec: '16 câu · 8 phút · 30 giây / câu',
    desc: '4 đoạn văn, mỗi đoạn 4 chỗ trống: ngữ pháp, từ vựng, từ nối và chọn câu phù hợp.',
    main: {
      label: 'Luyện 4 đoạn văn',
      to: '/app/reading/luyen?kind=P6_TEXT&n=4',
    },
    more: [],
  },
  PART_7: {
    icon: Newspaper,
    spec: '54 câu · 55 phút · ~60 giây / câu',
    desc: 'Đọc hiểu đoạn đơn, đoạn kép, đoạn ba. Luyện theo dạng câu hỏi bạn hay sai.',
    main: { label: 'Luyện theo dạng câu', to: '/app/reading/part-7' },
    more: [
      { label: 'Đoạn kép', to: '/app/reading/luyen?kind=P7_MULTI&docs=2&n=2' },
      { label: 'Đọc lướt', to: '/app/reading/luyen?kind=P7_SKIM&n=3' },
    ],
  },
};
const CONF: Record<string, string> = {
  LOW: 'Độ tin cậy thấp',
  MEDIUM: 'Độ tin cậy vừa',
  HIGH: 'Độ tin cậy cao',
};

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
        <div
          className="absolute inset-y-0 rounded-full bg-indigo-500/25"
          style={{
            left: pct(e.low!),
            width: `calc(${pct(e.high!)} - ${pct(e.low!)})`,
          }}
        />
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
          <b className="text-slate-900">{PART_LABEL[e.next.focusPart].name}</b> ({e.lost?.find((l) => l.part === e.next!.focusPart)?.lost ?? 0} câu sai / {e.next.focusPart === 'PART_7' ? 54 : e.next.focusPart === 'PART_6' ? 16 : 30}
          ).{' '}
          <Link to={PART_CFG[e.next.focusPart].main.to} className="whitespace-nowrap font-semibold text-indigo-700 hover:underline">
            Luyện {PART_LABEL[e.next.focusPart].name} ngay →
          </Link>
        </p>
      )}
    </section>
  );
};

/** Ba thẻ Part: cấu trúc đề, số liệu của tôi (độ chính xác, nhịp), nút luyện chính + cách luyện phụ */
const PartCards: React.FC<{ o: ReadingOverview; focus?: ReadingPart }> = ({ o, focus }) => (
  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
    {o.parts.map((p) => {
      const c = PART_CFG[p.part];
      return (
        <article key={p.part} className={cn('flex flex-col rounded-2xl border bg-white p-5', p.part === focus ? 'border-indigo-400' : 'border-slate-200')}>
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700">
              <c.icon className="h-5 w-5" />
            </span>
            {p.part === focus && <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">Nên luyện</span>}
          </div>
          <p className="mt-3 font-display text-lg font-bold text-slate-900">
            {PART_LABEL[p.part].name} <span className="font-sans text-sm font-semibold text-slate-500">· {PART_LABEL[p.part].vi}</span>
          </p>
          <p className="text-xs text-slate-500">{c.spec}</p>
          <p className="mt-2 text-[13px] leading-snug text-slate-600">{c.desc}</p>

          {/* Số liệu của tôi */}
          <div className="mt-4 space-y-1.5 rounded-xl bg-slate-900/[0.03] px-3 py-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Độ chính xác</span>
              <span>{p.answered ? `${p.answered} câu đã làm` : 'Chưa làm'}</span>
            </div>
            <AccuracyBar value={p.accuracy} />
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Tốc độ</span>
              <PaceTag avgSec={p.avgSec} targetSec={p.targetSec} />
            </div>
          </div>

          <div className="mt-4 flex flex-1 flex-col justify-end gap-2">
            <Button to={c.main.to} variant={p.part === focus ? 'primary' : 'outline'} fullWidth rightIcon={<ArrowRight className="h-4 w-4" />}>
              {c.main.label}
            </Button>
            {/* Luôn giữ 1 dòng để nút chính của 3 thẻ thẳng hàng */}
            {c.more.length === 0 ? (
              <p aria-hidden className="text-xs">&nbsp;</p>
            ) : (
              <p className="text-center text-xs text-slate-500">
                hoặc{' '}
                {c.more.map((m, i) => (
                  <React.Fragment key={m.to}>
                    {i > 0 && ' · '}
                    <Link to={m.to} className="font-semibold text-indigo-700 hover:underline">
                      {m.label}
                    </Link>
                  </React.Fragment>
                ))}
              </p>
            )}
          </div>
        </article>
      );
    })}
  </div>
);

/** Bài tính giờ như đề thật: Speed Part 5 (kèm kỷ lục) và Mô phỏng Reading 75 phút */
const TimedCards: React.FC<{ o: ReadingOverview }> = ({ o }) => {
  const best = o.speed.best;
  const sim = o.sims[0];
  const rows: {
    to: string;
    icon: LucideIcon;
    title: string;
    desc: string;
    stat: string | null;
    cta: string;
  }[] = [
    {
      to: '/app/reading/mo-phong',
      icon: Timer,
      title: 'Mô phỏng Reading 75 phút',
      desc: '100 câu (hoặc 50 câu) đúng cấu trúc đề, có mốc thời gian từng Part, điểm quy đổi khi nộp.',
      stat: sim ? `Lần gần nhất: ${sim.correct}/${sim.total} câu đúng` : null,
      cta: 'Bắt đầu mô phỏng',
    },
    {
      to: '/app/reading/speed',
      icon: Zap,
      title: 'Speed Part 5',
      desc: '30 câu trong 10 phút (20 giây / câu), chấm khi nộp và so với kỷ lục của bạn.',
      stat: best ? `Kỷ lục: ${best.correct}/${best.total} · ${Math.round(best.timeSec / best.total)} giây / câu` : null,
      cta: best ? 'Phá kỷ lục' : 'Làm lượt đầu tiên',
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {rows.map((r) => (
        <Link key={r.to} to={r.to} className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-400">
          <span className="flex items-center gap-2 font-semibold text-slate-900">
            <r.icon className="h-4 w-4 text-amber-600" /> {r.title}
          </span>
          <span className="mt-1 flex-1 text-[13px] leading-snug text-slate-500">{r.desc}</span>
          {r.stat && <span className="mt-2 text-xs font-semibold tabular-nums text-slate-700">{r.stat}</span>}
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700">
            {r.cta} <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      ))}
    </div>
  );
};

const SectionTitle: React.FC<{
  n: number;
  children: React.ReactNode;
  hint?: string;
}> = ({ n, children, hint }) => (
  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
    <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">{n}</span>
      {children}
    </h2>
    {hint && <span className="text-xs text-slate-500">{hint}</span>}
  </div>
);

const KIND_LABEL: Record<string, string> = {
  P5_TOPIC: 'Chủ điểm',
  P5_SPEED: 'Speed',
  P7_TYPE: 'Dạng câu',
  P7_MULTI: 'Đoạn kép',
  P7_SKIM: 'Đọc lướt',
  P6_TEXT: 'Part 6',
  R_SIM: 'Mô phỏng',
};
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
      <p className="-mt-4 mb-6 max-w-2xl text-sm text-slate-500">Reading TOEIC gồm Part 5 · 6 · 7, 100 câu trong 75 phút. Chọn Part muốn luyện bên dưới; thẻ có nhãn “Nên luyện” là phần bạn đang mất nhiều điểm nhất.</p>
      {isLoading || !o ? (
        <div className="space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-48" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-8">
            <section>
              <SectionTitle n={1} hint="Số liệu tính trên 200 câu gần nhất mỗi Part">
                Chọn Part để luyện
              </SectionTitle>
              <PartCards o={o} focus={o.estimate.next?.focusPart} />
            </section>

            <section>
              <SectionTitle n={2}>Làm bài tính giờ như đề thật</SectionTitle>
              <TimedCards o={o} />
            </section>

            <section className="space-y-4">
              <SectionTitle n={3}>Tiến độ của bạn</SectionTitle>
              <EstimateCard o={o} />
              {o.weakTopics.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white">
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
                </div>
              )}
            </section>
          </div>

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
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
