/**
 * Gọi Gemini API (Google AI Studio) qua REST, trả JSON theo schema — không cần SDK.
 * Cấu hình: GEMINI_API_KEY (bắt buộc để bật), GEMINI_MODEL (mặc định gemini-3.5-flash).
 * Lỗi mạng / hết hạn mức / phản hồi không đúng JSON → ném GeminiError có mã để tầng trên báo lỗi rõ ràng cho người dùng.
 */
import { env } from '../config/env';
import { logger } from './logger';

export class GeminiError extends Error {
  constructor(
    public code: 'NOT_CONFIGURED' | 'QUOTA' | 'BLOCKED' | 'BAD_RESPONSE' | 'NETWORK',
    message: string
  ) {
    super(message);
  }
}

export const geminiEnabled = () => !!env.GEMINI_API_KEY;

type Schema = Record<string, unknown>;

/**
 * media: file gửi kèm — inlineData base64 (≤ 20 MB / yêu cầu, vd. file ghi âm bài Nói)
 * hoặc fileUri (vd. link video YouTube công khai; endSec = chỉ xử lý tới giây này cho đỡ tốn token).
 * lowRes: giảm độ phân giải hình của video/ảnh (~100 token/giây video) khi chỉ cần âm thanh.
 */
type GeminiMedia = { mimeType: string; data: string } | { fileUri: string; endSec?: number };
type GeminiOpts = { system: string; prompt: string; schema: Schema; model?: string; temperature?: number; timeoutMs?: number; media?: GeminiMedia[]; lowRes?: boolean; /** mức suy nghĩ (Gemini 3.x) — flash-lite mặc định không suy nghĩ */ thinking?: 'low' | 'medium' | 'high' };
const mediaPart = (m: GeminiMedia) =>
  'fileUri' in m ? { fileData: { fileUri: m.fileUri }, ...(m.endSec ? { videoMetadata: { startOffset: '0s', endOffset: `${Math.round(m.endSec)}s` } } : {}) } : { inlineData: m };

/** Model dự phòng: nhanh, hạn mức lớn — dùng khi model chính quá tải (503) / hết hạn mức / phản hồi quá lâu */
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';

export async function geminiJson<T>(opts: GeminiOpts): Promise<{ data: T; model: string; tokens?: number }> {
  if (!env.GEMINI_API_KEY) throw new GeminiError('NOT_CONFIGURED', 'Chưa cấu hình GEMINI_API_KEY');
  const primary = opts.model ?? env.GEMINI_MODEL;
  try {
    return await withKeys<T>({ ...opts, model: primary });
  } catch (e) {
    if (!(e instanceof GeminiError) || e.code === 'BLOCKED' || primary === FALLBACK_MODEL) throw e;
    logger.warn({ model: primary, code: e.code, err: e.message }, 'gemini primary failed → fallback model');
    return withKeys<T>({ ...opts, model: FALLBACK_MODEL });
  }
}

async function withKeys<T>(opts: GeminiOpts): Promise<{ data: T; model: string; tokens?: number }> {
  // nhiều key: bắt đầu từ key đang dùng, hết hạn mức (429) thì thử key kế tiếp
  const keys = env.GEMINI_API_KEYS.length ? env.GEMINI_API_KEYS : [env.GEMINI_API_KEY];
  for (let n = 0; ; n++) {
    const key = keys[(keyIdx + n) % keys.length];
    try {
      const r = await callOnce<T>(key, opts);
      keyIdx = (keyIdx + n) % keys.length;
      return r;
    } catch (e) {
      if (!(e instanceof GeminiError) || e.code !== 'QUOTA' || n + 1 >= keys.length) throw e;
    }
  }
}

let keyIdx = 0;

async function callOnce<T>(apiKey: string, opts: GeminiOpts): Promise<{ data: T; model: string; tokens?: number }> {
  const model = opts.model ?? env.GEMINI_MODEL;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 60_000);
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      signal: ctrl.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: 'user', parts: [...(opts.media ?? []).map(mediaPart), { text: opts.prompt }] }],
        generationConfig: { temperature: opts.temperature ?? 0.2, responseMimeType: 'application/json', responseSchema: opts.schema, ...(opts.lowRes ? { mediaResolution: 'MEDIA_RESOLUTION_LOW' } : {}), ...(opts.thinking ? { thinkingConfig: { thinkingLevel: opts.thinking } } : {}) },
      }),
    });
  } catch (e) {
    throw new GeminiError('NETWORK', (e as Error).name === 'AbortError' ? 'AI phản hồi quá lâu, thử lại sau' : 'Không kết nối được AI');
  } finally {
    clearTimeout(timer);
  }
  const body = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
    usageMetadata?: { totalTokenCount?: number };
    error?: { message?: string; status?: string };
  } | null;
  if (!res.ok) {
    logger.warn({ status: res.status, err: body?.error?.message }, 'gemini error');
    if (res.status === 429) throw new GeminiError('QUOTA', 'AI đã hết lượt dùng hôm nay, thử lại sau');
    if (res.status >= 500) throw new GeminiError('BAD_RESPONSE', 'AI đang quá tải, thử lại sau ít phút');
    throw new GeminiError('BAD_RESPONSE', `AI trả lỗi (${res.status}), thử lại sau`);
  }
  if (body?.promptFeedback?.blockReason) throw new GeminiError('BLOCKED', 'Nội dung bị bộ lọc an toàn của Gemini chặn');
  const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  try {
    return { data: JSON.parse(text) as T, model, tokens: body?.usageMetadata?.totalTokenCount };
  } catch {
    throw new GeminiError('BAD_RESPONSE', 'Gemini trả kết quả không đúng định dạng');
  }
}
