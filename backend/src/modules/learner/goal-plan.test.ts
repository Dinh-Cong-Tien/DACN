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
