import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

/**
 * Giọng đọc neural (Microsoft Edge "Read aloud") — tự nhiên hơn giọng trình duyệt / Google Translate.
 * Khoá giọng dùng chung frontend: us-f · us-m · uk-f · uk-m
 */
export const TTS_VOICES = {
  'us-f': 'en-US-AvaNeural',
  'us-m': 'en-US-AndrewNeural',
  'uk-f': 'en-GB-SoniaNeural',
  'uk-m': 'en-GB-RyanNeural',
} as const;
export type TtsVoice = keyof typeof TTS_VOICES;

/** Tổng hợp 1 câu → mp3 (24kHz mono 48kbps). Lỗi mạng / quá 15s → throw */
export async function synthesize(text: string, voice: TtsVoice): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(TTS_VOICES[voice], OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text);
    const chunks: Buffer[] = [];
    await new Promise<void>((ok, bad) => {
      const t = setTimeout(() => bad(new Error('TTS timeout')), 15_000);
      audioStream.on('data', (c: Buffer) => chunks.push(c));
      audioStream.on('close', () => (clearTimeout(t), ok()));
      audioStream.on('error', (e: Error) => (clearTimeout(t), bad(e)));
    });
    const buf = Buffer.concat(chunks);
    if (buf.length < 500) throw new Error('TTS rỗng');
    return buf;
  } finally {
    tts.close();
  }
}
