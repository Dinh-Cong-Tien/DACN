/**
 * Danh sách vận hành tăng theo thời gian (ticket, kiểm định, thông báo, tài liệu…): giữ nguyên hợp đồng mảng của frontend,
 * nhưng việc ĐANG MỞ luôn trả đủ, việc đã xong chỉ trả LIST_CAP bản mới nhất (trước đây trả toàn bộ lịch sử mỗi lần mở trang).
 */
export const LIST_CAP = 200;

/** Ghép mục đang mở (đủ) + mục đã xong gần nhất (giới hạn), giữ thứ tự theo `key` giảm dần */
export async function openPlusRecent<T>(open: () => Promise<T[]>, done: (take: number) => Promise<T[]>, key: (r: T) => Date, cap = LIST_CAP) {
  const [a, b] = await Promise.all([open(), done(cap)]);
  return [...a, ...b].sort((x, y) => key(y).getTime() - key(x).getTime());
}
