/**
 * Nạp 31 mindmap chủ đề VSTEP từ backend/content/vstep-mindmaps.json vào bảng mindmaps.
 * Chạy lại an toàn: upsert theo slug (cập nhật nội dung, giữ id), không xoá chủ đề đã thêm tay trong DB.
 *   cd backend && npx tsx prisma/seed/vstep-mindmaps.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient, type Prisma } from '@prisma/client';

interface Node { en: string; vi: string; children?: Node[] }
interface Item { id: string; title: { en: string; vi: string }; description: { en: string; vi: string }; frame: string; isHot: boolean; image: string | null; vocabTopic: string | null; nodes: number; root: Node }

const count = (n: Node): number => (n.children ?? []).reduce((a, c) => a + 1 + count(c), 0);

export async function seedVstepMindmaps(prisma: PrismaClient) {
  const file = path.resolve(__dirname, '../../content/vstep-mindmaps.json');
  const items = (JSON.parse(fs.readFileSync(file, 'utf8')) as { mindmaps: Item[] }).mindmaps;
  let created = 0;
  let updated = 0;
  for (const [i, m] of items.entries()) {
    const data = {
      titleEn: m.title.en,
      titleVi: m.title.vi,
      descriptionEn: m.description.en ?? '',
      descriptionVi: m.description.vi ?? '',
      frame: m.frame,
      isHot: !!m.isHot,
      imageUrl: m.image,
      vocabTopic: m.vocabTopic,
      nodeCount: m.nodes || count(m.root),
      root: m.root as unknown as Prisma.InputJsonObject,
      orderIndex: i,
    };
    const exists = await prisma.mindmap.findUnique({ where: { slug: m.id }, select: { id: true } });
    await prisma.mindmap.upsert({ where: { slug: m.id }, create: { slug: m.id, ...data }, update: data });
    if (exists) updated++;
    else created++;
  }
  return { total: items.length, created, updated };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedVstepMindmaps(prisma)
    .then((r) => console.log(`Mindmap: ${r.total} chủ đề (thêm mới ${r.created}, cập nhật ${r.updated}).`))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
