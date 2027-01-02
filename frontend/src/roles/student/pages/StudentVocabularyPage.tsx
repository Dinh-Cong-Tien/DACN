import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, BookMarked, CheckCircle2, RotateCcw, Flame, Volume2, Plus, Layers, Headphones, Briefcase, GraduationCap, FileText, NotebookPen, ArrowLeft, FolderOpen, Map as MapIcon, Target } from 'lucide-react';
import './vocab-tiles.css';
import { useSavedWords } from '@/shared/api/vocabNotes';
import { api, errorMessage } from '@/shared/api/client';
import { useMyWords, useReviewDue, useVocabTopics } from '@/shared/api/learner';
import { useQueryClient } from '@tanstack/react-query';
import type { VocabWord } from '@/shared/types';
import { cn, formatDate } from '@/shared/utils';
import { useDocumentTitle } from '@/shared/hooks';
import { useAuthStore } from '@/shared/stores/authStore';
import { toast } from '@/shared/stores/uiStore';
import { Badge, Button, Card, Chip, Input, Modal, PageHeader, SearchInput, StatCard, EmptyState, Textarea } from '@/shared/components/ui';
import { NamedIcon } from '@/shared/components/ui/named-icon';
import { Img, unsplash } from '@/shared/components/media/Img';
import { appLocale } from '@/shared/i18n';
import { fuzzySearch } from '@toeic-vstep/shared';
import { RATING_GROUPS, inRatingGroup, type RatingSlug } from '@/engines/vocab-flashcard/ratingGroups';

const STATUS_META: Record<VocabWord['status'], { label: string; tone: 'amber' | 'sky' | 'emerald' }> = {
  LEARNING: { label: 'Đang học', tone: 'amber' },
  REVIEWING: { label: 'Đang ôn', tone: 'sky' },
  MASTERED: { label: 'Đã thuộc', tone: 'emerald' },
};

/** Nhóm bộ từ trên trang: chủ đề TOEIC · từ đề thi theo Part · bộ khác (VSTEP, giáo viên tạo…) */
const GROUPS: { key: string; title: string; hint: string; match: (slug: string) => boolean }[] = [
  { key: 'topic', title: 'Từ vựng TOEIC theo chủ đề', hint: 'Từ vựng cốt lõi chia theo ngữ cảnh hay gặp trong đề', match: (s) => s.startsWith('toeic-topic-') },
  { key: 'vstep', title: 'Từ vựng VSTEP theo chủ đề', hint: 'Từ vựng theo đề tài hay gặp trong bài Viết và Nói VSTEP, có IPA, ví dụ và nghĩa tiếng Việt', match: (s) => s.startsWith('vstep-topic-') || s.startsWith('vstep-b1-') },
  { key: 'map', title: 'Từ vựng Listening: Bản đồ & chỉ đường', hint: '200 từ hay gặp trong bài nghe chỉ đường, sơ đồ, hướng dẫn tham quan (TOEIC Part 3–4, VSTEP Listening). Các bộ xếp từ dễ đến khó.', match: (s) => s.startsWith('listening-map-') },
  { key: 'kw-toeic', title: 'Từ khoá TOEIC theo Part', hint: 'Tổng hợp từ tất cả đề TOEIC: từ và cụm từ hay ra nhất ở từng Part, ví dụ lấy từ chính câu trong đề', match: (s) => s.startsWith('kw-toeic-') },
  { key: 'kw-vstep', title: 'Từ khoá VSTEP theo Part', hint: 'Tổng hợp từ tất cả đề VSTEP: từ khoá hay gặp ở từng phần Nghe, Đọc, Viết, Nói, ví dụ lấy từ chính đề thi', match: (s) => s.startsWith('kw-vstep-') },
  { key: 'part', title: 'Từ vựng trong đề thi theo Part', hint: 'Từ xuất hiện trong các đề TOEIC, gom theo Part 1–7', match: (s) => s.startsWith('toeic-exam-vocab-part-') },
  { key: 'other', title: 'Bộ từ khác', hint: '', match: () => true },
];

/** Màu pastel xoay vòng cho thẻ (kiểu VSTEP Owl) */
const TILE_TONES = ['sky', 'lime', 'violet', 'teal', 'orange', 'amber', 'rose', 'indigo'] as const;
type TileTone = (typeof TILE_TONES)[number];

/** Ảnh bìa theo chủ đề: VSTEP dùng ảnh trong public/img/vocab-topics (lấy từ bộ dữ liệu VSTEP), TOEIC dùng ảnh Unsplash */
const LOCAL_TOPIC_IMG: Record<string, string> = {
  'travel-and-transport': 'travel-transport',
  'job-and-career': 'job-and-study',
  hobby: 'entertainment-and-media',
  relationship: 'psychology-and-personality',
};
const LOCAL_TOPIC_FILES = new Set('accidents appearance art-and-culture city communication count-and-time countryside crime-and-law culture-and-religion daily-routine-and-time-management economy-and-money education energy-and-resources entertainment-and-media environment fashion-and-clothing festivals-and-traditions food-and-nutrition global-issues health holiday house job-and-study learning-foreign-languages modern-lifestyle-and-stress psychology-and-personality public-services shopping-and-consumerism size-and-shape sports-and-fitness technology tourism-and-over-tourism travel-transport weather work'.split(' '));
const UNSPLASH_TOPIC_IMG: Record<string, string> = {
  'toeic-topic-office': '1497366216548-37526070297c',
  'toeic-topic-hr': '1521737711867-e3b97375f902',
  'toeic-topic-meetings': '1552664730-d307ca884978',
  'toeic-topic-marketing': '1460925895917-afdab827c52f',
  'toeic-topic-finance': '1554224155-6726b3ff858f',
  'toeic-topic-shopping': '1441986300917-64674bd600d8',
  'toeic-topic-travel': '1436491865332-7a61a109cc05',
  'toeic-topic-dining': '1517248135467-4c7edcad34c4',
  'toeic-topic-manufacturing': '1586528116311-ad8dd3c8310d',
  'toeic-topic-property': '1503387762-592deb58ef4e',
  'toeic-topic-health': '1576091160399-112ba8d25d1d',
  'toeic-topic-tech': '1518770660439-4636190af475',
  'toeic-topic-general': '1497633762265-9d179a990aa6',
  'vstep-topic-food-and-cooking': '1556910103-1c02745aae4d',
  'vstep-topic-environment-and-natural-world': '1441974231531-c6227db76b6e',
  'vstep-topic-health-and-well-being': '1571019613454-1cb2f99b2d8b',
  'vstep-topic-shopping': '1472851294608-062f824d29cc',
};
/** Ảnh cho từ vựng đề thi theo Part 1–7 (ảnh, hỏi đáp, hội thoại, bài nói, câu, đoạn văn, đọc hiểu) */
const PART_IMG = ['1515378791036-0648a3ef77b2', '1543269865-cbf427effbad', '1552664730-d307ca884978', '1484704849700-f032a568e944', '1434030216411-0b793f4b4173', '1456513080510-7bf3a84b82f8', '1513258496099-48168024aec0'];
const FALLBACK_IMG = ['1529070538774-1843cb3265df', '1497633762265-9d179a990aa6', '1513258496099-48168024aec0'];

const topicImage = (slug: string, i: number) => {
  const vstepKey = /^vstep-(?:topic|b1)-(.+)$/.exec(slug)?.[1];
  if (vstepKey) {
    const k = vstepKey;
    const f = LOCAL_TOPIC_IMG[k] ?? k;
    if (LOCAL_TOPIC_FILES.has(f)) return `/img/vocab-topics/${f}.webp`;
  }
  if (slug.startsWith('listening-map-')) return unsplash('1524661135-423995f22d0b', 600, 340);
  if (UNSPLASH_TOPIC_IMG[slug]) return unsplash(UNSPLASH_TOPIC_IMG[slug], 600, 340);
  // từ khoá VSTEP theo kỹ năng: nghe / đọc / viết / nói
  const skill = /^kw-vstep-(listening|reading|writing|speaking)/.exec(slug)?.[1];
  if (skill) return unsplash(PART_IMG[{ listening: 3, reading: 6, writing: 5, speaking: 1 }[skill as 'listening']], 600, 340);
  const part = /part-(\d)/.exec(slug);
  if (part) return unsplash(PART_IMG[(Number(part[1]) - 1) % PART_IMG.length], 600, 340);
  return unsplash(FALLBACK_IMG[i % FALLBACK_IMG.length], 600, 340);
};

/** Thẻ luyện từ vựng: icon giữa, tên + mô tả ngắn; là Link khi có `to`, là nút khi có `onClick` */
const VocabTile: React.FC<{ tone: TileTone; icon: React.ReactNode; title: string; text: string; to?: string; onClick?: () => void; badge?: string; progress?: number; delay?: number; image?: string }> = ({ tone, icon, title, text, to, onClick, badge, progress, delay = 0, image }) => {
  const body = (
    <>
      {badge && <span className="vocab-tile__badge">{badge}</span>}
      {image && <Img src={image} alt="" wrapperClass="vocab-tile__media" fallbackClass="vocab-tile__media--empty" />}
      <span className="vocab-tile__icon">{icon}</span>
      <span className="vocab-tile__title">{title}</span>
      <span className="vocab-tile__text">{text}</span>
      {progress !== undefined && (
        <span className="vocab-tile__bar" aria-hidden>
          <span style={{ width: `${Math.max(progress, progress > 0 ? 4 : 0)}%` }} />
        </span>
      )}
    </>
  );
  const cls = `vocab-tile vocab-tile--${tone}${image ? ' vocab-tile--photo' : ''} animate-fade-up`;
  const style = { animationDelay: `${Math.min(delay, 500)}ms` };
  return to ? (
    <Link to={to} className={cls} style={style}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} style={style}>
      {body}
    </button>
  );
};

/** Khu đang mở trên trang (lưu ở ?view= để nút Back của trình duyệt quay về lưới thẻ) */
type VocabView = 'topic' | 'vstep' | 'map' | 'kw-toeic' | 'kw-vstep' | 'part' | 'other' | 'so-tu';
const VIEW_KEYS: VocabView[] = ['topic', 'vstep', 'map', 'kw-toeic', 'kw-vstep', 'part', 'other', 'so-tu'];

const speak = (word: string) => {
  try {
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
};

export const StudentVocabularyPage: React.FC = () => {
  useDocumentTitle('Từ vựng & Flashcard');
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const { data: words = [] } = useMyWords();
  const { data: saved = [] } = useSavedWords();
  const { data: VOCAB_TOPICS = [] } = useVocabTopics();
  const { data: dueData } = useReviewDue();
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>('ALL');
  /** Lọc sổ từ theo mức chấm gần nhất ở flashcard (Quên / Khó / Nhớ / Dễ) */
  const [rating, setRating] = useState<RatingSlug | 'ALL'>('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ word: '', meaning: '', example: '' });
  const [topicQ, setTopicQ] = useState('');
  const [params, setParams] = useSearchParams();
  const rawView = params.get('view') as VocabView | null;
  const view: VocabView | null = rawView && VIEW_KEYS.includes(rawView) ? rawView : null;
  const openView = (v: VocabView | null) => {
    setParams(v ? { view: v } : {});
    setTopicQ('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Chia bộ từ vào từng nhóm (mỗi bộ chỉ thuộc nhóm khớp đầu tiên)
  const slugOf = (t: (typeof VOCAB_TOPICS)[number]) => (t as typeof t & { slug?: string }).slug ?? '';
  const grouped = GROUPS.map((g, gi) => ({
    ...g,
    topics: VOCAB_TOPICS.filter((t) => g.match(slugOf(t)) && !GROUPS.slice(0, gi).some((x) => x.match(slugOf(t)))),
  }));
  const countOf = (key: string) => grouped.find((g) => g.key === key)?.topics.length ?? 0;
  const activeGroup = grouped.find((g) => g.key === view);

  const now = Date.now();
  const due = dueData?.words ?? words.filter((w) => new Date(w.nextReviewAt).getTime() <= now + 20 * 60_000);
  const mastered = words.filter((w) => w.status === 'MASTERED');
  const forgotten = words.filter((w) => inRatingGroup(w, 'quen'));

  const { items: list, fuzzy } = useMemo(
    () => fuzzySearch(words.filter((w) => (status === 'ALL' || w.status === status) && (rating === 'ALL' || inRatingGroup(w, rating))), search, (w) => `${w.word}\n${w.meaningVi}`),
    [words, status, rating, search]
  );

  const addWord = () => {
    if (!form.word.trim() || !form.meaning.trim()) {
      toast.error('Thiếu thông tin', 'Nhập từ và nghĩa tiếng Việt.');
      return;
    }
    setSaving(true);
    api
      .post<VocabWord>('/learner/vocab/custom', { word: form.word.trim(), meaning: form.meaning.trim(), example: form.example.trim() || undefined })
      .then((w) => {
        qc.invalidateQueries({ queryKey: ['learner', 'vocab'] });
        qc.invalidateQueries({ queryKey: ['learner', 'review'] });
        setForm({ word: '', meaning: '', example: '' });
        setAddOpen(false);
        toast.success('Đã thêm từ mới', `"${w.word}" sẽ xuất hiện trong lịch ôn hôm nay.`);
      })
      .catch((e) => toast.error('Chưa thêm được từ', errorMessage(e)))
      .finally(() => setSaving(false));
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title={
          <>
            Từ vựng & <span className="mark">Flashcard</span>
          </>
        }
        icon={<BookOpen />}
        description="Học từ theo chủ đề, ôn tập bằng flashcard với thuật toán ôn ngắt quãng FSRS."
        actions={
          <span data-tour="vocab-review" className="inline-flex">
            {/* Ôn các từ đã tới ngày ôn theo lịch FSRS (không phải nút lưu từ) */}
            <Button
              variant="gradient"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              to="/app/vocabulary/flashcards"
              disabled={due.length === 0}
              title={due.length ? 'Ôn các từ đã tới ngày ôn theo lịch FSRS' : `Chưa có từ nào tới ngày ôn${dueData?.upcoming7d ? ` · ${dueData.upcoming7d} thẻ đến hạn trong 7 ngày tới` : ''}`}
            >
              {due.length ? `Ôn ${due.length} thẻ đến hạn` : 'Chưa có thẻ cần ôn'}
            </Button>
          </span>
        }
      />

      {!view && (
      <>
      <div data-tour="vocab-stats" className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Tổng số từ" value={words.length} icon={<BookOpen />} tone="indigo" />
        <StatCard label="Đã thuộc" value={mastered.length} icon={<CheckCircle2 />} tone="emerald" hint={`${Math.round((mastered.length / Math.max(1, words.length)) * 100)}% sổ từ`} />
        <StatCard label="Cần ôn hôm nay" value={due.length} icon={<RotateCcw />} tone="amber" hint="Theo lịch FSRS" />
        <StatCard label="Chuỗi ngày" value={user?.streak ?? 0} suffix="ngày" icon={<Flame />} tone="violet" />
      </div>

      {/* ===== Chọn cách luyện (lưới thẻ pastel kiểu VSTEP Owl) — bấm thẻ mới mở khu tương ứng ===== */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display font-bold text-slate-900 text-lg flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" /> Chọn cách luyện từ vựng
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">Bấm vào một thẻ để bắt đầu.</p>
        </div>
        <div data-tour="vocab-modes" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pr-1.5 pb-1.5">
          <VocabTile tone="sky" icon={<RotateCcw />} title="Flashcard hôm nay" text={due.length ? `Ôn ${due.length} thẻ đến hạn theo lịch FSRS.` : 'Không có thẻ đến hạn. Chọn một bộ từ TOEIC để học.'} to={due.length ? '/app/vocabulary/flashcards' : undefined} onClick={due.length ? undefined : () => openView('topic')} badge={due.length ? String(due.length) : undefined} />
          <VocabTile tone="lime" icon={<Briefcase />} title="Từ vựng TOEIC" text={`${countOf('topic')} bộ từ theo chủ đề hay gặp trong đề TOEIC.`} onClick={() => openView('topic')} delay={50} />
          <VocabTile tone="violet" icon={<GraduationCap />} title="Từ vựng VSTEP" text={`${countOf('vstep')} chủ đề hay gặp trong bài Viết và Nói VSTEP.`} onClick={() => openView('vstep')} delay={100} />
          <VocabTile tone="lime" icon={<MapIcon />} title="Listening: Bản đồ" text={`${countOf('map')} bộ từ chỉ đường, vị trí, sơ đồ cho bài nghe.`} onClick={() => openView('map')} delay={120} />
          <VocabTile tone="sky" icon={<Target />} title="Từ khoá TOEIC theo Part" text={`${countOf('kw-toeic')} bộ từ khoá tổng hợp từ tất cả đề TOEIC, Part 1–7.`} onClick={() => openView('kw-toeic')} delay={130} />
          <VocabTile tone="violet" icon={<Target />} title="Từ khoá VSTEP theo Part" text={`${countOf('kw-vstep')} bộ từ khoá tổng hợp từ đề VSTEP: Nghe, Đọc, Viết, Nói.`} onClick={() => openView('kw-vstep')} delay={140} />
          <VocabTile tone="teal" icon={<FileText />} title="Từ trong đề thi" text="Từ xuất hiện trong đề TOEIC, gom theo Part 1–7." onClick={() => openView('part')} delay={150} />
          {forgotten.length > 0 && <VocabTile tone="rose" icon={<RotateCcw />} title="Từ hay quên" text={`${forgotten.length} từ bạn bấm Quên gần nhất: ôn lại liên tục tới khi nhớ.`} to="/app/vocabulary/flashcards?muc=quen" badge={String(forgotten.length)} delay={180} />}
          <VocabTile tone="orange" icon={<BookMarked />} title="Từ cần nhớ" text={saved.length ? `${saved.length} từ bạn đã lưu khi làm bài.` : 'Từ bạn lưu khi làm bài và đọc bài.'} to="/app/vocabulary/saved" delay={200} />
          <VocabTile tone="amber" icon={<NotebookPen />} title="Sổ từ của tôi" text={`${words.length} từ đang học: tra, lọc và nghe lại.`} onClick={() => openView('so-tu')} delay={250} />
          <VocabTile tone="rose" icon={<Plus />} title="Thêm từ mới" text="Tự thêm từ, đưa vào lịch ôn ngay hôm nay." onClick={() => setAddOpen(true)} delay={300} />
          <VocabTile tone="indigo" icon={<Headphones />} title="Nghe chép chính tả" text="Nghe từng câu và gõ lại để nhớ từ lâu hơn." to="/app/dictation" delay={350} />
          {countOf('other') > 0 && <VocabTile tone="sky" icon={<FolderOpen />} title="Bộ từ khác" text={`${countOf('other')} bộ từ do giáo viên và hệ thống tạo thêm.`} onClick={() => openView('other')} delay={400} />}
        </div>
      </section>
      </>
      )}

      {/* ===== Thanh quay lại khi đang mở một khu ===== */}
      {view && (
        <button type="button" onClick={() => openView(null)} className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-4 py-2 text-sm font-bold text-slate-900 shadow-hard-sm transition hover:-translate-y-0.5">
          <ArrowLeft className="h-4 w-4" /> Quay lại chọn cách luyện
        </button>
      )}

      {activeGroup && (() => {
        const g = activeGroup;
        const { items: topics, fuzzy: topicFuzzy } = fuzzySearch(g.topics, topicQ, (t) => `${t.name}\n${slugOf(t).replace(/-/g, ' ')}`);
        return (
          <section key={g.key} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-600" /> {g.title}
                </h2>
                {g.hint && <p className="mt-0.5 text-sm text-slate-500">{g.hint}</p>}
              </div>
              <span className="text-xs font-bold text-slate-500">{g.topics.reduce((a, t) => a + t.total, 0).toLocaleString(appLocale())} từ · {g.topics.length} bộ</span>
            </div>
            {g.topics.length > 12 && (
              <div className="sm:w-80">
                <SearchInput inputSize="sm" placeholder="Tìm chủ đề..." value={topicQ} onChange={(e) => setTopicQ(e.target.value)} fuzzy={topicFuzzy} />
              </div>
            )}
            {/* Mỗi bộ từ là một thẻ pastel: icon chủ đề, tên, số từ đã học, thanh tiến độ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pr-1.5 pb-1.5">
              {topics.map((t, i) => {
                const pct = Math.round((t.learned / Math.max(1, t.total)) * 100);
                return (
                  <VocabTile
                    key={t.id}
                    tone={TILE_TONES[i % TILE_TONES.length]}
                    icon={<NamedIcon name={t.icon} />}
                    title={t.name}
                    text={`${t.level ? `${t.level} · ` : ''}${t.learned === 0 ? `${t.total} từ · Bắt đầu học` : `${t.learned}/${t.total} từ đã học · ${pct}%`}`}
                    to={`/app/vocabulary/flashcards/${slugOf(t) || t.id}`}
                    progress={pct}
                    image={topicImage(slugOf(t), i)}
                    delay={i * 40}
                  />
                );
              })}
            </div>
            {topics.length === 0 && (
              <Card hard>
                <EmptyState title={topicQ.trim() ? "Không tìm thấy chủ đề" : "Chưa có bộ từ nào"} description={topicQ.trim() ? "Thử từ khoá khác." : "Nhóm này chưa có bộ từ. Hãy chọn cách luyện khác."} />
              </Card>
            )}
          </section>
        );
      })()}

      {view === 'so-tu' && (
      <section className="space-y-4">
        <h2 className="font-display font-bold text-slate-900 text-lg flex items-center gap-2">
          <NotebookPen className="w-5 h-5 text-indigo-600" /> Sổ từ của tôi
        </h2>
        <Card hard padding="sm" tone="cream">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="md:w-72">
              <SearchInput inputSize="sm" placeholder="Tìm từ hoặc nghĩa..." value={search} onChange={(e) => setSearch(e.target.value)} fuzzy={fuzzy} />
            </div>
            <div className="flex gap-2 flex-wrap">
              <Chip active={status === 'ALL'} onClick={() => setStatus('ALL')}>
                Tất cả ({words.length})
              </Chip>
              {(Object.keys(STATUS_META) as VocabWord['status'][]).map((k) => (
                <Chip key={k} active={status === k} onClick={() => setStatus(k)} tone={STATUS_META[k].tone}>
                  {STATUS_META[k].label} ({words.filter((w) => w.status === k).length})
                </Chip>
              ))}
            </div>
          </div>
          {/* Mức nhớ gần nhất — mỗi nhóm ôn riêng được bằng flashcard */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
            <span className="text-xs font-bold text-slate-500">Mức nhớ gần nhất:</span>
            <Chip active={rating === 'ALL'} onClick={() => setRating('ALL')}>
              Tất cả
            </Chip>
            {RATING_GROUPS.map((g) => (
              <Chip key={g.slug} active={rating === g.slug} onClick={() => setRating(g.slug)} tone={g.tone}>
                {g.label} ({words.filter((w) => inRatingGroup(w, g.slug)).length})
              </Chip>
            ))}
            {rating !== 'ALL' && list.length > 0 && (
              <Button size="sm" variant="outline" className="ml-auto" leftIcon={<Layers className="h-4 w-4" />} to={`/app/vocabulary/flashcards?muc=${rating}`}>
                Ôn {list.length} từ này
              </Button>
            )}
          </div>
        </Card>
        {list.length === 0 ? (
          <Card hard>
            <EmptyState title="Không tìm thấy từ nào" description="Thử từ khoá khác hoặc thêm từ mới vào sổ." />
          </Card>
        ) : (
          <div key={status + search} className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {list.map((w, i) => {
              const isDue = new Date(w.nextReviewAt).getTime() <= now + 20 * 60_000;
              return (
                <Card key={w.id} padding="sm" className={cn('animate-fade-up flex items-start gap-3 border-2', isDue ? 'border-slate-900 bg-amber-50' : 'border-slate-900/10')} style={{ animationDelay: `${i * 40}ms` }}>
                  <button onClick={() => speak(w.word)} className="w-11 h-11 rounded-xl bg-indigo-600 border-2 border-slate-900 text-white flex items-center justify-center shrink-0 shadow-hard-sm hover:-translate-y-0.5 transition" aria-label="Phát âm">
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-display font-extrabold text-slate-900 text-lg leading-none">{w.word}</p>
                      {w.ipa && <span className="text-[11px] font-mono text-indigo-700">{w.ipa}</span>}
                      <span className="text-[11px] italic text-slate-500">{w.pos}</span>
                    </div>
                    <p className="text-sm text-slate-800 font-semibold mt-1">{w.meaningVi}</p>
                    {w.example && <p className="text-xs text-slate-500 italic mt-0.5 truncate">"{w.example}"</p>}
                    <div className="flex items-center gap-2 mt-2">
                      <Badge tone={STATUS_META[w.status].tone} size="xs" dot>
                        {STATUS_META[w.status].label}
                      </Badge>
                      <Badge tone="slate" size="xs">
                        {w.topic}
                      </Badge>
                      <span className={cn('text-[10px] ml-auto font-bold', isDue ? 'text-violet-600' : 'text-slate-400')}>Ôn: {isDue ? 'Hôm nay' : formatDate(w.nextReviewAt)}</span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Thêm từ mới"
        description="Từ mới sẽ được đưa vào lịch ôn ngắt quãng ngay hôm nay."
        icon={<Plus />}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              Huỷ
            </Button>
            <Button onClick={addWord} loading={saving}>
              Lưu từ
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Từ tiếng Anh" required placeholder="ví dụ: negotiate" value={form.word} onChange={(e) => setForm((s) => ({ ...s, word: e.target.value }))} />
          <Input label="Nghĩa tiếng Việt" required placeholder="đàm phán" value={form.meaning} onChange={(e) => setForm((s) => ({ ...s, meaning: e.target.value }))} />
          <Textarea label="Câu ví dụ" placeholder="They negotiated a better contract." value={form.example} onChange={(e) => setForm((s) => ({ ...s, example: e.target.value }))} />
        </div>
      </Modal>
    </div>
  );
};
