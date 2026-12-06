/** Test chuỗi ngày học + lượt bảo vệ chuỗi. Chạy: cd backend && npx vitest run */
import { describe, expect, it } from 'vitest';
import { liveStreak, nextStreak } from './motivation';

const T = '2026-12-10';

describe('Chuỗi ngày học (nextStreak)', () => {
  it('học hôm qua → +1; học lại trong ngày → giữ nguyên', () => {
    expect(nextStreak({ last: '2026-12-09', today: T, streak: 3, freezes: 0 })).toMatchObject({ streak: 4, frozeDay: null });
    expect(nextStreak({ last: T, today: T, streak: 4, freezes: 1 })).toMatchObject({ streak: 4, freezes: 1 });
  });
  it('lỡ đúng 1 ngày + còn lượt bảo vệ → chuỗi tiếp tục, trừ 1 lượt, ghi ngày được bảo vệ', () => {
    expect(nextStreak({ last: '2026-12-08', today: T, streak: 5, freezes: 1 })).toEqual({ streak: 6, freezes: 0, frozeDay: '2026-12-09', earned: false });
  });
  it('lỡ 1 ngày mà hết lượt, hoặc lỡ 2 ngày → về 1', () => {
    expect(nextStreak({ last: '2026-12-08', today: T, streak: 5, freezes: 0 }).streak).toBe(1);
    expect(nextStreak({ last: '2026-12-07', today: T, streak: 5, freezes: 2 })).toMatchObject({ streak: 1, freezes: 2 });
    expect(nextStreak({ last: null, today: T, streak: 0, freezes: 0 }).streak).toBe(1);
  });
  it('chạm mốc 7 / 14 ngày → được tặng 1 lượt, tối đa 2', () => {
    expect(nextStreak({ last: '2026-12-09', today: T, streak: 6, freezes: 0 })).toMatchObject({ streak: 7, freezes: 1, earned: true });
    expect(nextStreak({ last: '2026-12-09', today: T, streak: 13, freezes: 2 })).toMatchObject({ streak: 14, freezes: 2, earned: false });
    // vừa dùng lượt bảo vệ đúng ngày chạm mốc → nhận lại 1 lượt
    expect(nextStreak({ last: '2026-12-08', today: T, streak: 6, freezes: 1 })).toMatchObject({ streak: 7, freezes: 1, earned: true });
  });
});

describe('Chuỗi hiển thị (liveStreak)', () => {
  it('còn hiệu lực khi học hôm nay / hôm qua / lỡ 1 ngày còn lượt; còn lại = 0', () => {
    expect(liveStreak({ last: T, today: T, streak: 5, freezes: 0 })).toBe(5);
    expect(liveStreak({ last: '2026-12-09', today: T, streak: 5, freezes: 0 })).toBe(5);
    expect(liveStreak({ last: '2026-12-08', today: T, streak: 5, freezes: 1 })).toBe(5);
    expect(liveStreak({ last: '2026-12-08', today: T, streak: 5, freezes: 0 })).toBe(0);
    expect(liveStreak({ last: null, today: T, streak: 9, freezes: 2 })).toBe(0);
  });
});
