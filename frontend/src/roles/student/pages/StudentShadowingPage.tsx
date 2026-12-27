/**
 * Nghe & nói theo — danh sách video YouTube có phụ đề theo câu (kho + video tự thêm).
 * Bấm thẻ → trang luyện (StudentShadowingPlayerPage). "Thêm video YouTube": dán link, AI chép phụ đề chạy nền.
 */
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, Loader2, Mic, Play, Plus, RotateCcw, Search, Trash2, Youtube } from 'lucide-react';
import type { ShadowVideoCard } from '@toeic-vstep/shared';
import { useDocumentTitle } from '@/shared/hooks';
import { Badge, Button, Chip, ConfirmDialog, EmptyState, Input, LoadErrorBanner, Modal, PageHeader, SkeletonGrid } from '@/shared/components/ui';
import { useAddShadowVideo, useDeleteShadowVideo, useShadowVideos } from '@/shared/api/shadowing';
import { errorMessage } from '@/shared/api/client';
import { toast } from '@/shared/stores/uiStore';
import { cn } from '@/shared/utils';

type Tab = 'ALL' | 'MINE' | 'DOING';
const PAGE = 24;
const LEVELS = ['A2', 'B1', 'B2', 'C1'];

export const fmtDuration = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');
export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

const VideoCard: React.FC<{ v: ShadowVideoCard; onDelete: () => void; onRetry: () => void; retrying: boolean; delay: number }> = ({ v, onDelete, onRetry, retrying, delay }) => {
  const done = v.progress?.done.length ?? 0;
  const pct = v.sentences ? Math.round((done / v.sentences) * 100) : 0;
  const ready = v.status === 'READY';
  const body = (
    <>
      <div className="relative aspect-video overflow-hidden bg-slate-900">
        <img src={ytThumb(v.youtubeId)} alt="" loading="lazy" className={cn('h-full w-full object-cover transition-transform duration-700', ready && 'group-hover:scale-105', !ready && 'opacity-60')} />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {v.level && (
            <Badge tone="indigo" solid size="xs">
              {v.level}
            </Badge>
          )}
          {v.source === 'MINE' && (
            <Badge tone="amber" solid size="xs">
              Của tôi
            </Badge>
          )}
        </div>
        {!!v.durationSec && <span className="absolute bottom-3 left-3 rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">{fmtDuration(v.durationSec)}</span>}
        {ready ? (
          <span className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-indigo-600 shadow-lg ring-4 ring-white/30 transition-transform group-hover:scale-110">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
        ) : v.status === 'PROCESSING' ? (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold text-white">
            <Loader2 className="h-7 w-7 animate-spin" /> AI đang chép phụ đề…
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="line-clamp-2 font-semibold leading-snug text-slate-900">{v.title}</p>
        {v.channel && <p className="mt-1 truncate text-[13px] text-slate-500">{v.channel}</p>}
        <div className="mt-auto pt-4">
          {v.status === 'FAILED' ? (
            <div className="flex items-start gap-2 text-[13px] text-rose-600">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{v.error || 'Chưa xử lý được video này'}</span>
            </div>
          ) : v.status === 'PROCESSING' ? (
            <p className="text-[13px] text-slate-500">Thường mất 15–60 giây, bạn cứ làm việc khác.</p>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-slate-500">{done ? `Đã nói theo ${done}/${v.sentences} câu` : `${v.sentences} câu · Sẵn sàng luyện`}</p>
                {done > 0 && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-[13px] font-semibold text-indigo-700 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
                <Mic className="h-3.5 w-3.5" /> {done ? 'Luyện tiếp' : 'Luyện nói theo'}
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg animate-fade-up" style={{ animationDelay: `${delay}ms` }}>
      {ready ? (
        <Link to={`/app/listen-repeat/${v.id}`} className="flex flex-1 flex-col">
          {body}
        </Link>
      ) : (
        <div className="flex flex-1 flex-col">{body}</div>
      )}
      {v.source === 'MINE' && (
        <div className="absolute right-2 top-2 flex gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
          {v.status === 'FAILED' && (
            <button type="button" onClick={onRetry} disabled={retrying} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow hover:text-indigo-700" aria-label="Thử lại" title="Thử lại">
              {retrying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            </button>
          )}
          <button type="button" onClick={onDelete} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow hover:text-rose-600" aria-label="Xoá video" title="Xoá video">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};

const AddVideoDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [url, setUrl] = useState('');
  const add = useAddShadowVideo();
  const navigate = useNavigate();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    add.mutate(url.trim(), {
      onSuccess: (v) => {
        setUrl('');
        onClose();
        if (v.status === 'READY') navigate(`/app/listen-repeat/${v.id}`);
        else toast.success('Đã thêm video', 'AI đang chép phụ đề — video sẽ sẵn sàng sau ít phút.');
      },
    });
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<Youtube />}
      title="Thêm video YouTube"
      description="Dán link video tiếng Anh bất kỳ. AI sẽ nghe và chép phụ đề theo từng câu kèm bản dịch (tối đa 15 phút đầu)."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="gradient" type="submit" form="add-shadow-video" loading={add.isPending} disabled={!url.trim()}>
            Thêm video
          </Button>
        </>
      }
    >
      <form id="add-shadow-video" onSubmit={submit} className="space-y-3">
        <Input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" leftIcon={<Youtube className="h-4 w-4" />} error={add.error ? errorMessage(add.error) : undefined} />
        <ul className="space-y-1 text-[13px] text-slate-500">
          <li>• Nên chọn video nói rõ ràng: bài giảng, phỏng vấn, vlog, TED, tin tức.</li>
          <li>• Video bị chủ kênh chặn nhúng sẽ không phát được trên web.</li>
        </ul>
      </form>
    </Modal>
  );
};

export const StudentShadowingPage: React.FC = () => {
  useDocumentTitle('Nghe & nói theo');
  const { data, isLoading, error, refetch } = useShadowVideos();
  const del = useDeleteShadowVideo();
  const retry = useAddShadowVideo();
  const [tab, setTab] = useState<Tab>('ALL');
  const [level, setLevel] = useState<string | null>(null);
  const [channel, setChannel] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<ShadowVideoCard | null>(null);

  const items = data?.items ?? [];
  const channels = useMemo(() => [...new Set(items.filter((v) => v.source === 'LIBRARY' && v.channel).map((v) => v.channel!))], [items]);
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return items
      .filter((v) => (tab === 'MINE' ? v.source === 'MINE' : tab === 'DOING' ? (v.progress?.done.length ?? 0) > 0 : true))
      .filter((v) => !level || v.level === level)
      .filter((v) => !channel || v.channel === channel)
      .filter((v) => !k || v.title.toLowerCase().includes(k) || v.channel?.toLowerCase().includes(k))
      .sort((a, b) => (tab === 'DOING' ? (b.progress?.updatedAt ?? '').localeCompare(a.progress?.updatedAt ?? '') : 0));
  }, [items, tab, level, channel, q]);
  const mineCount = items.filter((v) => v.source === 'MINE').length;
  const doingCount = items.filter((v) => (v.progress?.done.length ?? 0) > 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Mic />}
        title={
          <>
            Nghe & <span className="mark">nói theo</span>
          </>
        }
        description="Chọn video có phụ đề, nghe từng câu rồi nói đuổi theo người bản xứ. Máy nhận giọng nói và chấm độ khớp từng từ."
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Nghe & nói theo' }]}
        actions={
          <span data-tour="shadow-add" className="inline-flex">
            <Button variant="gradient" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>
              Thêm video YouTube
            </Button>
          </span>
        }
      />
      <LoadErrorBanner errors={error ? [error] : []} onRetry={() => void refetch()} />

      <div data-tour="shadow-filter" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['ALL', `Tất cả video`],
              ['MINE', `Video của tôi${mineCount ? ` (${mineCount})` : ''}`],
              ['DOING', `Đang luyện${doingCount ? ` (${doingCount})` : ''}`],
            ] as [Tab, string][]
          ).map(([k, l]) => (
            <Chip key={k} active={tab === k} onClick={() => (setTab(k), setLimit(PAGE))}>
              {l}
            </Chip>
          ))}
          <div className="ml-auto w-full sm:w-64">
            <Input inputSize="sm" value={q} onChange={(e) => (setQ(e.target.value), setLimit(PAGE))} placeholder="Tìm video, kênh…" leftIcon={<Search className="h-4 w-4" />} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
          <span className="mr-1 text-slate-500">Trình độ:</span>
          {LEVELS.map((l) => (
            <button key={l} type="button" onClick={() => setLevel(level === l ? null : l)} className={cn('rounded-lg border px-2.5 py-1 font-semibold transition-colors', level === l ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400')}>
              {l}
            </button>
          ))}
          {channels.length > 1 && <span className="ml-3 mr-1 text-slate-500">Kênh:</span>}
          {channels.length > 1 &&
            channels.map((c) => (
              <button key={c} type="button" onClick={() => setChannel(channel === c ? null : c)} className={cn('rounded-lg border px-2.5 py-1 font-medium transition-colors', channel === c ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400')}>
                {c}
              </button>
            ))}
        </div>
      </div>

      {isLoading ? (
        <SkeletonGrid count={6} cols="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={tab === 'MINE' ? <Youtube /> : <Clock />}
          title={tab === 'MINE' ? 'Bạn chưa thêm video nào' : tab === 'DOING' ? 'Chưa luyện video nào' : 'Không có video phù hợp'}
          description={tab === 'MINE' ? 'Dán link YouTube tiếng Anh bạn thích — AI chép phụ đề để bạn luyện theo từng câu.' : 'Thử bỏ bớt bộ lọc.'}
          action={
            tab === 'MINE' && (
              <Button variant="gradient" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>
                Thêm video YouTube
              </Button>
            )
          }
        />
      ) : (
        <>
          <div data-tour="shadow-list" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shown.slice(0, limit).map((v, i) => (
              <VideoCard key={v.id} v={v} delay={Math.min(i % PAGE, 12) * 40} onDelete={() => setToDelete(v)} retrying={retry.isPending && retry.variables === v.youtubeId} onRetry={() => retry.mutate(v.youtubeId, { onError: (e) => toast.error('Chưa thử lại được', errorMessage(e)) })} />
            ))}
          </div>
          {shown.length > limit && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>
                {`Xem thêm ${Math.min(PAGE, shown.length - limit)} video`}
              </Button>
            </div>
          )}
        </>
      )}

      <AddVideoDialog open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        title="Xoá video này?"
        message={toDelete ? `«${toDelete.title}» và tiến độ luyện của video sẽ bị xoá.` : undefined}
        confirmText="Xoá video"
        loading={del.isPending}
        onConfirm={() => toDelete && del.mutate(toDelete.id, { onSuccess: () => setToDelete(null), onError: (e) => toast.error('Chưa xoá được', errorMessage(e)) })}
      />
    </div>
  );
};

export default StudentShadowingPage;
