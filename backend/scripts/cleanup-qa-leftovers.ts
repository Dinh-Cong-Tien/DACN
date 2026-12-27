/**
 * Dọn data kiểm thử còn sót (QA / ZZTEST / W2-W5 TEACHER / UI-APPROVE…) mà người dùng thật nhìn thấy:
 * thông báo rác, câu hỏi QA, đề QA, thông báo lớp QA, ticket QA. Không đụng audit_logs.
 * Backup: backups/qa-cleanup/<ts>.json. Chạy: npx tsx scripts/cleanup-qa-leftovers.ts
 */
import fs from 'node:fs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const RE =
  '(ZZTEST|^QA[ -]|QAD|UI-APPROVE|UI-REJECT|W[0-9]+ TEACHER|W[0-9]+ She|"QA |QA Học Viên|QA nhận xét|QA lý do|QA phản hồi|QA kiểm định|QA phòng test|QA nội dung|— T210A1|lớp T210A1|Lớp T210A1)';

async function main() {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const notifs = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT * FROM notifications WHERE title || ' ' || coalesce(message,'') ~* $1`, RE);
  const questions = await prisma.$queryRawUnsafe<{ id: string }[]>(
    `SELECT id::text, status, stem FROM questions WHERE stem ~* '^(QA (câu|duyet|tuchoi)|ZZTEST|UI-APPROVE|UI-REJECT)' AND status <> 'ARCHIVED'`
  );
  const tests = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id::text, title, status FROM mock_tests WHERE title ~* '^(QA |ZZTEST)' AND deleted_at IS NULL`);
  const anns = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id::text, title FROM class_announcements WHERE title ~* '^QA ' AND deleted_at IS NULL`);
  const tickets = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id::text, subject, status FROM tickets WHERE subject ~* '^QA ' AND status NOT IN ('RESOLVED','REJECTED')`);
  fs.mkdirSync('backups/qa-cleanup', { recursive: true });
  fs.writeFileSync(`backups/qa-cleanup/${ts}.json`, JSON.stringify({ notifs, questions, tests, anns, tickets }, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 1));
  const ids = (r: { id: string }[]) => r.map((x) => String(x.id));
  await prisma.notification.deleteMany({ where: { id: { in: ids(notifs) } } });
  await prisma.question.updateMany({ where: { id: { in: ids(questions) } }, data: { status: 'ARCHIVED' } });
  await prisma.mockTest.updateMany({ where: { id: { in: ids(tests) } }, data: { deletedAt: new Date() } });
  await prisma.classAnnouncement.updateMany({ where: { id: { in: ids(anns) } }, data: { deletedAt: new Date() } });
  await prisma.ticket.updateMany({ where: { id: { in: ids(tickets) } }, data: { status: 'RESOLVED' } });
  console.log({ notifs: notifs.length, questions: questions.length, tests: tests.length, anns: anns.length, tickets: tickets.length });
}
main().finally(() => prisma.$disconnect());
