/**
 * Mindmap chủ đề Nói / Viết VSTEP (song ngữ Anh – Việt) — xem công khai.
 * Nội dung: bảng mindmaps (nạp từ backend/content/vstep-mindmaps.json bằng prisma/seed/vstep-mindmaps.ts).
 * Mỗi chủ đề: khung ý (ưu–nhược, nguyên nhân–giải pháp, miêu tả nơi chốn, cá nhân, thói quen), cây ý tưởng nhiều tầng,
 * ảnh chủ đề và slug bộ từ vựng VSTEP cùng chủ đề (vocabTopic) để luyện từ ngay.
 *   GET /catalog/mindmaps      → danh sách (không kèm cây) — chỉ chủ đề PUBLISHED, chưa xoá
 *   GET /catalog/mindmaps/:id  → một chủ đề kèm cây ý (id = slug)
 * Dạng dữ liệu trả về giữ nguyên như bản đọc file JSON trước đây.
 */
import { Router } from 'express';
import type { Mindmap } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { handler, notFound } from '../../core/http';

const toDto = (m: Mindmap) => ({
  id: m.slug,
  title: { en: m.titleEn, vi: m.titleVi },
  description: { en: m.descriptionEn, vi: m.descriptionVi },
  frame: m.frame,
  isHot: m.isHot,
  image: m.imageUrl,
  vocabTopic: m.vocabTopic,
  nodes: m.nodeCount,
});
const visible = { status: 'PUBLISHED', deletedAt: null } as const;

export const mindmapsRouter = Router();

mindmapsRouter.get(
  '/mindmaps',
  handler(async () => (await prisma.mindmap.findMany({ where: visible, orderBy: [{ orderIndex: 'asc' }, { titleEn: 'asc' }] })).map(toDto))
);

mindmapsRouter.get(
  '/mindmaps/:id',
  handler(async (req) => {
    const m = await prisma.mindmap.findFirst({ where: { slug: String(req.params.id), ...visible } });
    if (!m) throw notFound('Mindmap');
    return { ...toDto(m), root: m.root };
  })
);
