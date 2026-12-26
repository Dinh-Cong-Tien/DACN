/**
 * Dọn data kiểm thử "QA …" còn sót + điền chủ đề cho buổi học chưa có topic (theo giáo trình của lớp, xoay vòng theo ngày).
 * Backup: backups/classes/session-topics-before-<ts>.json. Chạy: npx tsx scripts/fill-session-topics.ts
 */
import fs from 'node:fs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const TOEIC = ['Ôn tập từ loại', 'Thì hiện tại & quá khứ', 'Part 1 · Mô tả tranh', 'Part 2 · Hỏi – đáp', 'Câu bị động', 'Mệnh đề quan hệ', 'Part 3 · Hội thoại', 'Part 4 · Bài nói ngắn', 'Đọc hiểu Part 6', 'Đọc hiểu Part 7', 'Giới từ chỉ thời gian', 'Liên từ & từ nối', 'Từ vựng chủ đề văn phòng', 'Chữa đề thi thử'];
const VSTEP = ['Giới thiệu đề VSTEP & chiến lược', 'Nghe Part 1 · Thông báo ngắn', 'Nghe Part 2 · Hội thoại', 'Nghe Part 3 · Bài giảng', 'Đọc hiểu · Tìm ý chính', 'Đọc hiểu · Suy luận & từ vựng', 'Viết Task 1 · Thư / email', 'Viết Task 2 · Bài luận', 'Nói Part 1 · Tương tác xã hội', 'Nói Part 2 · Thảo luận giải pháp', 'Nói Part 3 · Phát triển chủ đề', 'Chữa đề thi thử VSTEP'];

async function main() {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  fs.mkdirSync('backups/classes', { recursive: true });
  const qaMat = await prisma.material.findMany({ where: { title: { startsWith: 'QA ' }, deletedAt: null }, select: { id: true, title: true } });
  const qaAsg = await prisma.assignment.findMany({ where: { title: { startsWith: 'QA ' }, deletedAt: null }, select: { id: true, title: true } });
  const sessions = await prisma.classSession.findMany({ where: { OR: [{ topic: null }, { topic: '' }] }, select: { id: true, classId: true, sessionDate: true, startTime: true, topic: true, class: { select: { examType: true } } }, orderBy: [{ classId: 'asc' }, { sessionDate: 'asc' }] });
  fs.writeFileSync(`backups/classes/session-topics-before-${ts}.json`, JSON.stringify({ qaMat, qaAsg, sessions }, null, 1));
  await prisma.material.updateMany({ where: { id: { in: qaMat.map((m) => m.id) } }, data: { deletedAt: new Date() } });
  await prisma.assignment.updateMany({ where: { id: { in: qaAsg.map((a) => a.id) } }, data: { deletedAt: new Date() } });
  const idx = new Map<string, number>();
  for (const s of sessions) {
    const list = s.class.examType === 'VSTEP' ? VSTEP : TOEIC;
    const i = idx.get(s.classId) ?? 0;
    idx.set(s.classId, i + 1);
    await prisma.classSession.update({ where: { id: s.id }, data: { topic: list[i % list.length] } });
  }
  console.log(`QA materials -${qaMat.length}, QA assignments -${qaAsg.length}, session topics +${sessions.length}`);
}
main().finally(() => prisma.$disconnect());
