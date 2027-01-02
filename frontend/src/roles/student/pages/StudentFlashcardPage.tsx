import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Headphones, Keyboard as KeyboardIcon, Layers, ListChecks, RotateCcw, RefreshCcw } from 'lucide-react';
import { useMyWords, useResetVocab, useReview, useReviewDue, useVocabWords, type VocabWordDto } from '@/shared/api/learner';
import { RATING_GROUPS, inRatingGroup, ratingGroupOf } from '@/engines/vocab-flashcard/ratingGroups';
import { errorMessage } from '@/shared/api/client';
import { removeWord, saveWord, useInvalidateSavedWords, useSavedWords } from '@/shared/api/vocabNotes';
import type { VocabWord } from '@/shared/types';
import { useDocumentTitle, useParamState } from '@/shared/hooks';
import { toast } from '@/shared/stores/uiStore';
import { Breadcrumb, Badge, Button, Modal } from '@/shared/components/ui';
import { Doodles } from '@/shared/components/motion';
import { VocabFlashcardEngine, VocabQuizEngine, VocabQuizSummary, type VocabQuizStats } from '@/engines';
import { cn } from '@/shared/utils';

/** Chế độ luyện của bộ từ: lật thẻ (FSRS) hoặc luyện chủ động — kết quả cùng cập nhật lịch ôn */
const MODES = [
  { v: 'flashcard', label: 'Flashcard', icon: Layers, desc: 'Lật thẻ, tự chấm mức nhớ' },
  { v: 'quiz', label: 'Trắc nghiệm', icon: ListChecks, desc: 'Chọn nghĩa / chọn từ, 4 đáp án' },
  { v: 'typing', label: 'Gõ từ', icon: KeyboardIcon, desc: 'Nhìn nghĩa + ví dụ, gõ lại từ' },
  { v: 'listen', label: 'Nghe – viết', icon: Headphones, desc: 'Nghe phát âm, gõ lại từ' },
] as const;
type Mode = (typeof MODES)[number]['v'];

const GROUP_LINK = 'rounded-full border px-3 py-1 text-xs font-bold transition-colors';
const GROUP_ACTIVE: Record<string, string> = {
  quen: 'border-rose-500 bg-rose-500/10 text-rose-600',
  kho: 'border-amber-500 bg-amber-500/10 text-amber-600',
  nho: 'border-emerald-500 bg-emerald-500/10 text-emerald-600',
  de: 'border-sky-500 bg-sky-500/10 text-sky-600',
};

export const StudentFlashcardPage: React.FC = () => {
  const { topicId } = useParams<{ topicId: string }>();
  const { data: topicData, isLoading: loadingTopic, isFetchedAfterMount: freshTopic } = useVocabWords(topicId);
  const { data: dueData, isLoading: loadingDue, isFetchedAfterMount: freshDue } = useReviewDue();
  // ?muc=quen|kho|nho|de → ôn nhóm từ theo mức chấm gần nhất (sổ từ), ôn bất cứ lúc nào không cần đến hạn
  const group = ratingGroupOf(useSearchParams()[0].get('muc'));
  const { data: myWords, isLoading: loadingMine, isFetchedAfterMount: freshMine } = useMyWords();
  const groupWords = group ? (myWords ?? []).filter((w) => inRatingGroup(w, group.slug)) : [];
  const review = useReview();
  const resetVocab = useResetVocab();
  const [resetOpen, setResetOpen] = React.useState(false);
  /** tăng sau khi đặt lại tiến độ → chốt lại bộ thẻ từ dữ liệu mới */
  const [resetTick, setResetTick] = React.useState(0);
  const topic = topicData?.topic;
  // Bộ từ: toàn bộ từ đến hạn hoặc chưa học của chủ đề
  // +20 phút học trước: thẻ vừa bấm Quên (hẹn 10 phút) vẫn ôn lại được ngay — khớp máy chủ
  const now = Date.now() + 20 * 60_000;
  // Bộ từ luôn hiện ĐỦ mọi từ: từ mới + từ đến hạn lên trước (giữ thứ tự bộ), từ đã học chưa tới hạn xếp sau
  const isDueOrNew = (w: VocabWordDto) => !w.isLearning || new Date(w.nextReviewAt).getTime() <= now;
  const cards = topicId
    ? [...(topicData?.words ?? []).filter(isDueOrNew), ...(topicData?.words ?? []).filter((w) => !isDueOrNew(w))]
    : group
      ? groupWords
      : (dueData?.words ?? []);
  const loading = topicId ? loadingTopic : group ? loadingMine : loadingDue;
  // bộ thẻ chốt khi đã có dữ liệu MỚI tải lúc mở trang (bản cache cũ có thể thiếu thẻ vừa bấm Quên)
  const fresh = topicId ? freshTopic : group ? freshMine : freshDue;
  // bộ thẻ cố định cho cả phiên: chấm xong 1 thẻ thì dữ liệu tải lại và thẻ đó rời danh sách "đến hạn" —
  // dùng danh sách sống sẽ làm mọi thẻ sau dịch lên 1 chỗ (bấm Quên ở thẻ 1 nhảy sang thẻ 3)
  const deck = React.useMemo(() => cards, [topicId, group?.slug, loading, fresh, resetTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mode, setMode] = useParamState<Mode>('che-do', ['flashcard', 'quiz', 'typing', 'listen'], 'flashcard');
  // lượt luyện chủ động: giữ danh sách từ lúc bắt đầu (không đổi khi số liệu ôn tập làm mới) — round tăng để làm lượt mới
  const [round, setRound] = React.useState(0);
  const [quizDone, setQuizDone] = React.useState<VocabQuizStats | null>(null);
  const pool = topicId ? (topicData?.words ?? []) : group ? groupWords : (dueData?.words ?? []);
  // ưu tiên từ đến hạn / chưa học; đã ôn hết thì xáo toàn bộ từ của bộ để luyện thêm
  const roundCards = React.useMemo(() => (cards.length ? cards : [...pool].sort(() => Math.random() - 0.5)), [mode, round, topicId, group?.slug, loading, fresh, resetTick]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => setQuizDone(null), [mode, topicId]);
  const title = topic ? topic.name : group ? `Từ đã chấm "${group.label}"` : 'Thẻ đến hạn ôn hôm nay';
  useDocumentTitle(`Flashcard · ${title}`);

  // Lưu/Bỏ từ vào "Từ cần nhớ" (phím B trong phiên flashcard)
  const { data: savedWords = [] } = useSavedWords();
  const refreshSaved = useInvalidateSavedWords();
  const findSaved = (c: VocabWord) => savedWords.find((s) => s.word.toLowerCase() === c.word.toLowerCase());
  const toggleSave = (c: VocabWord) => {
    const s = findSaved(c);
    (s ? removeWord(s.wordId) : saveWord({ word: c.word, sentence: c.example || undefined, meaning: c.meaningVi }))
      .then(() => {
        refreshSaved();
        toast.success(s ? 'Đã bỏ khỏi Từ cần nhớ' : 'Đã lưu vào Từ cần nhớ', c.word);
      })
      .catch((e) => toast.error('Chưa lưu được từ', errorMessage(e)));
  };

  return (
    <div className="relative space-y-6">
      <Doodles className="opacity-50" />
      <div className="relative">
        <Breadcrumb items={[{ label: 'Từ vựng', to: '/app/vocabulary' }, { label: 'Flashcard', to: topicId ? '/app/vocabulary/flashcards' : undefined }, { label: title }]} />
      </div>
      <div className="relative text-center space-y-3 animate-fade-down">
        <span className="sticker tilt-2 !bg-amber-300">
          <RotateCcw className="w-3.5 h-3.5" /> Phiên ôn FSRS
        </span>
        <h1 className="font-display text-3xl font-extrabold text-slate-900">{title}</h1>
        <div className="flex items-center justify-center gap-2">
          <Badge tone="indigo" icon={<Layers className="w-3 h-3" />}>
            {deck.length} thẻ
          </Badge>
          <Badge tone="slate">Lật thẻ · đánh giá · lặp lại</Badge>
        </div>
        {/* Từ đã chấm được lưu theo 4 mức nhớ — bấm để ôn riêng nhóm đó (không cần đến hạn) */}
        {!topicId && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="text-xs font-bold text-slate-500">Từ đã lưu theo mức nhớ:</span>
            <Link to="/app/vocabulary/flashcards" className={cn(GROUP_LINK, !group ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700' : 'border-slate-200 text-slate-600 hover:border-slate-400')}>
              Đến hạn hôm nay
            </Link>
            {RATING_GROUPS.map((g) => {
              const n = (myWords ?? []).filter((w) => inRatingGroup(w, g.slug)).length;
              return (
                <Link key={g.slug} to={`/app/vocabulary/flashcards?muc=${g.slug}`} className={cn(GROUP_LINK, group?.slug === g.slug ? GROUP_ACTIVE[g.slug] : 'border-slate-200 text-slate-600 hover:border-slate-400')}>
                  {g.label} ({n})
                </Link>
              );
            })}
            {(myWords?.length ?? 0) > 0 && (
              <button type="button" onClick={() => setResetOpen(true)} className={cn(GROUP_LINK, 'inline-flex items-center gap-1 border-slate-200 text-slate-500 hover:border-rose-400 hover:text-rose-600')} title="Đưa mọi từ về trạng thái chưa học">
                <RefreshCcw className="h-3 w-3" /> Đặt lại tiến độ
              </button>
            )}
          </div>
        )}
        <Modal
          open={resetOpen}
          onClose={() => setResetOpen(false)}
          title="Đặt lại tiến độ từ vựng?"
          description={`${myWords?.length ?? 0} từ đã học sẽ trở về "chưa học": lịch ôn và các nhóm Quên / Khó / Nhớ / Dễ được làm trống để học lại từ đầu. Không thể hoàn tác.`}
          icon={<RefreshCcw />}
          footer={
            <>
              <Button variant="ghost" onClick={() => setResetOpen(false)}>
                Huỷ
              </Button>
              <Button
                variant="danger"
                loading={resetVocab.isPending}
                onClick={() =>
                  resetVocab.mutate(undefined, {
                    onSuccess: (r) => {
                      setResetOpen(false);
                      setResetTick((t) => t + 1);
                      toast.success('Đã đặt lại tiến độ từ vựng', `${r.removed} từ đã về trạng thái chưa học.`);
                    },
                    onError: (e) => toast.error('Chưa đặt lại được', errorMessage(e)),
                  })
                }
              >
                Đặt lại
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">Sổ lỗi sai, flashcard khoá học, XP và chuỗi ngày học vẫn giữ nguyên.</p>
        </Modal>
      </div>
      {/* Chế độ luyện */}
      <div className="relative mx-auto grid max-w-3xl grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Chế độ luyện">
        {MODES.map((m) => (
          <button
            key={m.v}
            type="button"
            role="tab"
            aria-selected={mode === m.v}
            onClick={() => setMode(m.v)}
            className={cn('flex flex-col items-center gap-0.5 rounded-xl border px-3 py-2 text-center transition-colors', mode === m.v ? 'border-indigo-500/60 bg-indigo-500/[0.08]' : 'border-slate-200 bg-white hover:bg-slate-500/[0.05]')}
          >
            <m.icon className={cn('h-4 w-4', mode === m.v ? 'text-indigo-600' : 'text-slate-500')} />
            <span className="text-sm font-semibold text-slate-900">{m.label}</span>
            <span className="hidden text-[11px] leading-tight text-slate-500 sm:block">{m.desc}</span>
          </button>
        ))}
      </div>
      {mode !== 'flashcard' && pool.length < 4 && roundCards.length > 0 && <p className="relative text-center text-sm text-amber-700">Bộ từ cần ít nhất 4 từ để làm trắc nghiệm.</p>}
      <div className="relative">
        {mode !== 'flashcard' && roundCards.length > 0 ? (
          quizDone ? (
            <VocabQuizSummary
              s={quizDone}
              onAgain={() => {
                setQuizDone(null);
                setRound((r) => r + 1);
              }}
            />
          ) : (
            <VocabQuizEngine
              key={`${mode}-${round}-${topicId ?? group?.slug ?? 'due'}`}
              mode={mode}
              cards={roundCards}
              pool={pool}
              onAnswer={(c, quality) => review.mutate({ wordId: c.id, quality }, { onError: (e) => toast.error('Chưa lưu được kết quả ôn', errorMessage(e)) })}
              onComplete={(st) => {
                setQuizDone(st);
                toast.success('Xong lượt luyện', `Đúng ngay ${st.firstTry}/${st.total} từ.`);
              }}
            />
          )
        ) : deck.length === 0 ? (
          <p className="text-center text-sm text-slate-500">{loading ? 'Đang tải thẻ…' : topicId ? 'Bạn đã ôn hết các thẻ đến hạn của bộ này.' : group ? `Chưa có từ nào ở mức "${group.label}".` : 'Hôm nay không có thẻ nào đến hạn. Bấm một nhóm mức nhớ ở trên để ôn lại từ đã lưu, hoặc chọn một chủ đề để học từ mới.'}</p>
        ) : (
        <VocabFlashcardEngine
          key={`${topicId ?? group?.slug ?? 'due'}-${resetTick}`}
          cards={deck}
          exitTo="/app/vocabulary"
          isSaved={(c) => !!findSaved(c)}
          onToggleSave={toggleSave}
          // Mỗi lần đánh giá thẻ → cập nhật FSRS trên máy chủ (tạo thẻ nếu từ chưa học)
          onSubmitReview={(wordId, quality) => review.mutate({ wordId, quality }, { onError: (e) => toast.error('Chưa lưu được kết quả ôn', errorMessage(e)) })}
          onCompleteSession={(s) => toast.success('Phiên ôn hoàn tất', `Nhớ tốt ${s.good + s.easy}/${deck.length} thẻ.`)}
        />
        )}
      </div>
    </div>
  );
};
