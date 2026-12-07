/** Test tiến độ tới mục tiêu + chọn nhiệm vụ theo ngân sách phút. Chạy: cd backend && npx vitest run */
import { describe, expect, it } from 'vitest';
import { adaptiveBudget, computePace, fitBudget, trendPerWeek } from './pace';

describe('Xu hướng điểm (trendPerWeek)', () => {
  it('2 đề cách 2 tuần, tăng 50 điểm → 25 điểm/tuần', () => {
    expect(trendPerWeek([{ date: '2026-11-01', score: 500 }, { date: '2026-11-15', score: 550 }])).toBeCloseTo(25, 5);
  });
  it('< 2 đề hoặc các đề trong cùng tuần → không đủ dữ liệu', () => {
    expect(trendPerWeek([{ date: '2026-11-01', score: 500 }])).toBeNull();
    expect(trendPerWeek([{ date: '2026-11-01', score: 500 }, { date: '2026-11-03', score: 600 }])).toBeNull();
  });
});

describe('Tiến độ tới mục tiêu (computePace)', () => {
  const base = { exam: 'TOEIC' as const, history: [], weeklyMinutes: 300 };
  it('chưa có mục tiêu / chưa có điểm', () => {
    expect(computePace({ ...base, target: null, current: 500, daysLeft: 30 }).status).toBe('NO_GOAL');
    expect(computePace({ ...base, target: 650, current: null, daysLeft: 30 }).status).toBe('NO_DATA');
  });
  it('đã đạt mục tiêu', () => {
    expect(computePace({ ...base, target: 650, current: 700, daysLeft: 30 })).toMatchObject({ status: 'REACHED', gap: 0 });
  });
  it('không đặt ngày thi → chỉ báo khoảng cách', () => {
    expect(computePace({ ...base, target: 650, current: 550, daysLeft: null })).toMatchObject({ status: 'NO_DATE', gap: 100 });
  });
  it('theo lịch sử đề: 25 điểm/tuần, còn 4 tuần, thiếu 100 → kịp', () => {
    const p = computePace({ ...base, target: 650, current: 550, daysLeft: 28, history: [{ date: '2026-11-01', score: 500 }, { date: '2026-11-15', score: 550 }] });
    expect(p).toMatchObject({ status: 'ON_TRACK', rateSource: 'HISTORY', projected: 650, needPerWeek: 25 });
  });
  it('ước theo giờ học: 5 giờ/tuần ≈ 5 điểm/tuần, thiếu 100 trong 4 tuần → nguy cơ trễ; tính phút/ngày cần', () => {
    const p = computePace({ ...base, target: 650, current: 550, daysLeft: 28 });
    expect(p.rateSource).toBe('HOURS');
    expect(p.status).toBe('AT_RISK');
    expect(p.minutesPerDayNeeded).toBe(215); // 100 giờ / 28 ngày ≈ 214 phút → làm tròn 5
  });
  it('điểm đang giảm → không kịp dù còn nhiều thời gian', () => {
    const p = computePace({ ...base, target: 650, current: 550, daysLeft: 70, history: [{ date: '2026-11-01', score: 600 }, { date: '2026-11-15', score: 550 }] });
    expect(p.status).toBe('AT_RISK');
  });
  it('VSTEP: từ 5,0 lên B2 (6,0) — dự phóng làm tròn 0,5', () => {
    const p = computePace({ exam: 'VSTEP', target: 6, current: 5, history: [{ date: '2026-10-01', score: 4.5 }, { date: '2026-11-01', score: 5 }], daysLeft: 70, weeklyMinutes: 300 });
    expect(p.status).toBe('ON_TRACK');
    expect((p.projected! * 2) % 1).toBe(0);
  });
});

describe('Chọn nhiệm vụ theo ngân sách (fitBudget)', () => {
  const t = (minutes: number, optional = false) => ({ minutes, optional });
  it('giữ 2 nhiệm vụ đầu dù vượt ngân sách, bỏ nhiệm vụ không vừa, luôn giữ nhiệm vụ tuỳ chọn', () => {
    const out = fitBudget([t(15), t(30), t(15), t(5), t(120, true)], 30);
    expect(out.map((x) => x.minutes)).toEqual([15, 30, 120]);
  });
  it('ngân sách rộng → lấy hết', () => {
    expect(fitBudget([t(10), t(10), t(10)], 60)).toHaveLength(3);
  });
});

describe('adaptiveBudget — tự cân đối phút học theo 7 ngày qua', () => {
  const d = (minutes: number, planned = true) => ({ date: '2026-01-01', planned, minutes });
  it('học đúng kế hoạch → giữ nguyên', () => {
    expect(adaptiveBudget(30, [d(30), d(30), d(30)], true)).toMatchObject({ minutes: 30, delta: 0, reason: null });
  });
  it('hôm qua học 20/30 → hôm nay bù 5 phút (chia 2 buổi)', () => {
    expect(adaptiveBudget(30, [d(30), d(20)], true)).toMatchObject({ minutes: 35, delta: 5, balance: 10 });
  });
  it('học lố 10 phút → hôm nay giảm 5', () => {
    expect(adaptiveBudget(30, [d(40)], true)).toMatchObject({ minutes: 25, delta: -5, balance: -10 });
  });
  it('lệch rất nhỏ (< 5 phút) → không đổi', () => {
    expect(adaptiveBudget(30, [d(27)], true).delta).toBe(0);
  });
  it('bỏ cả 3 buổi → bù tối đa 50% (không dồn cả tuần vào 1 buổi)', () => {
    expect(adaptiveBudget(30, [d(0), d(0), d(0)], true)).toMatchObject({ minutes: 45, delta: 15, balance: 90 });
  });
  it('học dư rất nhiều → giảm tối đa 50%, không dưới 10 phút', () => {
    expect(adaptiveBudget(30, [d(200)], true).minutes).toBe(15);
    expect(adaptiveBudget(10, [d(200)], true).minutes).toBe(10);
  });
  it('học vào ngày nghỉ được tính là học dư', () => {
    expect(adaptiveBudget(30, [d(30), d(20, false)], true)).toMatchObject({ balance: -20, minutes: 20 });
  });
  it('ngày nghỉ: không đổi mục tiêu, gợi ý học bù khi thiếu', () => {
    const b = adaptiveBudget(30, [d(0)], false);
    expect(b).toMatchObject({ minutes: 30, delta: 0, balance: 30 });
    expect(b.reason).toContain('ngày nghỉ');
  });
  it('bù dần tới khi đủ: thiếu 30 → học đúng mục tiêu mới mỗi ngày → hết nợ', () => {
    const past = [d(0)];
    const seen: number[] = [];
    for (let k = 0; k < 4; k++) {
      const b = adaptiveBudget(30, past, true);
      seen.push(b.minutes);
      past.push(d(b.minutes));
    }
    expect(seen).toEqual([45, 40, 35, 30]); // bù 15 + 10 + 5 = đúng 30 phút thiếu
  });
});
