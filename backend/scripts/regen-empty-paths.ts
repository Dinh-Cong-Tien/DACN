/** Tạo lại lộ trình (thứ tự "học trước, luyện sau") cho lộ trình đang dùng mà CHƯA xong mục nào. Lộ trình cũ chỉ tắt is_active. */
import fs from 'node:fs';
import { prisma } from '../src/lib/prisma';
import { generatePath, selfSeed } from '../src/modules/learner/path';

(async () => {
  const ps = await prisma.learningPath.findMany({ where: { isActive: true, user: { deletedAt: null } }, include: { learningPathItemPaths: true, user: { select: { email: true, settings: true } } } });
  const ALL = process.argv.includes("--all");
  const targets = ps.filter((p) => p.goalId && (ALL || !p.learningPathItemPaths.some((i) => i.status === "COMPLETED")) && !p.learningPathItemPaths.some((i) => (i.refConfig as { guide?: string } | null)?.guide));
  fs.mkdirSync('backups/path', { recursive: true });
  const f = `backups/path/regen-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  fs.writeFileSync(f, JSON.stringify(targets, null, 2));
  console.log('backup', f, targets.length);
  for (const p of targets) {
    const sa = ((p.user.settings ?? {}) as { selfAssessment?: { Listening: number; Reading: number } }).selfAssessment;
    await prisma.$transaction((tx) => generatePath(tx, p.userId, p.goalId!, p.examType, sa ? selfSeed(p.examType, sa) : null), { timeout: 30000 });
    console.log('regen', p.user.email, sa ? 'self' : 'default');
  }
  await prisma.$disconnect();
})();
