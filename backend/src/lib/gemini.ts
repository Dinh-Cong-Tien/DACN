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

/** media: file gửi kèm (inlineData base64, ≤ 20 MB / yêu cầu) — vd. file ghi âm bài Nói để chấm phát âm trực tiếp */
export async function geminiJson<T>(opts: { system: string; prompt: string; schema: Schema; model?: string; temperature?: number; timeoutMs?: number; media?: { mimeType: string; data: string }[] }): Promise<{ data: T; model: string; tokens?: number }> {
  if (!env.GEMINI_API_KEY) throw new GeminiError('NOT_CONFIGURED', 'Chưa cấu hình GEMINI_API_KEY');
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

async function callOnce<T>(apiKey: string, opts: Parameters<typeof geminiJson>[0]): Promise<{ data: T; model: string; tokens?: number }> {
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
        contents: [{ role: 'user', parts: [{ text: opts.prompt }, ...(opts.media ?? []).map((m) => ({ inlineData: m }))] }],
        generationConfig: { temperature: opts.temperature ?? 0.2, responseMimeType: 'application/json', responseSchema: opts.schema },
      }),
    });
  } catch (e) {
    throw new GeminiError('NETWORK', (e as Error).name === 'AbortError' ? 'Gemini phản hồi quá lâu' : 'Không kết nối được Gemini');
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
    if (res.status === 429) throw new GeminiError('QUOTA', 'Gemini đã hết hạn mức, thử lại sau');
    throw new GeminiError('BAD_RESPONSE', body?.error?.message ?? `Gemini lỗi ${res.status}`);
  }
  if (body?.promptFeedback?.blockReason) throw new GeminiError('BLOCKED', 'Nội dung bị bộ lọc an toàn của Gemini chặn');
  const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  try {
    return { data: JSON.parse(text) as T, model, tokens: body?.usageMetadata?.totalTokenCount };
  } catch {
    throw new GeminiError('BAD_RESPONSE', 'Gemini trả kết quả không đúng định dạng');
  }
}
