import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Accent = 'US' | 'UK';
export type VoiceGender = 'female' | 'male';
/** Mặt sau thẻ tự đọc gì khi lật */
export type BackRead = 'word' | 'example' | 'none';

interface VoiceState {
  accent: Accent;
  gender: VoiceGender;
  /** tốc độ đọc (0.7 chậm · 1 chuẩn) */
  rate: number;
  /** tự đọc khi mở thẻ mới / khi lật thẻ */
  autoRead: boolean;
  /** chỉ đọc khi bấm phím R (tắt mọi tự đọc) */
  onlyOnKey: boolean;
  backRead: BackRead;
  set: (p: Partial<Omit<VoiceState, 'set'>>) => void;
}

/** Cài đặt giọng đọc dùng chung cho flashcard / trắc nghiệm / gõ từ / nghe – viết (lưu trong trình duyệt) */
export const useVoiceStore = create<VoiceState>()(
  persist(
    (set) => ({
      accent: 'US',
      gender: 'female',
      rate: 1,
      autoRead: false,
      onlyOnKey: false,
      backRead: 'word',
      set: (p) => set(p),
    }),
    { name: 'orbi.voice', partialize: ({ set: _s, ...rest }) => rest },
  ),
);
