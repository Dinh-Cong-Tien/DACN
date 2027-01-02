import crypto from 'node:crypto';
import { Router } from 'express';
import { fileSize, putFile, sendStored } from '../../lib/storage';
import { synthesize, TTS_VOICES, type TtsVoice } from '../../lib/tts';
import { logger } from '../../lib/logger';
import { RECORDED_US_SLUGS } from './vocab-us-audio';

/**
 * GET /catalog/tts?voice=us-f&text=... → mp3 giọng neural (công khai: flashcard, từ điển, trắc nghiệm).
 * Mỗi (giọng, câu) chỉ tổng hợp 1 lần rồi lưu B2 `tts-cache/<giọng>/<sha1>.mp3`; lần sau 302 sang file đã lưu.
 * Tốc độ đọc do trình duyệt chỉnh (audio.playbackRate) nên không tách cache theo tốc độ.
 */
export const ttsRouter = Router();

const MAX_LEN = 300;
const known = new Set<string>(); // key đã có trên kho (đỡ gọi HEAD)
const inflight = new Map<string, Promise<Buffer>>(); // gộp request trùng đang tổng hợp

/** Giọng US có bộ phát âm thu sẵn cho từ vựng (vocab-us/<thư mục>/<slug>.mp3); UK vẫn như cũ */
const RECORDED_DIR: Partial<Record<TtsVoice, string>> = { 'us-f': 'us_female', 'us-m': 'us_male' };
// bỏ dấu sẽ trùng từ khác nghĩa / khác cách đọc (résumé ≠ resume) → dùng giọng tổng hợp
const NO_ACCENT_FOLD = /r[eé]sum[eé]/i;
/** Từ/cụm từ → slug tên file: bỏ dấu, chữ thường, bỏ phần trong ngoặc, ký tự khác [a-z0-9-] → "_" (vd "a good fit" → a_good_fit) */
export function recordedSlug(text: string): string | null {
  if (text.length > 60 || /[.!?]$/.test(text) || (/[^\x00-\x7f]/.test(text) && NO_ACCENT_FOLD.test(text))) return null;
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug && RECORDED_US_SLUGS.has(slug) ? slug : null;
}

ttsRouter.get('/tts', async (req, res, next) => {
  try {
    const voice = String(req.query.voice ?? 'us-f') as TtsVoice;
    const text = String(req.query.text ?? '').replace(/\s+/g, ' ').trim();
    if (!(voice in TTS_VOICES) || !text || text.length > MAX_LEN) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: `Cần voice (${Object.keys(TTS_VOICES).join(', ')}) và text 1–${MAX_LEN} ký tự` } });
    }
    // Từ vựng có file phát âm US thu sẵn → trả file đó (đúng giọng bộ dữ liệu), không tổng hợp
    const recDir = RECORDED_DIR[voice];
    const slug = recDir ? recordedSlug(text) : null;
    if (recDir && slug) return sendStored(res, `vocab-us/${recDir}/${slug}.mp3`, { contentType: 'audio/mpeg', cache: 'public, max-age=2592000' });
    const key = `tts-cache/${voice}/${crypto.createHash('sha1').update(text).digest('hex')}.mp3`;
    const opts = { contentType: 'audio/mpeg', cache: 'public, max-age=2592000' };
    if (known.has(key) || (await fileSize(key)) !== null) {
      known.add(key);
      return sendStored(res, key, opts);
    }
    let job = inflight.get(key);
    if (!job) {
      // trả mp3 ngay, lưu lên kho ở nền (không bắt người dùng chờ upload)
      job = synthesize(text, voice).then((buf) => {
        putFile(key, buf, 'audio/mpeg')
          .then(() => known.add(key))
          .catch((e) => logger.warn({ err: (e as Error).message, key }, 'tts: lưu cache lỗi'));
        return buf;
      });
      inflight.set(key, job);
      job.finally(() => inflight.delete(key)).catch(() => undefined);
    }
    const buf = await job;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', opts.cache);
    res.send(buf);
  } catch (e) {
    logger.warn({ err: (e as Error).message }, 'tts lỗi');
    if (!res.headersSent) res.status(502).json({ success: false, error: { code: 'TTS_FAILED', message: 'Chưa tạo được giọng đọc, thử lại sau' } });
    else next(e);
  }
});
