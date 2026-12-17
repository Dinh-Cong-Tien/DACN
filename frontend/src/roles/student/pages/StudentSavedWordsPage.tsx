/**
 * Từ cần nhớ — chỉ những từ / cụm từ học viên tự bôi đen và bấm Lưu (đề thi, luyện tập, luyện đọc…).
 * Tách riêng khỏi "Sổ từ của tôi" (từ học theo chủ đề flashcard).
 *   GET / DELETE /learner/reading/words
 */
import React, { useMemo, useState } from 'react';
import { BookMarked, Trash2, Volume2 } from 'lucide-react';
import { errorMessage } from '@/shared/api/client';
import { removeWord, useInvalidateSavedWords, useSavedWords, type SavedWord } from '@/shared/api/vocabNotes';
import { cn, formatDate } from '@/shared/utils';
import { useDocumentTitle } from '@/shared/hooks';
import { toast } from '@/shared/stores/uiStore';
import { Breadcrumb, Button, Card, Chip, EmptyState, PageHeader, SearchInput, Skeleton } from '@/shared/components/ui';
import { fuzzySearch } from '@toeic-vstep/shared';

type Sort = 'new' | 'az';

const speak = (w: string) => {
  try {
    const u = new SpeechSynthesisUtterance(w);
    u.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* trình duyệt không hỗ trợ đọc */
  }
};

/** Câu ví dụ, tô đậm từ đã lưu (không phân biệt hoa thường) */
const Sentence: React.FC<{ text: string; word: string }> = ({ text, word }) => {
  const i = text.toLowerCase().indexOf(word.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <strong className="font-semibold text-slate-900">{text.slice(i, i + word.length)}</strong>
      {text.slice(i + word.length)}
    </>
  );
};

export const StudentSavedWordsPage: React.FC = () => {
  useDocumentTitle('Từ cần nhớ');
  const { data: words = [], isLoading } = useSavedWords();
  const invalidate = useInvalidateSavedWords();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('new');
  const [busy, setBusy] = useState<string | null>(null);

  const { items: list, fuzzy } = useMemo(() => {
    const r = fuzzySearch(words, search, (w) => `${w.word}\n${w.meaning}`);
    // kết quả gần đúng: giữ thứ tự giống nhất trước
    return r.fuzzy ? r : { items: [...r.items].sort((a, b) => (sort === 'az' ? a.word.localeCompare(b.word) : b.savedAt.localeCompare(a.savedAt))), fuzzy: false };
  }, [words, search, sort]);

  const remove = (w: SavedWord) => {
    setBusy(w.wordId);
    removeWord(w.wordId)
      .then(() => {
        invalidate();
        toast.info('Đã xoá khỏi Từ cần nhớ', w.word);
      })
      .catch((e) => toast.error('Chưa xoá được', errorMessage(e)))
      .finally(() => setBusy(null));
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Từ vựng', to: '/app/vocabulary' }, { label: 'Từ cần nhớ' }]} />
      <PageHeader
        title="Từ cần nhớ"
        icon={<BookMarked />}
        description="Những từ bạn bôi đen và bấm Lưu khi làm đề, luyện tập hoặc luyện đọc — kèm câu gốc nơi bạn gặp từ đó."
      />

      {words.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="sm:w-72">
            <SearchInput inputSize="sm" placeholder="Tìm từ hoặc nghĩa..." value={search} onChange={(e) => setSearch(e.target.value)} fuzzy={fuzzy} />
          </div>
          <div className="flex items-center gap-2">
            <Chip active={sort === 'new'} onClick={() => setSort('new')}>
              Mới lưu
            </Chip>
            <Chip active={sort === 'az'} onClick={() => setSort('az')}>
              A–Z
            </Chip>
          </div>
          <span className="text-sm text-slate-500 sm:ml-auto">{words.length} từ</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : words.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookMarked />}
            title="Chưa có từ nào"
            description="Khi xem lại bài thi hoặc luyện tập, bôi đen một từ tiếng Anh rồi bấm Lưu (phím H) — từ đó sẽ nằm ở đây."
            action={<Button to="/app/mock-tests">Vào đề thi thử</Button>}
          />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState title="Không tìm thấy từ nào" description="Thử từ khoá khác." />
        </Card>
      ) : (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {list.map((w) => (
            <li key={w.wordId} className="flex items-start gap-3 px-4 py-3.5 md:px-5">
              <button
                type="button"
                onClick={() => speak(w.word)}
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700"
                aria-label={`Phát âm ${w.word}`}
              >
                <Volume2 className="h-4 w-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <p className="text-base font-bold text-slate-900">{w.word}</p>
                  <p className="text-sm text-slate-700">{w.meaning}</p>
                </div>
                {w.sentence && w.sentence.trim().toLowerCase() !== w.word.toLowerCase() && (
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    <Sentence text={w.sentence} word={w.word} />
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-400">Lưu ngày {formatDate(w.savedAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => remove(w)}
                disabled={busy === w.wordId}
                className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-rose-600', busy === w.wordId && 'opacity-50')}
                aria-label={`Xoá khỏi Từ cần nhớ: ${w.word}`}
                title="Xoá khỏi Từ cần nhớ"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
