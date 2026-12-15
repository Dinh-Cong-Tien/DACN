/**
 * Độ thành thạo theo chủ điểm (skill tag) — bảng user_abilities, mỗi học viên một dòng / tag.
 * Ghi mỗi khi chấm câu trắc nghiệm đã trả lời (nộp bài thi/luyện tập, kiểm tra bài tập ngữ pháp).
 * mastery = tỉ lệ đúng làm trơn Laplace × độ tin cậy theo số câu (đủ 10 câu mới đạt tối đa):
 *   1 câu đúng ≈ 7% · 10/10 đúng ≈ 92% · 8/10 ≈ 75%.
 */
import type { ExamType, Prisma, SkillType } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const MASTERY_FULL_N = 10;

export const masteryOf = (correct: number, total: number) =>
  total <= 0 ? 0 : ((correct + 1) / (total + 2)) * Math.min(1, total / MASTERY_FULL_N);

export interface TagResult {
  tagIds: string[];
  examType: ExamType;
  skill: SkillType;
  ok: boolean;
}

type Db = Pick<Prisma.TransactionClient, '$executeRaw'>;

export async function recordTagResults(userId: string, results: TagResult[], db: Db = prisma, at = new Date()) {
  const agg = new Map<string, { examType: ExamType; skill: SkillType; c: number; t: number }>();
  for (const r of results)
    for (const tag of new Set(r.tagIds)) {
      const a = agg.get(tag) ?? { examType: r.examType, skill: r.skill, c: 0, t: 0 };
      a.t += 1;
      if (r.ok) a.c += 1;
      agg.set(tag, a);
    }
  if (!agg.size) return;
  const tags = [...agg.keys()];
  const v = tags.map((t) => agg.get(t)!);
  const full = MASTERY_FULL_N;
  // tag đã xoá → bỏ qua (JOIN skill_tags) thay vì lỗi khoá ngoại
  await db.$executeRaw`
    INSERT INTO user_abilities (user_id, exam_type, skill, tag_id, correct_count, total_count, mastery, last_practiced_at, updated_at)
    SELECT ${userId}::uuid, v.et::exam_type, v.sk::skill_type, v.tag, v.c, v.t,
           LEAST(1, ((v.c + 1)::numeric / (v.t + 2)) * LEAST(1, v.t::numeric / ${full})), ${at}, now()
    FROM unnest(${tags}::uuid[], ${v.map((x) => x.examType)}::text[], ${v.map((x) => x.skill)}::text[], ${v.map((x) => x.c)}::int[], ${v.map((x) => x.t)}::int[])
         AS v(tag, et, sk, c, t)
    JOIN skill_tags st ON st.id = v.tag
    ON CONFLICT (user_id, tag_id) DO UPDATE SET
      correct_count = user_abilities.correct_count + EXCLUDED.correct_count,
      total_count = user_abilities.total_count + EXCLUDED.total_count,
      mastery = LEAST(1, ((user_abilities.correct_count + EXCLUDED.correct_count + 1)::numeric / (user_abilities.total_count + EXCLUDED.total_count + 2))
                * LEAST(1, (user_abilities.total_count + EXCLUDED.total_count)::numeric / ${full})),
      last_practiced_at = EXCLUDED.last_practiced_at,
      updated_at = now()`;
}
