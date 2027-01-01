import React, { useEffect, useRef, useState } from 'react';
import { Settings2, Volume2 } from 'lucide-react';
import { Segmented } from '@/shared/components/ui';
import { useVoiceStore, type BackRead } from '@/shared/stores/voiceStore';
import { NEURAL_VOICE, pickVoice, speak } from '@/shared/utils/tts';
import { cn } from '@/shared/utils';

const Check: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({ checked, onChange, label }) => (
  <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm font-semibold text-slate-700">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
    {label}
  </label>
);

/**
 * Nút ⚙ + bảng cài đặt giọng đọc (UK/US · Nam/Nữ · tốc độ · tự đọc · chỉ đọc khi bấm R · mặt sau đọc gì).
 * flashcard=false: ẩn các tuỳ chọn chỉ có ý nghĩa với thẻ lật.
 */
export const VoiceSettings: React.FC<{ flashcard?: boolean; className?: string }> = ({ flashcard = false, className }) => {
  const v = useVoiceStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  // UK giữ giọng trình duyệt như cũ; US dùng giọng neural
  const { voice, exact } = open && v.accent === 'UK' ? pickVoice(v.accent, v.gender) : { voice: undefined, exact: true };
  const label = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400';

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition hover:border-slate-900 hover:text-slate-900"
        aria-label="Cài đặt giọng đọc"
        title="Cài đặt giọng đọc"
      >
        <Settings2 className="h-4 w-4" /> Giọng {v.accent} · {v.gender === 'female' ? 'Nữ' : 'Nam'}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-72 space-y-4 rounded-2xl border-2 border-slate-900 bg-white p-4 text-left shadow-hard animate-scale-in">
          <div>
            <span className={label}>Giọng đọc</span>
            <div className="flex gap-2">
              <Segmented size="sm" value={v.accent} onChange={(a) => v.set({ accent: a as 'US' | 'UK' })} options={[{ value: 'UK', label: 'UK' }, { value: 'US', label: 'US' }]} />
              <Segmented size="sm" value={v.gender} onChange={(g) => v.set({ gender: g as 'female' | 'male' })} options={[{ value: 'female', label: 'Nữ' }, { value: 'male', label: 'Nam' }]} />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              {v.accent === 'US' ? (
                <>Giọng {NEURAL_VOICE[v.gender]} · giọng đọc tự nhiên</>
              ) : (
                <>
                  {voice ? voice.name : 'Giọng mặc định của trình duyệt'}
                  {!exact && ' · máy chưa có giọng đúng giới tính, đã chỉnh cao độ'}
                </>
              )}
            </p>
          </div>
          <div>
            <span className={label}>Tốc độ</span>
            <Segmented size="sm" value={String(v.rate)} onChange={(r) => v.set({ rate: Number(r) })} options={[{ value: '0.7', label: 'Chậm' }, { value: '0.85', label: 'Vừa' }, { value: '1', label: 'Chuẩn' }]} />
          </div>
          <div className="space-y-2">
            <Check checked={v.autoRead && !v.onlyOnKey} onChange={(c) => v.set({ autoRead: c, onlyOnKey: c ? false : v.onlyOnKey })} label={flashcard ? 'Tự đọc khi mở/lật thẻ' : 'Tự đọc khi sang câu mới'} />
            <Check checked={v.onlyOnKey} onChange={(c) => v.set({ onlyOnKey: c, autoRead: c ? false : v.autoRead })} label="Chỉ đọc khi bấm phím R" />
          </div>
          {flashcard && (
            <div>
              <span className={label}>Mặt sau tự đọc</span>
              <select
                value={v.backRead}
                onChange={(e) => v.set({ backRead: e.target.value as BackRead })}
                disabled={!v.autoRead || v.onlyOnKey}
                className="h-9 w-full rounded-lg border-2 border-slate-200 bg-white px-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                <option value="word">Đọc từ vựng</option>
                <option value="example">Đọc câu ví dụ</option>
                <option value="none">Không đọc</option>
              </select>
            </div>
          )}
          <button type="button" onClick={() => speak('Hello, this is how I sound.')} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-700">
            <Volume2 className="h-4 w-4" /> Nghe thử
          </button>
        </div>
      )}
    </div>
  );
};
