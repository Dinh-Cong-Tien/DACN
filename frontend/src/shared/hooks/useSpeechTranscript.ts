/**
 * Chuyển giọng nói → chữ ngay trên trình duyệt (Web Speech API — Chrome / Edge, miễn phí, cần mạng).
 * Chạy song song với MediaRecorder khi ghi âm bài Nói: start() khi bắt đầu ghi, stop() khi dừng.
 * Chrome tự ngắt nhận dạng sau vài giây im lặng → tự khởi động lại cho tới khi gọi stop().
 * Trình duyệt không hỗ trợ (Firefox, Safari cũ) → supported = false, giao diện cho học viên tự gõ nội dung đã nói.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

const Ctor = (): (new () => Rec) | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export function useSpeechTranscript(lang = 'en-US') {
  const supported = !!Ctor();
  const [finalText, setFinalText] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const active = useRef(false);

  const start = useCallback(() => {
    const C = Ctor();
    if (!C) return;
    setFinalText('');
    setInterim('');
    setError(null);
    const r = new C();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let fin = '';
      let mid = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) fin += t;
        else mid += t;
      }
      if (fin) setFinalText((p) => `${p} ${fin}`.replace(/\s+/g, ' ').trim());
      setInterim(mid);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        active.current = false;
        setError('Trình duyệt chặn nhận giọng nói — hãy tự gõ lại nội dung bạn đã nói.');
      } else if (e.error === 'network') setError('Nhận giọng nói cần kết nối mạng.');
    };
    // Chrome dừng sau khoảng lặng → khởi động lại khi vẫn đang ghi âm
    r.onend = () => {
      if (active.current) {
        try {
          r.start();
        } catch {
          /* đang chạy */
        }
      } else setListening(false);
    };
    rec.current = r;
    active.current = true;
    try {
      r.start();
      setListening(true);
    } catch {
      setError('Không bật được nhận giọng nói.');
    }
  }, [lang]);

  const stop = useCallback(() => {
    active.current = false;
    setInterim('');
    try {
      rec.current?.stop();
    } catch {
      /* đã dừng */
    }
    setListening(false);
  }, []);

  useEffect(() => () => {
    active.current = false;
    rec.current?.abort();
  }, []);

  return { supported, transcript: finalText, interim, listening, error, start, stop, setTranscript: setFinalText };
}
