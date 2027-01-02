/**
 * Giọng đọc tiếng Anh kiểu từ điển Cambridge: chọn được giọng UK / US và Nam / Nữ.
 * - US: giọng neural Microsoft (Ava nữ · Andrew nam) do backend tạo + lưu sẵn (GET /catalog/tts) — giọng US của trình duyệt
 *   (Google US English, ép cao độ khi thiếu giọng nam) nghe chói. Tốc độ chỉnh bằng playbackRate (không méo tiếng).
 * - UK: giữ nguyên giọng có sẵn của trình duyệt như trước (người dùng hài lòng với giọng UK cũ).
 * Giọng neural lỗi (mất mạng / backend) → dự phòng giọng trình duyệt.
 */
import { API_BASE_URL, apiUrl } from '@/shared/api/client';
import { useVoiceStore, type Accent, type VoiceGender } from '@/shared/stores/voiceStore';

/** Tên giọng neural hiển thị trong cài đặt — khớp backend/src/lib/tts.ts */
export const NEURAL_VOICE: Record<VoiceGender, string> = { female: 'Ava (US)', male: 'Andrew (US)' };

const FEMALE = /aria|jenny|ava|emma|michelle|ana\b|zira|samantha|allison|susan|sonia|libby|maisie|hazel|serena|kate|stephanie|female|woman/i;
const MALE = /guy|andrew|brian|christopher|eric|roger|steffan|david|mark|alex\b|fred|tom\b|ryan|thomas|george|daniel|oliver|arthur|\bmale|man\b/i;

let cache: SpeechSynthesisVoice[] = [];
const loadVoices = () => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  cache = window.speechSynthesis.getVoices();
  return cache;
};
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

/** Giọng trình duyệt tốt nhất cho accent + giới tính (chỉ dùng khi không phát được giọng neural) */
export function pickVoice(accent: Accent, gender: VoiceGender): { voice?: SpeechSynthesisVoice; exact: boolean } {
  const lang = accent === 'US' ? 'en-us' : 'en-gb';
  const voices = (cache.length ? cache : loadVoices()).filter((v) => v.lang.replace('_', '-').toLowerCase() === lang);
  const want = gender === 'female' ? FEMALE : MALE;
  const other = gender === 'female' ? MALE : FEMALE;
  // "Google US English" là giọng nữ nhưng tên không có chữ female
  const isGender = (v: SpeechSynthesisVoice) => want.test(v.name) || (gender === 'female' && /^google us english$/i.test(v.name));
  const score = (v: SpeechSynthesisVoice) => (/natural|online|neural/i.test(v.name) ? 10 : 0) + (/google/i.test(v.name) ? 5 : 0) + (v.localService ? 0 : 1);
  const best = (vs: SpeechSynthesisVoice[]) => [...vs].sort((a, b) => score(b) - score(a))[0];
  const match = voices.filter((v) => isGender(v) && !(other.test(v.name) && !want.test(v.name)));
  if (match.length) return { voice: best(match), exact: true };
  return { voice: best(voices), exact: false };
}

function speakBrowser(text: string, accent: Accent, gender: VoiceGender, rate: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = accent === 'US' ? 'en-US' : 'en-GB';
    const { voice, exact } = pickVoice(accent, gender);
    if (voice) u.voice = voice;
    // giữ hành vi cũ cho UK; US (chỉ dùng khi giọng neural lỗi) không ép cao độ vì nghe chói
    if (!exact && accent === 'UK') u.pitch = gender === 'male' ? 0.7 : 1.25;
    u.rate = rate;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* trình duyệt không hỗ trợ */
  }
}

/** 1 thẻ <audio> dùng chung: đọc câu mới thì dừng câu cũ */
let player: HTMLAudioElement | null = null;
let seq = 0;

/** URL mp3 giọng neural cho câu + giọng (backend lưu sẵn, lần sau tải từ kho) */
// v=2: từ vựng US dùng file phát âm thu sẵn — đổi URL để trình duyệt không phát lại bản tổng hợp cũ đã cache 30 ngày
export const ttsUrl = (text: string, accent: Accent, gender: VoiceGender) =>
  apiUrl(`${API_BASE_URL}/catalog/tts?voice=${accent === 'US' ? 'us' : 'uk'}-${gender === 'female' ? 'f' : 'm'}&text=${encodeURIComponent(text)}&v=2`);

/** Đọc một đoạn tiếng Anh theo cài đặt giọng của người dùng (có thể ghi đè accent / giới tính / tốc độ) */
export function speak(text: string, opts: { accent?: Accent; gender?: VoiceGender; rate?: number } = {}) {
  const clean = text?.replace(/\s+/g, ' ').trim();
  if (!clean || typeof window === 'undefined') return;
  const s = useVoiceStore.getState();
  const accent = opts.accent ?? s.accent;
  const gender = opts.gender ?? s.gender;
  const rate = opts.rate ?? s.rate;
  stopSpeaking();
  // câu quá dài (đoạn văn) → giọng trình duyệt, tránh tạo file lớn
  if (accent === 'UK' || clean.length > 300 || typeof Audio === 'undefined') return speakBrowser(clean, accent, gender, rate);
  const my = ++seq;
  player ??= new Audio();
  player.preload = 'auto';
  player.src = ttsUrl(clean, accent, gender);
  player.playbackRate = rate;
  player.onerror = () => my === seq && speakBrowser(clean, accent, gender, rate);
  player.play().catch((e: DOMException) => {
    // bị huỷ do đọc câu khác / trình duyệt chặn tự phát → không đọc bù
    if (my === seq && e.name !== 'AbortError' && e.name !== 'NotAllowedError') speakBrowser(clean, accent, gender, rate);
  });
}

export const stopSpeaking = () => {
  try {
    if (player) {
      player.onerror = null;
      player.pause();
    }
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
};
