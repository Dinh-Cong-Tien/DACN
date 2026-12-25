import React, { useEffect, useState } from 'react';
import { Keyboard, RotateCcw } from 'lucide-react';
import { cn } from '@/shared/utils';
import { Button, Modal } from '@/shared/components/ui';

/** Các thao tác trong phiên flashcard có thể gán phím */
export type FlashcardAction = 'flip' | 'save' | 'speak' | 'us' | 'uk' | 'prev' | 'next' | 'exit';
export type FlashcardKeymap = Record<FlashcardAction, string>;

export const FLASHCARD_ACTIONS: { id: FlashcardAction; label: string; needsSave?: boolean }[] = [
  { id: 'flip', label: 'Lật thẻ' },
  { id: 'save', label: 'Lưu/Bỏ từ', needsSave: true },
  { id: 'speak', label: 'Phát âm' },
  { id: 'us', label: 'Giọng US' },
  { id: 'uk', label: 'Giọng UK' },
  { id: 'prev', label: 'Thẻ trước' },
  { id: 'next', label: 'Thẻ sau' },
  { id: 'exit', label: 'Quay lại' },
];

export const DEFAULT_KEYMAP: FlashcardKeymap = { flip: ' ', save: 'b', speak: 'r', us: 's', uk: 'k', prev: 'ArrowLeft', next: 'ArrowRight', exit: 'Escape' };

/** Phím 1–4 luôn dùng để chấm mức nhớ, không cho gán */
const RESERVED = new Set(['1', '2', '3', '4']);
const STORAGE_KEY = 'orbi.flashcard.keymap';

/** Chuẩn hoá e.key: chữ cái về chữ thường */
export const normKey = (k: string) => (k.length === 1 ? k.toLowerCase() : k);

/** Nhãn hiển thị cho phím */
export const keyLabel = (k: string) =>
  ({ ' ': 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc', Enter: 'Enter', Backspace: '⌫', Tab: 'Tab', Delete: 'Del' })[k] ?? (k.length === 1 ? k.toUpperCase() : k);

/** Bộ phím tắt của người dùng, lưu trong trình duyệt */
export const useFlashcardKeymap = () => {
  const [keymap, setKeymapState] = useState<FlashcardKeymap>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_KEYMAP, ...JSON.parse(raw) };
    } catch {
      /* bỏ qua: dùng mặc định */
    }
    return DEFAULT_KEYMAP;
  });
  const setKeymap = (m: FlashcardKeymap) => {
    setKeymapState(m);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
    } catch {
      /* bỏ qua */
    }
  };
  return [keymap, setKeymap] as const;
};

/** Ô phím */
export const Kbd: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <kbd className={cn('inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-md border border-slate-300 bg-white px-1.5 font-mono text-xs font-bold text-slate-600 shadow-[0_2px_0_rgba(15,23,42,0.15)]', className)}>{children}</kbd>
);

/** Hộp tuỳ chỉnh phím tắt: bấm vào ô phím → nhấn phím mới để gán; phím đang dùng ở thao tác khác sẽ được hoán đổi */
export const ShortcutSettingsModal: React.FC<{ open: boolean; onClose: () => void; keymap: FlashcardKeymap; onChange: (m: FlashcardKeymap) => void; hasSave: boolean }> = ({
  open,
  onClose,
  keymap,
  onChange,
  hasSave,
}) => {
  const [draft, setDraft] = useState(keymap);
  const [listening, setListening] = useState<FlashcardAction | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(keymap);
      setListening(null);
      setNote('');
    }
  }, [open, keymap]);

  // Đang chờ phím: bắt ở pha capture để Esc / phím tắt khác không chạy
  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
      const k = normKey(e.key);
      if (RESERVED.has(k)) {
        setNote('Phím 1–4 dành cho chấm mức nhớ, hãy chọn phím khác.');
        return;
      }
      const other = (Object.keys(draft) as FlashcardAction[]).find((a) => a !== listening && draft[a] === k);
      const next = { ...draft, [listening]: k };
      if (other) {
        next[other] = draft[listening];
        setNote(`Đã hoán đổi với "${FLASHCARD_ACTIONS.find((a) => a.id === other)?.label}".`);
      } else setNote('');
      setDraft(next);
      setListening(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listening, draft]);

  const changed = (Object.keys(draft) as FlashcardAction[]).some((a) => draft[a] !== keymap[a]);

  return (
    <Modal
      open={open}
      onClose={() => (listening ? setListening(null) : onClose())}
      title="Tuỳ chỉnh phím tắt"
      description="Bấm vào ô phím rồi nhấn phím bạn muốn dùng. Cài đặt được lưu trên trình duyệt này."
      icon={<Keyboard />}
      footer={
        <>
          <Button variant="ghost" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => { setDraft(DEFAULT_KEYMAP); setNote('Đã đặt lại phím mặc định (bấm Lưu để áp dụng).'); }}>
            Mặc định
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Huỷ
          </Button>
          <Button disabled={!changed} onClick={() => { onChange(draft); onClose(); }}>
            Lưu phím tắt
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {FLASHCARD_ACTIONS.filter((a) => hasSave || !a.needsSave).map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-2.5">
            <span className="text-sm font-semibold text-slate-800">{a.label}</span>
            <button
              type="button"
              onClick={() => setListening(listening === a.id ? null : a.id)}
              className={cn(
                'min-w-[7rem] rounded-lg border-2 px-3 py-1.5 font-mono text-sm font-bold transition',
                listening === a.id ? 'animate-pulse border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
              )}
            >
              {listening === a.id ? 'Nhấn phím…' : keyLabel(draft[a.id])}
            </button>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-2.5 text-sm text-slate-500">
          <span>Chấm Quên / Khó / Nhớ / Dễ (khi đã lật)</span>
          <span className="flex gap-1">
            {['1', '2', '3', '4'].map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
          </span>
        </div>
        {note && <p className="pt-1 text-xs font-semibold text-sky-700">{note}</p>}
      </div>
    </Modal>
  );
};
