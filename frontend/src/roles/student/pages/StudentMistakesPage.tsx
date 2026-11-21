import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Target, RotateCcw, XCircle, Lightbulb, Flame } from 'lucide-react';
import { useDocumentTitle } from '@/shared/hooks';
import { Button, Card, EmptyState, PageHeader, StatCard, Tabs } from '@/shared/components/ui';
import { Stagger } from '@/shared/components/motion';
import { MISTAKE_CAUSE_LABEL } from '@/shared/constants/student';
import { useMistakes, useUpdateMistake } from '@/shared/api/learner';
import { errorMessage } from '@/shared/api/client';
import type { MistakeCause } from '@/shared/types';
import { cn, formatDate, timeAgo } from '@/shared/utils';
import { toast } from '@/shared/stores/uiStore';
import '@/engines/exam/QuestionRenderer.css';

/** Lời giải dạng "Bước 1: … Bước 2: … Mẹo: …" viết liền một đoạn → tách mỗi bước một dòng */
const explanationSteps = (text: string) =>
  text
    .split(/\s*(?=Bước \d+\s*:|Mẹo\s*:|Lưu ý\s*:)/)
    .map((t) => t.trim())
    .filter(Boolean);

export const StudentMistakesPage: React.FC = () => {
  useDocumentTitle('Sổ tay lỗi sai');
  const { data: items = [], isLoading } = useMistakes();
  const update = useUpdateMistake();
  const [tab, setTab] = useState('open');
  const [cause, setCause] = useState<MistakeCause | 'ALL'>('ALL');
  const [expanded, setExpanded] = useState<string | null>(null);
  const now = Date.now();

  const inTab = useMemo(() => items.filter((m) => (tab === 'open' ? !m.isResolved : m.isResolved)), [items, tab]);
  const list = useMemo(() => inTab.filter((m) => cause === 'ALL' || m.cause === cause), [inTab, cause]);
  const dueToday = items.filter((m) => !m.isResolved && new Date(m.nextReviewAt).getTime() <= now).length;
  const causes = Object.keys(MISTAKE_CAUSE_LABEL) as MistakeCause[];
  // bộ lọc đếm theo tab đang xem; biểu đồ bên phải tính trên toàn bộ câu sai
  const filterStats = causes.map((c) => ({ key: c, label: MISTAKE_CAUSE_LABEL[c].label, value: inTab.filter((m) => m.cause === c).length })).filter((s) => s.value > 0);
  const causeStats = causes
    .map((c) => ({ key: c, label: MISTAKE_CAUSE_LABEL[c].label, value: items.filter((m) => m.cause === c).length }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);
  const topCauses = causeStats.slice(0, 2).map((c) => c.label);

  const resolve = (id: string) => {
    update.mutate(
      { id, isResolved: true },
      {
        onSuccess: () => toast.success('Đã đánh dấu đã hiểu', 'Câu này được chuyển sang mục Đã giải quyết.'),
        onError: (e) => toast.error('Chưa cập nhật được', errorMessage(e)),
      }
    );
  };

  return (
    <div>
      <PageHeader
        icon={<AlertTriangle />}
        title="Sổ tay lỗi sai"
        description="Mọi câu sai từ luyện tập và thi thử được tự động lưu kèm đáp án đúng, lời giải và phân loại nguyên nhân."
        actions={
          <Button to="/app/drills" leftIcon={<Target className="w-4 h-4" />} variant="gradient">
            Luyện lại các câu này
          </Button>
        }
      />

      <Stagger className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6" step={70}>
        <StatCard label="Tổng lỗi sai" value={items.length} icon={<AlertTriangle />} tone="violet" />
        <StatCard label="Đã giải quyết" value={items.filter((m) => m.isResolved).length} icon={<CheckCircle2 />} tone="emerald" />
        <StatCard label="Cần ôn hôm nay" value={dueToday} icon={<RotateCcw />} tone="amber" hint="Theo lịch SM-2" />
        <StatCard label="Sai lặp lại" value={items.filter((m) => m.count > 1).length} icon={<Flame />} tone="orange" hint="Sai ≥ 2 lần" />
      </Stagger>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5">
        <div className="space-y-4">
          <div className="flex flex-col gap-3">
            <Tabs
              variant="pill"
              value={tab}
              onChange={(k) => {
                setTab(k);
                setCause('ALL');
              }}
              items={[
                { key: 'open', label: 'Chưa giải quyết', count: items.filter((m) => !m.isResolved).length },
                { key: 'done', label: 'Đã giải quyết', count: items.filter((m) => m.isResolved).length },
              ]}
            />
            {inTab.length > 0 && (
              <div className="flex gap-1.5 flex-wrap" role="radiogroup" aria-label="Lọc theo nguyên nhân">
                {[{ key: 'ALL' as const, label: 'Tất cả', value: inTab.length }, ...filterStats].map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={cause === c.key}
                    onClick={() => setCause(c.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition',
                      cause === c.key ? 'qr-info qr-tint qr-ink' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    )}
                  >
                    {c.label}
                    <span className="text-xs tabular-nums opacity-70">{c.value}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {list.length === 0 ? (
            <Card>
              <EmptyState
                icon={<CheckCircle2 />}
                title={isLoading ? 'Đang tải…' : 'Không có lỗi sai nào'}
                description={isLoading ? undefined : items.length ? 'Không có câu nào trong mục này.' : 'Câu sai khi luyện tập và thi thử sẽ tự động được lưu ở đây.'}
              />
            </Card>
          ) : (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {list.map((m) => {
                const meta = MISTAKE_CAUSE_LABEL[m.cause];
                const open = expanded === m.id;
                const due = new Date(m.nextReviewAt).getTime() <= now;
                const optText = (k: string) => m.question.options.find((o) => o.key === k)?.text;
                const tags = m.question.tags.filter((t) => !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(t));
                return (
                  <li key={m.id} className="px-4 py-4 md:px-5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{m.question.partOrSkill.replace('_', ' ')}</span>
                      <span aria-hidden>·</span>
                      <span>{meta.label}</span>
                      {m.count > 1 && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="qr-bad qr-ink font-semibold">Sai {m.count} lần</span>
                        </>
                      )}
                      {m.isResolved ? (
                        <span className="qr-ok qr-ink ml-auto inline-flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Đã hiểu
                        </span>
                      ) : (
                        due && (
                          <span className="qr-warn qr-ink ml-auto inline-flex items-center gap-1 font-semibold">
                            <RotateCcw className="h-3.5 w-3.5" /> Cần ôn hôm nay
                          </span>
                        )
                      )}
                    </div>

                    <p className="mt-1.5 text-[15px] font-semibold leading-snug text-slate-900">{m.question.stem}</p>

                    <dl className="mt-2.5 grid gap-1 text-sm">
                      <div className="flex items-start gap-2">
                        <XCircle className="qr-bad qr-ink mt-0.5 h-4 w-4 shrink-0" />
                        <dt className="w-24 shrink-0 text-slate-500">Bạn chọn</dt>
                        <dd className="min-w-0 text-slate-700">
                          {m.userAnswer ? (
                            <>
                              <b className="font-semibold">{m.userAnswer}.</b> {optText(m.userAnswer)}
                            </>
                          ) : (
                            'Bỏ trống'
                          )}
                        </dd>
                      </div>
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="qr-ok qr-ink mt-0.5 h-4 w-4 shrink-0" />
                        <dt className="w-24 shrink-0 text-slate-500">Đáp án đúng</dt>
                        <dd className="min-w-0 font-medium text-slate-900">
                          <b className="font-semibold">{m.correctAnswer}.</b> {optText(m.correctAnswer)}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <p className="text-xs text-slate-500">
                        {m.source} · {formatDate(m.date)}
                        {!m.isResolved && <> · Ôn lại {due ? 'hôm nay' : timeAgo(m.nextReviewAt).replace('trước', 'tới')}</>}
                      </p>
                      <button
                        type="button"
                        onClick={() => setExpanded(open ? null : m.id)}
                        aria-expanded={open}
                        className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-indigo-700 transition hover:bg-slate-100"
                      >
                        {open ? 'Ẩn lời giải' : 'Xem lời giải'}
                        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
                      </button>
                    </div>

                    {open && (
                      <div className="mt-3 space-y-3">
                        <div className="qr-info qr-edge rounded-lg bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-800">
                          <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-900">
                            <Lightbulb className="h-4 w-4 text-slate-500" /> Lời giải
                          </p>
                          {m.question.explanation ? (
                            <div className="space-y-1">
                              {explanationSteps(m.question.explanation).map((line, i) => {
                                const head = line.match(/^(Bước \d+|Mẹo|Lưu ý)\s*:/);
                                return (
                                  <p key={i}>
                                    {head ? (
                                      <>
                                        <b className="font-semibold text-slate-900">{head[0]}</b>
                                        {line.slice(head[0].length)}
                                      </>
                                    ) : (
                                      line
                                    )}
                                  </p>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-slate-500">Chưa có lời giải cho câu này.</p>
                          )}
                        </div>
                        {(tags.length > 0 || !m.isResolved) && (
                          <div className="flex flex-wrap items-center gap-2">
                            {tags.length > 0 && <p className="text-xs text-slate-500">{tags.map((t) => `#${t}`).join('  ')}</p>}
                            {!m.isResolved && (
                              <div className="ml-auto flex flex-wrap gap-2">
                                <Button size="sm" variant="ghost" to="/app/drills" leftIcon={<Target className="w-4 h-4" />}>
                                  Luyện câu tương tự
                                </Button>
                                <Button size="sm" variant="outline" leftIcon={<CheckCircle2 className="w-4 h-4" />} onClick={() => resolve(m.id)} disabled={update.isPending}>
                                  Đánh dấu đã hiểu
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <p className="text-sm font-semibold text-slate-900">Phân bố nguyên nhân</p>
            <p className="mt-0.5 text-xs text-slate-500">Tính trên {items.length} câu sai</p>
            {causeStats.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">Chưa có dữ liệu.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {causeStats.map((c) => {
                  const pct = Math.round((c.value / Math.max(1, items.length)) * 100);
                  return (
                    <li key={c.key}>
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="text-slate-700">{c.label}</span>
                        <span className="tabular-nums text-slate-500">
                          {c.value} <span className="text-xs">· {pct}%</span>
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-slate-500" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card>
            <p className="text-sm font-semibold text-slate-900">Nên ôn gì tiếp</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {topCauses.length ? (
                <>
                  Bạn sai nhiều nhất ở nhóm{' '}
                  {topCauses.map((c, i) => (
                    <React.Fragment key={c}>
                      {i > 0 && ' và '}
                      <b className="font-semibold text-slate-900">{c}</b>
                    </React.Fragment>
                  ))}
                  . {dueToday > 0 ? `Hôm nay có ${dueToday} câu đến lịch ôn.` : 'Hôm nay chưa có câu nào đến lịch ôn.'}
                </>
              ) : (
                'Chưa đủ dữ liệu để gợi ý. Hãy luyện tập hoặc làm một đề thi thử.'
              )}
            </p>
            <Button size="sm" variant="outline" fullWidth className="mt-3" to="/app/review" leftIcon={<RotateCcw className="w-4 h-4" />}>
              Ôn theo lịch
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
};
