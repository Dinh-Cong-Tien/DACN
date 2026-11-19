/**
 * Thứ tự học của khoá trọn gói: HỌC HẾT PHÁT ÂM TRƯỚC rồi mới sang nền tảng, ngữ pháp, từng phần thi.
 *
 * - Tách 2 bài phát âm (bảng phiên âm, trọng âm) khỏi chương "Phát âm và từ loại" thành chương "Nhập môn phát âm";
 *   phần còn lại đổi tên thành chương từ loại.
 * - Xếp lại chặng/chương theo LAYOUTS (chặng Phát âm đứng đầu), đánh lại số chặng (part_no, part_title "Chặng N · …").
 * - Giữ nguyên id bài học → tiến độ, sổ lỗi sai, bài giao không đổi; cập nhật bài học thử, bài đang học của học viên.
 *
 * Gọi ở cuối mergeCourses (seed). Chạy riêng trên CSDL đang dùng (chạy lại nhiều lần không đổi thêm):
 *   npx tsx prisma/seed/course-order.ts
 */
import { prisma } from './lib';
import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

type Layout = {
  slug: string;
  /** Tách bài phát âm khỏi chương gộp phát âm + từ loại */
  split?: { from: string; rename: string; intro: string; lessons: string[]; renameLessons?: Record<string, string> };
  /** Chặng theo thứ tự học; `sections` = chương đặt đầu chặng (theo thứ tự), chương khác giữ chặng cũ cùng tên */
  stages: { name: string; sections?: string[] }[];
};

export const LAYOUTS: Layout[] = [
  {
    slug: 'luyen-thi-toeic',
    split: {
      from: 'Phát âm và từ loại',
      rename: 'Từ loại và vị trí trong câu',
      intro: 'Nhập môn phát âm',
      lessons: ['Bảng phiên âm và âm cuối', 'Trọng âm của từ'],
      renameLessons: { 'Ôn tập chặng 1': 'Ôn tập phát âm và từ loại', 'Ôn tập từ loại': 'Ôn tập phát âm và từ loại' },
    },
    stages: [
      { name: 'Phát âm cho Listening', sections: ['Nhập môn phát âm', 'Học phát âm bảng IPA với chuỗi video này (bài tập đi kèm)', 'Các quy tắc phát âm khác'] },
      { name: 'Nền tảng tiếng Anh công việc', sections: ['Từ loại và vị trí trong câu'] },
      { name: 'Part 1–2 · Mô tả tranh, Hỏi – đáp' },
      { name: 'Part 3–4 · Hội thoại, Bài nói ngắn' },
      { name: 'Part 5–6 · Ngữ pháp, Hoàn thành câu' },
      { name: 'Part 7 · Đọc hiểu' },
    ],
  },
  {
    slug: 'luyen-thi-vstep',
    split: {
      from: 'Phát âm và từ loại cơ bản',
      rename: 'Từ loại cơ bản',
      intro: 'Nhập môn phát âm',
      lessons: ['Bảng phiên âm cơ bản và âm cuối', 'Trọng âm cơ bản'],
      renameLessons: { 'Ôn tập chặng 1': 'Ôn tập phát âm và từ loại', 'Ôn tập từ loại': 'Ôn tập phát âm và từ loại' },
    },
    stages: [
      { name: 'Phát âm', sections: ['Nhập môn phát âm', 'Phát âm nền tảng', 'Trọng âm và ngữ điệu'] },
      { name: 'Nền tảng tiếng Anh', sections: ['Từ loại cơ bản'] },
      { name: 'Ngữ pháp A2 → B2' },
      { name: 'Nghe · Listening Part 1–3' },
      { name: 'Đọc · Reading' },
      { name: 'Viết · Writing Task 1–2' },
      { name: 'Nói · Speaking Part 1–3' },
    ],
  },
];

const stageName = (partTitle: string | null) => /^Chặng \d+ · (.+)$/.exec(partTitle ?? '')?.[1] ?? null;

/** Đặt lại thứ tự bài trong chương = 1..n theo thứ tự hiện tại (2 pha để tránh trùng khoá duy nhất) */
async function reindexLessons(tx: Tx, sectionId: string) {
  const ls = await tx.lesson.findMany({ where: { sectionId }, orderBy: { orderIndex: 'asc' }, select: { id: true } });
  await tx.lesson.updateMany({ where: { sectionId }, data: { orderIndex: { increment: 10000 } } });
  for (const [i, l] of ls.entries()) await tx.lesson.update({ where: { id: l.id }, data: { orderIndex: i + 1 } });
}

/** Bài học thử (2 bài đầu), bài đang học + % hoàn thành của từng học viên, tổng số bài/thời lượng */
export async function refreshCourse(tx: Tx, courseId: string) {
  const lessons = await tx.lesson.findMany({
    where: { deletedAt: null, section: { courseId } },
    orderBy: [{ section: { orderIndex: 'asc' } }, { orderIndex: 'asc' }],
    select: { id: true, status: true, durationMin: true, isFreePreview: true },
  });
  const published = lessons.filter((l) => l.status === 'PUBLISHED');
  for (const [i, l] of published.entries()) if (l.isFreePreview !== i < 2) await tx.lesson.update({ where: { id: l.id }, data: { isFreePreview: i < 2 } });
  const ids = published.map((l) => l.id);
  for (const e of await tx.courseEnrollment.findMany({ where: { courseId } })) {
    const done = new Set((await tx.lessonProgress.findMany({ where: { userId: e.userId, lessonId: { in: ids }, status: 'COMPLETED' }, select: { lessonId: true } })).map((p) => p.lessonId));
    const pct = ids.length ? Math.round((done.size / ids.length) * 10000) / 100 : 0;
    await tx.courseEnrollment.update({ where: { id: e.id }, data: { progressPct: pct, currentLessonId: ids.find((id) => !done.has(id)) ?? ids.at(-1) ?? null, completedAt: pct >= 100 ? (e.completedAt ?? new Date()) : null } });
  }
  await tx.course.update({
    where: { id: courseId },
    data: { lessonsCount: lessons.length, durationMin: lessons.reduce((t, l) => t + l.durationMin, 0), studentsCount: await tx.courseEnrollment.count({ where: { courseId } }) },
  });
}

export async function applyCourseOrder(): Promise<string[]> {
  const log: string[] = [];
  for (const lay of LAYOUTS) {
    const course = await prisma.course.findFirst({ where: { slug: lay.slug, deletedAt: null }, select: { id: true, title: true } });
    if (!course) continue;
    await prisma.$transaction(
      async (tx) => {
        // 1) Tách bài phát âm ra chương "Nhập môn phát âm"
        if (lay.split) {
          const sp = lay.split;
          const from = await tx.courseSection.findFirst({ where: { courseId: course.id, title: sp.from } });
          if (from) {
            const maxOrder = (await tx.courseSection.aggregate({ where: { courseId: course.id }, _max: { orderIndex: true } }))._max.orderIndex ?? 0;
            const intro =
              (await tx.courseSection.findFirst({ where: { courseId: course.id, title: sp.intro } })) ??
              (await tx.courseSection.create({ data: { courseId: course.id, title: sp.intro, partNo: from.partNo, partTitle: from.partTitle, orderIndex: maxOrder + 1 } }));
            const moving = await tx.lesson.findMany({ where: { sectionId: from.id, title: { in: sp.lessons } } });
            moving.sort((a, b) => sp.lessons.indexOf(a.title) - sp.lessons.indexOf(b.title));
            const introMax = (await tx.lesson.aggregate({ where: { sectionId: intro.id }, _max: { orderIndex: true } }))._max.orderIndex ?? 0;
            for (const [i, l] of moving.entries()) await tx.lesson.update({ where: { id: l.id }, data: { sectionId: intro.id, orderIndex: introMax + i + 1 } });
            await tx.courseSection.update({ where: { id: from.id }, data: { title: sp.rename } });
            await reindexLessons(tx, from.id);
            await reindexLessons(tx, intro.id);
            log.push(`${course.title}: tách ${moving.length} bài phát âm → chương "${sp.intro}"`);
          }
          // Bài ôn cuối chương (trộn câu phát âm + từ loại) → tên đúng nội dung
          const target = await tx.courseSection.findFirst({ where: { courseId: course.id, title: sp.rename } });
          for (const [oldTitle, newTitle] of Object.entries(sp.renameLessons ?? {})) {
            const r = target ? await tx.lesson.updateMany({ where: { sectionId: target.id, title: oldTitle }, data: { title: newTitle } }) : { count: 0 };
            if (r.count) log.push(`${course.title}: đổi tên "${oldTitle}" → "${newTitle}"`);
          }
        }

        // 2) Xếp chặng / chương theo thứ tự học
        const secs = await tx.courseSection.findMany({ where: { courseId: course.id }, orderBy: { orderIndex: 'asc' } });
        const explicit = new Map<string, { stage: number; rank: number }>();
        lay.stages.forEach((st, si) => st.sections?.forEach((t, ri) => explicit.set(t, { stage: si, rank: ri })));
        const placed = secs.map((s, i) => {
          const ex = explicit.get(s.title);
          const cur = lay.stages.findIndex((st) => st.name === stageName(s.partTitle));
          return { s, stage: ex ? ex.stage : cur >= 0 ? cur : lay.stages.length, rank: ex ? ex.rank : 1000 + i };
        });
        placed.sort((a, b) => a.stage - b.stage || a.rank - b.rank);
        const changed = placed.some((p, i) => {
          const st = lay.stages[p.stage];
          return p.s.orderIndex !== i || (st && (p.s.partNo !== p.stage + 1 || p.s.partTitle !== `Chặng ${p.stage + 1} · ${st.name}`));
        });
        if (changed) {
          await tx.courseSection.updateMany({ where: { courseId: course.id }, data: { orderIndex: { increment: 10000 } } });
          for (const [i, p] of placed.entries()) {
            const st = lay.stages[p.stage];
            await tx.courseSection.update({ where: { id: p.s.id }, data: { orderIndex: i, ...(st ? { partNo: p.stage + 1, partTitle: `Chặng ${p.stage + 1} · ${st.name}` } : {}) } });
          }
          await refreshCourse(tx, course.id);
          log.push(`${course.title}: xếp lại ${placed.length} chương — ${lay.stages[0].name} học đầu tiên`);
        }
      },
      { timeout: 120_000 }
    );
  }
  return log;
}

if (require.main === module)
  applyCourseOrder()
    .then((r) => console.log(r.join('\n') || 'Thứ tự khoá học đã đúng'))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
