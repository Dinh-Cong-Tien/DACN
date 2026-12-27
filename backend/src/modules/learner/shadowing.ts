/**
 * Nghe & shadowing qua video YouTube (contract: packages/shared/src/types/shadowing.ts).
 * Kho video = bài nghe chép chính tả có link YouTube (passages, purpose DICTATION) — đã có phụ đề theo câu + bản dịch.
 * Học viên tự thêm video: lấy tên/kênh qua oEmbed, Gemini nghe video (chỉ ≤ 15 phút đầu) → chép phụ đề theo câu kèm mốc thời gian + dịch.
 * Việc chép chạy nền (status PROCESSING → READY / FAILED), FE poll danh sách.
 */
import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import type { ShadowProgress, ShadowSegment, ShadowVideoCard, ShadowVideoDetail, ShadowVideoList } from '@toeic-vstep/shared';
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { geminiEnabled, geminiJson, GeminiError } from '../../lib/gemini';
import { onlyStudent } from '../../core/auth';
import { badRequest, handler, me, notFound, parse } from '../../core/http';
import { youtubeIdOf } from '../catalog/tests';

export const shadowingRouter = Router();

const MAX_SEC = 15 * 60;
const MAX_MINE = 30;
const STALE_MS = 10 * 60_000;
const LIBRARY = { purpose: 'DICTATION' as const, status: 'PUBLISHED' as const, deletedAt: null, audioUrl: { contains: 'youtu' } };
const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

type Seg = { index?: number; text?: string; textVi?: string; startMs?: number; endMs?: number };
const segsOf = (j: Prisma.JsonValue | null): ShadowSegment[] =>
  (Array.isArray(j) ? (j as Seg[]) : [])
    .filter((s) => s?.text && typeof s.startMs === 'number' && typeof s.endMs === 'number')
    .map((s, i) => ({ index: i, text: s.text!, textVi: s.textVi || undefined, startMs: s.startMs!, endMs: s.endMs! }));

type ProgRow = { done: Prisma.JsonValue; scores: Prisma.JsonValue; lastIndex: number; updatedAt: Date };
const toProgress = (p?: ProgRow | null): ShadowProgress | null =>
  p ? { done: (p.done as number[]) ?? [], scores: (p.scores as Record<string, number>) ?? {}, lastIndex: p.lastIndex, updatedAt: p.updatedAt.toISOString() } : null;

type PassageRow = { id: string; title: string | null; level: string | null; contentMd: string | null; audioUrl: string | null; segments: Prisma.JsonValue; createdAt: Date };
const libCard = (p: PassageRow, prog?: ProgRow | null): ShadowVideoCard => {
  const segs = segsOf(p.segments);
  return {
    id: p.id,
    youtubeId: youtubeIdOf(p.audioUrl)!,
    title: p.title ?? 'Video',
    channel: p.contentMd?.split(' — ')[0]?.trim() || undefined,
    level: p.level ?? undefined,
    durationSec: segs.length ? Math.round(segs[segs.length - 1].endMs / 1000) : undefined,
    sentences: segs.length,
    source: 'LIBRARY',
    status: 'READY',
    progress: toProgress(prog),
    createdAt: p.createdAt.toISOString(),
  };
};

type MineRow = { id: string; youtubeId: string; title: string; channel: string | null; level: string | null; durationSec: number | null; segments: Prisma.JsonValue; status: string; error: string | null; createdAt: Date; updatedAt: Date };
const mineCard = (v: MineRow, prog?: ProgRow | null): ShadowVideoCard => {
  // tiến trình nền chết giữa chừng (server khởi động lại) → báo lỗi để học viên thêm lại
  const stale = v.status === 'PROCESSING' && Date.now() - v.updatedAt.getTime() > STALE_MS;
  return {
    id: v.id,
    youtubeId: v.youtubeId,
    title: v.title,
    channel: v.channel ?? undefined,
    level: v.level ?? undefined,
    durationSec: v.durationSec ?? undefined,
    sentences: segsOf(v.segments).length,
    source: 'MINE',
    status: stale ? 'FAILED' : (v.status as ShadowVideoCard['status']),
    error: stale ? 'Xử lý quá lâu — bấm thử lại' : (v.error ?? undefined),
    progress: toProgress(prog),
    createdAt: v.createdAt.toISOString(),
  };
};

// GET /learner/shadowing → kho video + video tự thêm (mới nhất trước), kèm tiến độ
shadowingRouter.get(
  '/shadowing',
  onlyStudent,
  handler(async (req): Promise<ShadowVideoList> => {
    const uid = me(req).id;
    const [lib, mine, prog] = await Promise.all([
      prisma.passage.findMany({ where: LIBRARY, orderBy: { createdAt: 'asc' }, select: { id: true, title: true, level: true, contentMd: true, audioUrl: true, segments: true, createdAt: true } }),
      prisma.shadowVideo.findMany({ where: { ownerId: uid }, orderBy: { createdAt: 'desc' } }),
      prisma.shadowProgress.findMany({ where: { userId: uid } }),
    ]);
    const pm = new Map(prog.map((p) => [p.videoId, p]));
    return { items: [...mine.map((v) => mineCard(v, pm.get(v.id))), ...lib.filter((p) => youtubeIdOf(p.audioUrl)).map((p) => libCard(p, pm.get(p.id)))] };
  })
);

const findVideo = async (uid: string, id: string): Promise<ShadowVideoDetail | null> => {
  if (!isUuid(id)) return null;
  const prog = await prisma.shadowProgress.findUnique({ where: { userId_videoId: { userId: uid, videoId: id } } });
  const p = await prisma.passage.findFirst({ where: { id, ...LIBRARY } });
  if (p && youtubeIdOf(p.audioUrl)) return { ...libCard(p, prog), segments: segsOf(p.segments) };
  const v = await prisma.shadowVideo.findFirst({ where: { id, ownerId: uid } });
  return v ? { ...mineCard(v, prog), segments: segsOf(v.segments) } : null;
};

// GET /learner/shadowing/:id → video + phụ đề theo câu
shadowingRouter.get(
  '/shadowing/:id',
  onlyStudent,
  handler(async (req) => {
    const v = await findVideo(me(req).id, String(req.params.id));
    if (!v) throw notFound('Video');
    return v;
  })
);

/** Tên + kênh của video qua oEmbed (không cần API key); 401/403 = chủ kênh chặn nhúng, 404 = không có video */
async function oembed(youtubeId: string): Promise<{ title: string; channel?: string }> {
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!r) throw badRequest('Không kết nối được YouTube, thử lại sau');
  if (r.status === 401 || r.status === 403) throw badRequest('Chủ kênh không cho phép nhúng video này ở web khác — hãy chọn video khác');
  if (!r.ok) throw badRequest('Không tìm thấy video (link sai, video riêng tư hoặc đã bị gỡ)');
  const j = (await r.json()) as { title?: string; author_name?: string };
  return { title: j.title?.slice(0, 200) || 'Video YouTube', channel: j.author_name?.slice(0, 100) };
}

const SCHEMA = {
  type: 'object',
  properties: {
    english: { type: 'boolean', description: 'true if the main spoken language is English' },
    level: { type: 'string', enum: ['A2', 'B1', 'B2', 'C1'] },
    durationSec: { type: 'number' },
    segments: {
      type: 'array',
      items: { type: 'object', properties: { start: { type: 'number' }, end: { type: 'number' }, text: { type: 'string' }, vi: { type: 'string' } }, required: ['start', 'end', 'text', 'vi'] },
    },
  },
  required: ['english', 'level', 'segments'],
};
type AiOut = { english: boolean; level: string; durationSec?: number; segments: { start: number; end: number; text: string; vi: string }[] };

/** Chuẩn hoá phụ đề AI: bỏ câu rỗng, sắp theo thời gian, đảm bảo end > start và không chồng câu sau */
export function normalizeSegments(raw: AiOut['segments']): ShadowSegment[] {
  const rows = raw
    .map((s) => ({ start: Math.max(0, Number(s.start) || 0), end: Number(s.end) || 0, text: String(s.text ?? '').replace(/\s+/g, ' ').trim(), vi: String(s.vi ?? '').trim() }))
    .filter((s) => s.text && /[a-z]/i.test(s.text))
    .sort((a, b) => a.start - b.start)
    .slice(0, 400);
  return rows.map((s, i) => {
    const next = rows[i + 1]?.start;
    let end = Math.max(s.end, s.start + 0.6);
    if (next !== undefined && next > s.start) end = Math.min(end, next);
    return { index: i, text: s.text, textVi: s.vi || undefined, startMs: Math.round(s.start * 1000), endMs: Math.round(end * 1000) };
  });
}

async function transcribe(id: string, youtubeId: string) {
  try {
    const { data } = await geminiJson<AiOut>({
      model: process.env.SHADOW_MODEL || 'gemini-3.1-flash-lite',
      system: 'You are a precise subtitle transcriber for English learners.',
      prompt:
        'Transcribe ALL English speech in this video verbatim (keep natural punctuation; no speaker labels, no sound effects, no music lyrics markers). ' +
        'Split into natural sentences or short phrases of at most ~20 words. For each give start and end time in seconds (decimals) measured from the video start, matching when the words are actually spoken, ' +
        'and a natural Vietnamese translation. Also say whether English is the main spoken language, estimate the CEFR listening level, and the video duration in seconds.',
      schema: SCHEMA,
      media: [{ fileUri: `https://www.youtube.com/watch?v=${youtubeId}`, endSec: MAX_SEC }],
      lowRes: true,
      temperature: 0.1,
      timeoutMs: 240_000,
    });
    const segments = normalizeSegments(data.segments ?? []);
    const fail = !data.english ? 'Video không phải tiếng Anh' : segments.length < 2 ? 'Không nhận ra lời nói trong video' : null;
    await prisma.shadowVideo.update({
      where: { id },
      data: fail
        ? { status: 'FAILED', error: fail }
        : { status: 'READY', error: null, segments: segments as unknown as Prisma.InputJsonValue, level: data.level, durationSec: Math.round(Math.min(data.durationSec || segments[segments.length - 1].endMs / 1000, 86_400)) },
    });
  } catch (e) {
    logger.warn({ err: (e as Error).message, youtubeId }, 'shadowing transcribe failed');
    const msg = e instanceof GeminiError && e.code === 'QUOTA' ? 'AI đã hết lượt xử lý hôm nay — thử lại sau 15:00' : 'AI chưa chép được phụ đề video này — thử lại sau';
    await prisma.shadowVideo.update({ where: { id }, data: { status: 'FAILED', error: msg } }).catch(() => undefined);
  }
}

// POST /learner/shadowing {url} → thêm video YouTube (chép phụ đề chạy nền)
shadowingRouter.post(
  '/shadowing',
  onlyStudent,
  handler(async (req): Promise<ShadowVideoCard> => {
    const uid = me(req).id;
    const { url } = parse(z.object({ url: z.string().trim().min(5).max(300) }), req.body);
    const youtubeId = youtubeIdOf(url) ?? (/^[\w-]{11}$/.test(url) ? url : undefined) ?? url.match(/youtube\.com\/shorts\/([\w-]{11})/)?.[1];
    if (!youtubeId) throw badRequest('Link YouTube không hợp lệ — dán link dạng youtube.com/watch?v=… hoặc youtu.be/…');

    // đã có trong kho → mở luôn bài trong kho
    const lib = await prisma.passage.findFirst({ where: { ...LIBRARY, audioUrl: { contains: youtubeId } } });
    if (lib) return libCard(lib, await prisma.shadowProgress.findUnique({ where: { userId_videoId: { userId: uid, videoId: lib.id } } }));

    const existing = await prisma.shadowVideo.findUnique({ where: { ownerId_youtubeId: { ownerId: uid, youtubeId } } });
    if (existing && !(existing.status === 'FAILED' || mineCard(existing).status === 'FAILED')) return mineCard(existing);
    if (!geminiEnabled()) throw badRequest('Chưa bật AI chép phụ đề trên máy chủ');
    if (!existing) {
      const [count, busy] = await Promise.all([
        prisma.shadowVideo.count({ where: { ownerId: uid } }),
        prisma.shadowVideo.count({ where: { ownerId: uid, status: 'PROCESSING', updatedAt: { gt: new Date(Date.now() - STALE_MS) } } }),
      ]);
      if (count >= MAX_MINE) throw badRequest(`Mỗi tài khoản lưu tối đa ${MAX_MINE} video — xoá bớt video cũ để thêm mới`);
      if (busy >= 2) throw badRequest('Đang xử lý 2 video — đợi xong rồi thêm tiếp');
    }
    const meta = await oembed(youtubeId);
    const v = existing
      ? await prisma.shadowVideo.update({ where: { id: existing.id }, data: { ...meta, status: 'PROCESSING', error: null } })
      : await prisma.shadowVideo.create({ data: { ownerId: uid, youtubeId, ...meta, status: 'PROCESSING' } });
    void transcribe(v.id, youtubeId);
    return mineCard(v);
  })
);

// DELETE /learner/shadowing/:id → xoá video tự thêm (kèm tiến độ)
shadowingRouter.delete(
  '/shadowing/:id',
  onlyStudent,
  handler(async (req) => {
    const uid = me(req).id;
    const id = String(req.params.id);
    if (!isUuid(id)) throw notFound('Video');
    const r = await prisma.shadowVideo.deleteMany({ where: { id, ownerId: uid } });
    if (!r.count) throw notFound('Video');
    await prisma.shadowProgress.deleteMany({ where: { userId: uid, videoId: id } });
    return { ok: true };
  })
);

// PUT /learner/shadowing/:id/progress {index, score?} → ghi nhận câu đã nói theo + điểm tốt nhất
shadowingRouter.put(
  '/shadowing/:id/progress',
  onlyStudent,
  handler(async (req): Promise<ShadowProgress> => {
    const uid = me(req).id;
    const id = String(req.params.id);
    const { index, score } = parse(z.object({ index: z.number().int().min(0).max(1000), score: z.number().min(0).max(100).optional() }), req.body);
    const video = await findVideo(uid, id);
    if (!video) throw notFound('Video');
    if (index >= video.segments.length) throw badRequest('Câu không tồn tại');
    const cur = toProgress(await prisma.shadowProgress.findUnique({ where: { userId_videoId: { userId: uid, videoId: id } } }));
    const done = new Set(cur?.done ?? []);
    const scores = { ...(cur?.scores ?? {}) };
    if (score !== undefined) {
      done.add(index);
      scores[index] = Math.max(scores[index] ?? 0, Math.round(score));
    }
    const data = { done: [...done].sort((a, b) => a - b), scores, lastIndex: index };
    const row = await prisma.shadowProgress.upsert({ where: { userId_videoId: { userId: uid, videoId: id } }, create: { userId: uid, videoId: id, ...data }, update: data });
    return toProgress(row)!;
  })
);
