/**
 * Giọng đọc tiếng Anh kiểu từ điển Cambridge: chọn được giọng UK / US và Nam / Nữ.
 * Ưu tiên giọng "Natural/Online" (Edge) và giọng Google (Chrome) vì tự nhiên hơn giọng hệ điều hành;
 * máy không có giọng đúng giới tính thì dùng giọng cùng accent và chỉnh cao độ cho gần giống.
 */
import { useVoiceStore, type Accent, type VoiceGender } from '@/shared/stores/voiceStore';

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

/** Giọng tốt nhất cho accent + giới tính; exact=false nghĩa là không có giọng đúng giới tính */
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

/** Đọc một đoạn tiếng Anh theo cài đặt giọng của người dùng (có thể ghi đè accent) */
export function speak(text: string, opts: { accent?: Accent; gender?: VoiceGender; rate?: number } = {}) {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const s = useVoiceStore.getState();
  const accent = opts.accent ?? s.accent;
  const gender = opts.gender ?? s.gender;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = accent === 'US' ? 'en-US' : 'en-GB';
    const { voice, exact } = pickVoice(accent, gender);
    if (voice) u.voice = voice;
    if (!exact) u.pitch = gender === 'male' ? 0.7 : 1.25;
    u.rate = opts.rate ?? s.rate;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* trình duyệt không hỗ trợ */
  }
}

export const stopSpeaking = () => {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
};
