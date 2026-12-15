/** Test kế hoạch về đích (goal-plan.ts). Chạy: cd backend && npx vitest run src/modules/learner/goal-plan.test.ts */
import { describe, expect, it } from 'vitest';
import { countStudyDays, goalPlan, goalPlanReason, levelToScore, nthStudyDate, scoreAfterHours, studyHoursNeeded, type GoalPlanInput } from './goal-plan';

describe('Khối lượng học theo dải điểm', () => {
  it('TOEIC 550 → 850 = 40 + 220 + 80 = 340 giờ (điểm cao tốn giờ hơn)', () => {
    expect(studyHoursNeeded('TOEIC', 550, 850)).toBe(340);
    expect(studyHoursNeeded('TOEIC', 300, 350)).toBe(30);
    expect(studyHoursNeeded('TOEIC', 850, 900)).toBe(80);
  });
  it('đã đạt / vượt → 0 giờ', () => {
    expect(studyHoursNeeded('TOEIC', 800, 750)).toBe(0);
  });
  it('VSTEP B1 (4) → B2 (6) = 200 giờ', () => {
    expect(studyHoursNeeded('VSTEP', 4, 6)).toBe(200);
  });
  it('scoreAfterHours là nghịch đảo', () => {
    expect(scoreAfterHours('TOEIC', 550, 340)).toBe(850);
    expect(scoreAfterHours('TOEIC', 550, 40)).toBe(600);
    expect(scoreAfterHours('VSTEP', 4, 200)).toBe(6);
  });
});

describe('Lịch học', () => {
  it('đếm ngày học T2–T6 trong 2 tuần = 10', () => {
    expect(countStudyDays('2026-12-07', '2026-12-21', [1, 2, 3, 4, 5])).toBe(10); // 07/12/2026 là T2
  });
  it('không tính ngày thi', () => {
    expect(countStudyDays('2026-12-07', '2026-12-08', [1, 2, 3, 4, 5, 6, 7])).toBe(1);
  });
  it('buổi học thứ n', () => {
    expect(nthStudyDate('2026-12-07', 1, [1, 3, 5])).toBe('2026-12-07');
    expect(nthStudyDate('2026-12-07', 4, [1, 3, 5])).toBe('2026-12-14');
  });
  it('trình độ → điểm', () => {
    expect(levelToScore('TOEIC', '550')).toBe(550);
    expect(levelToScore('VSTEP', 'B1')).toBe(4);
    expect(levelToScore('VSTEP', 'dưới B1')).toBeNull();
  });
});

// 100 buổi học mỗi ngày từ 01/01/2027 → thi 11/04/2027; TOEIC 600 → 700 = 110 giờ = 6600 phút → 66 phút/buổi
const base: GoalPlanInput = { exam: 'TOEIC', base: 60, start: 600, measured: null, target: 700, studyDays: [1, 2, 3, 4, 5, 6, 7], startDate: '2027-01-01', today: '2027-01-01', targetDate: '2027-04-11', doneMinutes: 0 };

describe('goalPlan — bù về đích', () => {
  it('ngày đầu: phút/buổi = khối lượng ÷ số buổi', () => {
    const p = goalPlan(base);
    expect(p).toMatchObject({ requiredMinutes: 6600, totalStudyDays: 100, studyDaysLeft: 100, neededPerDay: 66, plannedPerDay: 66, minutes: 70, status: 'ON_TRACK', source: 'TIME' });
  });
  it('học thiếu → các buổi còn lại tự tăng để vẫn kịp ngày thi', () => {
    // 50 buổi đã qua nhưng chỉ học 2000/3300 phút dự kiến → còn 4600 / 50 buổi = 92
    const p = goalPlan({ ...base, today: '2027-02-20', doneMinutes: 2000 });
    expect(p).toMatchObject({ studyDaysLeft: 50, remainingMinutes: 4600, neededPerDay: 92, minutes: 95, status: 'CATCH_UP', progressPct: 30, expectedPct: 50 });
  });
  it('học vượt → giảm (không dưới 50% mục tiêu ban đầu)', () => {
    const p = goalPlan({ ...base, today: '2027-02-20', doneMinutes: 4600 });
    expect(p).toMatchObject({ remainingMinutes: 2000, neededPerDay: 40, minutes: 40, status: 'AHEAD' });
    expect(goalPlan({ ...base, today: '2027-02-20', doneMinutes: 6400 }).minutes).toBe(30);
  });
  it('điểm thi thử thật tăng nhanh → tính lại theo điểm, giảm tải', () => {
    const p = goalPlan({ ...base, today: '2027-02-20', doneMinutes: 1000, measured: 680 });
    expect(p).toMatchObject({ source: 'SCORE', remainingMinutes: 1320, neededPerDay: 27, minutes: 30, status: 'AHEAD' });
  });
  it('điểm thi thử thấp hơn dự kiến → tăng', () => {
    const p = goalPlan({ ...base, today: '2027-02-20', doneMinutes: 3300, measured: 600 });
    expect(p).toMatchObject({ source: 'SCORE', remainingMinutes: 6600, neededPerDay: 132, minutes: 120, status: 'AT_RISK' });
  });
  it('quá sức → AT_RISK + gợi ý ngày thi khả thi / điểm đạt được', () => {
    const p = goalPlan({ ...base, target: 900, base: 30 });
    expect(p.status).toBe('AT_RISK');
    expect(p.minutes).toBe(60); // trần = max(60, 2 × 30)
    expect(p.suggestDate! > base.targetDate).toBe(true);
    expect(p.reachableScore).toBeGreaterThan(600);
    expect(p.reachableScore).toBeLessThan(900);
    expect(goalPlanReason(p, { ...base, target: 900, base: 30 }, false)).toContain('khả thi');
  });
  it('đã đạt mục tiêu → giữ nhịp ban đầu', () => {
    expect(goalPlan({ ...base, today: '2027-02-20', measured: 720 })).toMatchObject({ status: 'REACHED', minutes: 60 });
  });
  it('đã qua ngày thi → PASSED', () => {
    expect(goalPlan({ ...base, today: '2027-04-11' }).status).toBe('PASSED');
  });
  it('mô phỏng 100 ngày học đúng phút được giao → về đích đúng ngày thi', () => {
    let done = 0;
    let day = '2027-01-01';
    for (let k = 0; k < 100; k++) {
      const p = goalPlan({ ...base, today: day, doneMinutes: done });
      done += p.minutes;
      day = new Date(Date.parse(`${day}T00:00:00Z`) + 86400_000).toISOString().slice(0, 10);
    }
    expect(done).toBeGreaterThanOrEqual(6600);
    expect(done).toBeLessThan(6600 + 100);
  });
  it('mô phỏng nghỉ 10 ngày giữa chừng → buổi sau tự bù, vẫn về đích', () => {
    let done = 0;
    let day = '2027-01-01';
    for (let k = 0; k < 100; k++) {
      const p = goalPlan({ ...base, today: day, doneMinutes: done });
      if (k < 40 || k >= 50) done += p.minutes;
      day = new Date(Date.parse(`${day}T00:00:00Z`) + 86400_000).toISOString().slice(0, 10);
    }
    expect(done).toBeGreaterThanOrEqual(6600);
  });
});

describe('goalPlanReason', () => {
  it('ngày nghỉ: không bảo "hôm nay cần bù"', () => {
    const p = goalPlan({ ...base, today: '2027-02-20', doneMinutes: 2000 });
    const r = goalPlanReason(p, base, true);
    expect(r).toContain('ngày nghỉ');
    expect(r).not.toContain('hôm nay để đạt');
  });
});

import { effectiveMinutes, learningEfficiency, nextCheckpoint, splitSkills, trajectory } from './goal-plan';

describe('(3) Phút hiệu quả', () => {
  it('luyện đề tính đủ, lật thẻ 70%, bài giảng 80%', () => {
    expect(effectiveMinutes({ minutes: 60, studySeconds: { PRACTICE: 1800, CARDS: 600, LESSON: 1200 } })).toBe(30 + 7 + 16);
  });
  it('ngày cũ chưa có chi tiết → 90% tổng phút', () => {
    expect(effectiveMinutes({ minutes: 40, studySeconds: {} })).toBe(36);
  });
});

describe('(1) Tốc độ học cá nhân', () => {
  it('chưa đủ 2 đề / đủ thời gian → mặc định 1', () => {
    expect(learningEfficiency('TOEIC', [{ date: '2027-01-01', score: 500, cumHours: 0 }]).factor).toBe(1);
    expect(learningEfficiency('TOEIC', [{ date: '2027-01-01', score: 500, cumHours: 0 }, { date: '2027-01-05', score: 600, cumHours: 20 }]).basis).toBe('DEFAULT');
  });
  it('học nhanh gấp đôi chuẩn (đủ dữ liệu) → hệ số 2 (trần)', () => {
    // dải 400–600: chuẩn 1,25 điểm/giờ; đo được 2,5 điểm/giờ
    const e = learningEfficiency('TOEIC', [
      { date: '2027-01-01', score: 450, cumHours: 0 },
      { date: '2027-01-20', score: 500, cumHours: 20 },
      { date: '2027-02-10', score: 550, cumHours: 40 },
    ]);
    expect(e).toMatchObject({ basis: 'MEASURED', factor: 2, confidence: 1, tests: 3 });
  });
  it('ít dữ liệu → co về 1 (2 đề, 15 giờ → tin cậy 25%)', () => {
    const e = learningEfficiency('TOEIC', [{ date: '2027-01-01', score: 450, cumHours: 0 }, { date: '2027-01-20', score: 487.5, cumHours: 15 }]);
    // đo 2,5 điểm/giờ = 2× chuẩn → 1 + 0,25 × 1 = 1,25
    expect(e.factor).toBe(1.25);
  });
  it('điểm đi xuống → < 1 nhưng không dưới 0,5', () => {
    const e = learningEfficiency('TOEIC', [
      { date: '2027-01-01', score: 600, cumHours: 0 },
      { date: '2027-01-20', score: 580, cumHours: 20 },
      { date: '2027-02-10', score: 570, cumHours: 40 },
    ]);
    expect(e.factor).toBe(0.5);
  });
  it('hệ số áp vào kế hoạch: học nhanh 2× → cần nửa số giờ', () => {
    expect(goalPlan({ ...base, efficiency: 2 }).requiredMinutes).toBe(3300);
  });
});

describe('(2) Chia phút theo kỹ năng', () => {
  it('tổng đúng ngân sách, kỹ năng yếu nhiều phút hơn', () => {
    const s = splitSkills({ exam: 'TOEIC', minutes: 90, target: 750, data: { LISTENING: 80, READING: 50 }, self: {}, reviewDueMinutes: 10 });
    expect(s.reduce((a, x) => a + x.minutes, 0)).toBe(90);
    const L = s.find((x) => x.skill === 'LISTENING')!, R = s.find((x) => x.skill === 'READING')!;
    expect(R.minutes).toBeGreaterThan(L.minutes);
    expect(L.minutes).toBeGreaterThanOrEqual(5);
  });
  it('VSTEP 4 kỹ năng + từ vựng, dùng tự đánh giá khi chưa có dữ liệu', () => {
    const s = splitSkills({ exam: 'VSTEP', minutes: 60, target: 6, data: { LISTENING: 70 }, self: { READING: 30, WRITING: 50, SPEAKING: 50 }, reviewDueMinutes: 0 });
    expect(s.map((x) => x.skill)).toEqual(['LISTENING', 'READING', 'WRITING', 'SPEAKING', 'VOCAB']);
    expect(s.reduce((a, x) => a + x.minutes, 0)).toBe(60);
    expect(s.find((x) => x.skill === 'READING')!.source).toBe('SELF');
    expect(s.find((x) => x.skill === 'READING')!.minutes).toBeGreaterThan(s.find((x) => x.skill === 'LISTENING')!.minutes);
  });
  it('nhiều thẻ đến hạn → ôn tập tối đa ~40%', () => {
    const s = splitSkills({ exam: 'TOEIC', minutes: 30, target: 600, data: {}, self: {}, reviewDueMinutes: 100 });
    expect(s.find((x) => x.skill === 'VOCAB')!.minutes).toBeLessThanOrEqual(12);
  });
});

describe('(4) Mốc kiểm tra', () => {
  const cp = { startDate: '2027-01-01', targetDate: '2027-04-11', fullsSinceStart: 0 };
  it('100 ngày → mốc 20 ngày/lần; chưa tới mốc thì chưa đến hạn', () => {
    expect(nextCheckpoint({ ...cp, today: '2027-01-10', lastFull: null })).toMatchObject({ next: '2027-01-21', intervalDays: 20, due: false, index: 1 });
  });
  it('tới / quá mốc → đến hạn', () => {
    expect(nextCheckpoint({ ...cp, today: '2027-01-25', lastFull: null })).toMatchObject({ due: true, overdueDays: 4 });
  });
  it('làm đề → mốc kế tiếp tính từ ngày làm', () => {
    expect(nextCheckpoint({ ...cp, today: '2027-01-25', lastFull: '2027-01-22', fullsSinceStart: 1 })).toMatchObject({ next: '2027-02-11', due: false, index: 2 });
  });
  it('mốc cuối = 7 ngày trước ngày thi; đã tổng duyệt thì hết mốc', () => {
    expect(nextCheckpoint({ ...cp, today: '2027-03-30', lastFull: '2027-03-20', fullsSinceStart: 4 })).toMatchObject({ next: '2027-04-04', final: true });
    expect(nextCheckpoint({ ...cp, today: '2027-04-06', lastFull: '2027-04-04', fullsSinceStart: 5 }).next).toBeNull();
  });
});

describe('(6) Quỹ đạo kế hoạch / thực tế', () => {
  it('kế hoạch tăng đều tới tổng giờ; thực tế dừng ở hôm nay', () => {
    const t = trajectory({ startDate: '2027-01-01', targetDate: '2027-01-29', today: '2027-01-15', studyDays: [1, 2, 3, 4, 5, 6, 7], requiredMinutes: 28 * 60, daily: Array.from({ length: 14 }, (_, k) => ({ date: `2027-01-${String(k + 1).padStart(2, '0')}`, eff: 30 })) });
    expect(t[0]).toMatchObject({ date: '2027-01-01', planned: 0, actual: 0 });
    expect(t.find((p) => p.date === '2027-01-15')).toMatchObject({ planned: 14, actual: 7 });
    expect(t.at(-1)).toMatchObject({ date: '2027-01-29', planned: 28, actual: null });
  });
});

import { planPace } from './goal-plan';
describe('planPace — thẻ Tiến độ dùng chung mô hình kế hoạch', () => {
  const inp = { exam: 'TOEIC' as const, base: 60, start: 500, measured: null, target: 700, studyDays: [1, 2, 3, 4, 5, 6, 7], startDate: '2027-01-01', targetDate: '2027-04-11', efficiency: 1 };
  it('chưa có đề full → điểm hiện tại ước từ xuất phát + giờ học; phút/buổi = kế hoạch', () => {
    const plan = goalPlan({ ...inp, today: '2027-02-20', doneMinutes: 3000 });
    const p = planPace({ exam: 'TOEIC', plan, start: 500, target: 700, efficiency: 1, base: 60, studyDaysPerWeek: 7, daysLeft: 50, historyTrend: null })!;
    expect(p.currentSource).toBe('ESTIMATED');
    // 50 giờ ở dải 400–600 (0,8 giờ/điểm) → +62,5 → 560 (làm tròn 5)
    expect(p.current).toBe(560);
    expect(p.gap).toBe(140);
    expect(p.minutesPerDayNeeded).toBe(plan.neededPerDay);
    expect(p.status).toBe(plan.status === 'CATCH_UP' ? 'BEHIND' : plan.status === 'AT_RISK' ? 'AT_RISK' : 'ON_TRACK');
  });
  it('giữ nhịp cơ bản không kịp → dự kiến < mục tiêu, trạng thái chậm', () => {
    const plan = goalPlan({ ...inp, today: '2027-02-20', doneMinutes: 1000 });
    const p = planPace({ exam: 'TOEIC', plan, start: 500, target: 700, efficiency: 1, base: 60, studyDaysPerWeek: 7, daysLeft: 50, historyTrend: null })!;
    expect(['BEHIND', 'AT_RISK']).toContain(p.status);
    expect(p.projected).toBeLessThan(700);
    expect(p.rateSource).toBe('HOURS');
  });
  it('có xu hướng từ đề full → dùng xu hướng; đề full sau mục tiêu → điểm FULL', () => {
    const plan = goalPlan({ ...inp, measured: 650, today: '2027-02-20', doneMinutes: 1000 });
    const p = planPace({ exam: 'TOEIC', plan, start: 500, target: 700, efficiency: 1, base: 60, studyDaysPerWeek: 7, daysLeft: 50, historyTrend: 12 })!;
    expect(p).toMatchObject({ currentSource: 'FULL', current: 650, gap: 50, ratePerWeek: 12, rateSource: 'HISTORY' });
  });
  it('đã đạt → REACHED, không cần thêm phút; qua ngày thi → null', () => {
    const reached = goalPlan({ ...inp, measured: 720, today: '2027-02-20', doneMinutes: 1000 });
    expect(planPace({ exam: 'TOEIC', plan: reached, start: 500, target: 700, efficiency: 1, base: 60, studyDaysPerWeek: 7, daysLeft: 50, historyTrend: null })).toMatchObject({ status: 'REACHED', minutesPerDayNeeded: 0 });
    const passed = goalPlan({ ...inp, today: '2027-05-01', doneMinutes: 1000 });
    expect(planPace({ exam: 'TOEIC', plan: passed, start: 500, target: 700, efficiency: 1, base: 60, studyDaysPerWeek: 7, daysLeft: 0, historyTrend: null })).toBeNull();
  });
});

import { checkpointMode } from './goal-plan';
describe('checkpointMode — mốc kiểm tra không ép vào ngày ít phút', () => {
  const cp = { next: '2027-02-01', intervalDays: 16, index: 2, total: 5, due: true, overdueDays: 0, final: false };
  it('chưa đến hạn → không có', () => expect(checkpointMode({ cp: { ...cp, due: false }, restDay: false, minutesGoal: 60, testMinutes: 120 })).toBeNull());
  it('ngày nghỉ → mời làm (tuỳ chọn)', () => expect(checkpointMode({ cp, restDay: true, minutesGoal: 0, testMinutes: 120 })).toBe('REST_INVITE'));
  it('ngày ít phút → linh hoạt; đủ phút → bắt buộc', () => {
    expect(checkpointMode({ cp, restDay: false, minutesGoal: 45, testMinutes: 120 })).toBe('FLEX');
    expect(checkpointMode({ cp, restDay: false, minutesGoal: 90, testMinutes: 120 })).toBe('REQUIRED');
  });
  it('quá hạn 3 ngày hoặc mốc tổng duyệt → bắt buộc dù ít phút', () => {
    expect(checkpointMode({ cp: { ...cp, overdueDays: 3 }, restDay: false, minutesGoal: 30, testMinutes: 120 })).toBe('REQUIRED');
    expect(checkpointMode({ cp: { ...cp, final: true }, restDay: false, minutesGoal: 30, testMinutes: 120 })).toBe('REQUIRED');
  });
});

import { splitWeeks } from './path-sync';
describe('splitWeeks — số tuần 3 chặng theo mục tiêu', () => {
  it('chia ≈ 35/40/25, cộng đúng tổng, mỗi chặng ≥ 1 tuần', () => {
    expect(splitWeeks(12)).toEqual([4, 5, 3]);
    expect(splitWeeks(20)).toEqual([7, 8, 5]);
    expect(splitWeeks(3)).toEqual([1, 1, 1]);
    expect(splitWeeks(1)).toEqual([1, 1, 1]);
    for (const n of [4, 7, 13, 30, 52]) expect(splitWeeks(n).reduce((a, b) => a + b, 0)).toBe(n);
  });
});
