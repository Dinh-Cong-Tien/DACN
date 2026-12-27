import { prisma } from '../src/lib/prisma';
(async () => {
  const u = await prisma.user.findFirstOrThrow({ where: { email: 'ux.tester@example.test' }, select: { id: true } });
  const classId = '97814e35-7f9d-4e82-9cca-be9df93cbb00';
  if (process.argv[2] === 'add') console.log(await prisma.classMember.create({ data: { classId, studentId: u.id }, select: { id: true } }));
  else console.log(await prisma.classMember.deleteMany({ where: { classId, studentId: u.id } }));
})().finally(() => prisma.$disconnect());
