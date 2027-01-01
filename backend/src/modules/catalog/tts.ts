import crypto from 'node:crypto';
import { Router } from 'express';
import { fileSize, putFile, sendStored } from '../../lib/storage';
import { synthesize, TTS_VOICES, type TtsVoice } from '../../lib/tts';
import { logger } from '../../lib/logger';

/**
 * GET /catalog/tts?voice=us-f&text=... → mp3 giọng neural (công khai: flashcard, từ điển, trắc nghiệm).
 * Mỗi (giọng, câu) chỉ tổng hợp 1 lần rồi lưu B2 `tts-cache/<giọng>/<sha1>.mp3`; lần sau 302 sang file đã lưu.
 * Tốc độ đọc do trình duyệt chỉnh (audio.playbackRate) nên không tách cache theo tốc độ.
 */
export const ttsRouter = Router();

const MAX_LEN = 300;
const known = new Set<string>(); // key đã có trên kho (đỡ gọi HEAD)
const inflight = new Map<string, Promise<Buffer>>(); // gộp request trùng đang tổng hợp

ttsRouter.get('/tts', async (req, res, next) => {
  try {
    const voice = String(req.query.voice ?? 'us-f') as TtsVoice;
    const text = String(req.query.text ?? '').replace(/\s+/g, ' ').trim();
    if (!(voice in TTS_VOICES) || !text || text.length > MAX_LEN) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: `Cần voice (${Object.keys(TTS_VOICES).join(', ')}) và text 1–${MAX_LEN} ký tự` } });
    }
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
