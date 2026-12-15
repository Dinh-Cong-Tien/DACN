/**
 * Điểm dự đoán + gợi ý tuần này cho trang Tiến độ & Phân tích.
 *
 * Điểm dự đoán (từng kỹ năng) = trộn 2 nguồn trong 30 ngày gần nhất:
 *   - năng lực θ (Rasch/EAP, có tính độ khó từng câu) ước từ mọi câu đã làm khi luyện → tỉ lệ đúng kỳ vọng trên một đề điển hình
 *     → quy đổi như một đề thật (TOEIC: bảng quy đổi; VSTEP: thang 10). Không dùng % đúng thô vì bộ chọn câu thích ứng
 *     cố tình giữ học viên quanh 70% đúng — % thô gần như không đổi dù trình độ tăng.
 *   - điểm đề full gần nhất (nếu có, trong 30 ngày): nặng ký hơn (60%) vì sát điều kiện thi
 * Độ tin cậy theo số câu đã làm: < 40 câu = thấp, < 150 = vừa, còn lại = cao. Khoảng dao động ± thu hẹp khi tin cậy cao.
 * Viết / Nói VSTEP: lấy điểm giáo viên chấm gần nhất trong đề full (không có thì để trống).
 *
 * Gợi ý tuần này (tối đa 4, theo mức ưu tiên): Part yếu nhất · câu sai / thẻ đến hạn · đề thi thử định kỳ · thời gian học so với mục tiêu.
 */
import { prisma } from '../../lib/prisma';
import { addDays, isListeningPart, partToFe, toeicScaled, vnDate, vstepCefr } from './learner.shared';
import { eap, expectedPct } from './irt';

type PartRow = { part: string; correct: bigint; total: bigint };
type RespRow = { part: string; ok: boolean; b: number };
/** Tỉ lệ đúng kỳ vọng trên đề điển hình từ các câu đã làm (null nếu < 10 câu) */
/** Sàn = mức đoán bừa trắc nghiệm 4 lựa chọn: không ai kỳ vọng dưới 25% trên đề thật dù θ rất thấp */
const GUESS_FLOOR = 0.25;
const pctFromAbility = (resp: RespRow[]) =>
  resp.length < 10 ? null : Math.max(GUESS_FLOOR, expectedPct(eap(resp.map((r) => ({ b: r.b, correct: r.ok }))).theta));
const conf = (n: number) => (n < 40 ? 'LOW' : n < 150 ? 'MEDIUM' : 'HIGH') as 'LOW' | 'MEDIUM' | 'HIGH';
const PART_NAME: Record<string, string> = { PART_1: 'Part 1 · Mô tả tranh', PART_2: 'Part 2 · Hỏi đáp', PART_3: 'Part 3 · Hội thoại', PART_4: 'Part 4 · Bài nói', PART_5: 'Part 5 · Câu chưa hoàn chỉnh', PART_6: 'Part 6 · Hoàn thành đoạn', PART_7: 'Part 7 · Đọc hiểu', VSTEP_LISTENING: 'VSTEP Nghe', VSTEP_READING: 'VSTEP Đọc' };
const PRACTICE_URL = (fe: string) => (fe.startsWith('PART_') ? (['PART_5', 'PART_6', 'PART_7'].includes(fe) ? '/app/reading' : `/app/practice/session/${fe}`) : '/app/practice?exam=VSTEP');

export async function buildInsights(userId: string, opts: { cardsDue: number; mistakesOpen: number; weekMinutes: number; dailyGoal: number; studyDaysInWeek?: number; target?: { examType?: string; score?: string } | null }) {
  const since = addDays(vnDate(), -30);
  const [rows, allFulls, resp] = await Promise.all([
    prisma.$queryRaw<PartRow[]>`
      SELECT q.part::text AS part, count(*) FILTER (WHERE a.is_correct) AS correct, count(*) AS total
      FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
      WHERE e.user_id = ${userId}::uuid AND a.is_correct IS NOT NULL AND a.selected IS NOT NULL AND e.started_at >= ${since} GROUP BY q.part`,
    prisma.examAttempt.findMany({
      where: { userId, mode: 'FULL', status: 'COMPLETED' },
      include: { test: { select: { examType: true } } },
      orderBy: { submittedAt: 'desc' },
      take: 20,
    }),
    // từng câu (mới nhất trước, tối đa 1500) kèm độ khó → ước θ
    prisma.$queryRaw<RespRow[]>`
      SELECT q.part::text AS part, a.is_correct AS ok, q.irt_b::float8 AS b
      FROM attempt_answers a JOIN exam_attempts e ON e.id = a.attempt_id JOIN questions q ON q.id = a.question_id
      WHERE e.user_id = ${userId}::uuid AND a.is_correct IS NOT NULL AND a.selected IS NOT NULL AND e.started_at >= ${since}
      ORDER BY e.started_at DESC LIMIT 1500`,
  ]);
  const ability = (f: (p: string) => boolean) => pctFromAbility(resp.filter((r) => f(r.part)));
  // bài nộp gần như trắng (< 10% câu đúng, dưới mức đoán bừa) không phản ánh trình độ → bỏ qua
  const fulls = allFulls.filter((f) => (f.correctCount ?? 0) >= f.totalCount * 0.1);
  const sum = (f: (p: string) => boolean) => rows.filter((r) => f(r.part)).reduce((a, r) => ({ c: a.c + Number(r.correct), t: a.t + Number(r.total) }), { c: 0, t: 0 });
  const recentFull = (exam: 'TOEIC' | 'VSTEP') => fulls.find((f) => f.test?.examType === exam && f.submittedAt && f.submittedAt >= since);
  const lastGraded = fulls.find((f) => f.test?.examType === 'VSTEP' && (f.scoreWriting !== null || f.scoreSpeaking !== null));
  const blend = (practice: number | null, full: number | null, round: (x: number) => number) => (practice === null ? full : full === null ? practice : round(practice * 0.4 + full * 0.6));

  // ---- TOEIC
  const tL = sum((p) => p.startsWith('TOEIC_') && isListeningPart(p as never));
  const tR = sum((p) => p.startsWith('TOEIC_') && !isListeningPart(p as never));
  const tf = recentFull('TOEIC');
  const r5 = (x: number) => Math.round(x / 5) * 5;
  const pL = ability((p) => p.startsWith('TOEIC_') && isListeningPart(p as never));
  const pR = ability((p) => p.startsWith('TOEIC_') && !isListeningPart(p as never));
  const toeicL = blend(pL !== null ? await toeicScaled('LISTENING', Math.round(pL * 1000), 1000) : null, tf?.scoreListening != null ? Number(tf.scoreListening) : null, r5);
  const toeicR = blend(pR !== null ? await toeicScaled('READING', Math.round(pR * 1000), 1000) : null, tf?.scoreReading != null ? Number(tf.scoreReading) : null, r5);
  const tN = tL.t + tR.t + (tf ? 200 : 0);
  const toeic =
    toeicL !== null || toeicR !== null
      ? {
          listening: toeicL,
          reading: toeicR,
          total: toeicL !== null && toeicR !== null ? toeicL + toeicR : null,
          confidence: conf(tN),
          range: conf(tN) === 'HIGH' ? 35 : conf(tN) === 'MEDIUM' ? 60 : 100,
          basis: { questions: tL.t + tR.t, fullTest: !!tf },
        }
      : null;

  // ---- VSTEP
  const vL = sum((p) => p.startsWith('VSTEP_L'));
  const vR = sum((p) => p.startsWith('VSTEP_R'));
  const vf = recentFull('VSTEP');
  const r05 = (x: number) => Math.round(x * 2) / 2;
  const pvL = ability((p) => p.startsWith('VSTEP_L'));
  const pvR = ability((p) => p.startsWith('VSTEP_R'));
  const vstepL = blend(pvL !== null ? r05(pvL * 10) : null, vf?.scoreListening != null ? Number(vf.scoreListening) : null, r05);
  const vstepR = blend(pvR !== null ? r05(pvR * 10) : null, vf?.scoreReading != null ? Number(vf.scoreReading) : null, r05);
  const vW = lastGraded?.scoreWriting != null ? Number(lastGraded.scoreWriting) : null;
  const vS = lastGraded?.scoreSpeaking != null ? Number(lastGraded.scoreSpeaking) : null;
  const vParts = [vstepL, vstepR, vW, vS].filter((x): x is number => x !== null);
  const vAvg = vParts.length ? r05(vParts.reduce((a, b) => a + b, 0) / vParts.length) : null;
  const vN = vL.t + vR.t + (vf ? 70 : 0);
  const vstep =
    vstepL !== null || vstepR !== null
      ? { listening: vstepL, reading: vstepR, writing: vW, speaking: vS, total: vAvg, cefr: vAvg !== null ? vstepCefr(vAvg) : null, complete: vParts.length === 4, confidence: conf(vN), range: conf(vN) === 'HIGH' ? 0.5 : conf(vN) === 'MEDIUM' ? 1 : 1.5, basis: { questions: vL.t + vR.t, fullTest: !!vf } }
      : null;

  // ---- Gợi ý tuần này
  const tips: { kind: 'WEAK' | 'REVIEW' | 'TEST' | 'TIME' | 'START'; title: string; detail: string; to: string }[] = [];
  const parts = rows
    .map((r) => ({ fe: partToFe(r.part as never), c: Number(r.correct), t: Number(r.total) }))
    .reduce((m, r) => m.set(r.fe, { c: (m.get(r.fe)?.c ?? 0) + r.c, t: (m.get(r.fe)?.t ?? 0) + r.t }), new Map<string, { c: number; t: number }>());
  const weak = [...parts.entries()].filter(([fe, v]) => v.t >= 8 && PART_NAME[fe]).sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t)[0];
  if (weak && weak[1].c / weak[1].t < 0.8)
    tips.push({ kind: 'WEAK', title: `Tập trung ${PART_NAME[weak[0]]}`, detail: `Tỉ lệ đúng 30 ngày qua ${Math.round((weak[1].c / weak[1].t) * 100)}% (${weak[1].c}/${weak[1].t} câu) — thấp nhất trong các phần bạn đã luyện. Mỗi ngày 1 lượt 10–15 câu.`, to: PRACTICE_URL(weak[0]) });
  // Điểm ngữ pháp yếu nhất (từ user_abilities — ghi khi làm Part 5 / bài tập ngữ pháp), ≥ 8 câu mới đủ tin cậy
  const [g] = await prisma.$queryRaw<{ slug: string; title: string; c: number; t: number }[]>`
    SELECT g.slug, g.title, a.correct_count AS c, a.total_count AS t
    FROM user_abilities a JOIN grammar_topics g ON g.tag_id = a.tag_id AND g.status = 'PUBLISHED' AND g.deleted_at IS NULL
    WHERE a.user_id = ${userId}::uuid AND a.total_count >= 8
    ORDER BY (a.correct_count + 1)::float / (a.total_count + 2) ASC, a.total_count DESC LIMIT 1`;
  if (g && g.c / g.t < 0.7)
    tips.push({ kind: 'WEAK', title: `Ôn ngữ pháp: ${g.title}`, detail: `Bạn đúng ${g.c}/${g.t} câu thuộc chủ điểm này (${Math.round((g.c / g.t) * 100)}%) — yếu nhất trong các điểm ngữ pháp đã gặp. Xem lại lý thuyết rồi làm bài tập ngay trong trang.`, to: `/app/grammar/${g.slug}` });
  if (opts.mistakesOpen >= 5 || opts.cardsDue >= 10)
    tips.push({ kind: 'REVIEW', title: 'Dọn lịch ôn trước khi học mới', detail: `${opts.cardsDue} mục đến hạn ôn · ${opts.mistakesOpen} câu sai chưa làm lại. Ôn đúng hạn giữ được kiến thức với ít thời gian nhất.`, to: '/app/review' });
  const lastFull = fulls[0]?.submittedAt;
  const daysSinceFull = lastFull ? Math.floor((Date.now() - lastFull.getTime()) / 86400_000) : null;
  const exam = opts.target?.examType === 'VSTEP' ? 'VSTEP' : 'TOEIC';
  if (daysSinceFull === null || daysSinceFull >= 14)
    tips.push({ kind: 'TEST', title: 'Làm 1 đề thi thử full', detail: daysSinceFull === null ? 'Bạn chưa làm đề full nào — một đề sẽ cho điểm dự đoán chính xác hơn nhiều.' : `Đã ${daysSinceFull} ngày từ đề full gần nhất. Nên làm 1 đề mỗi 1–2 tuần để đo tiến bộ.`, to: `/app/mock-tests?exam=${exam}` });
  // chỉ tính NGÀY HỌC trong lịch (như thẻ "Tuần này" ở trang chủ) — trước đây × 7 kể cả ngày nghỉ → 2 trang lệch nhau
  const days = opts.studyDaysInWeek ?? 7;
  const weekGoal = opts.dailyGoal * days;
  if (opts.weekMinutes < weekGoal)
    tips.push({ kind: 'TIME', title: `Học thêm ${weekGoal - opts.weekMinutes} phút để đạt mục tiêu 7 ngày`, detail: `7 ngày qua: ${opts.weekMinutes}/${weekGoal} phút (${opts.dailyGoal} phút × ${days} ngày học). Chia nhỏ 2 buổi 10–15 phút mỗi ngày dễ duy trì hơn.`, to: '/app/learning-path' });
  if (!rows.length) tips.unshift({ kind: 'START', title: 'Bắt đầu với một bài luyện ngắn', detail: 'Chưa có dữ liệu 30 ngày gần đây. Làm 1 lượt luyện Part 10 câu để hệ thống đánh giá trình độ.', to: '/app/practice' });

  return { toeic, vstep, tips: tips.slice(0, 4), target: opts.target?.examType ? { examType: opts.target.examType, score: opts.target.score ?? null } : null };
}
