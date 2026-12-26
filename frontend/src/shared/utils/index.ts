import { typedAnswerMatches } from '@toeic-vstep/shared';
import type { AssignmentTarget, ExamSetup } from '@/shared/types';
import { appLocale } from '@/shared/i18n';

export function cn(...classes: Array<string | false | null | undefined | 0>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat(appLocale()).format(n);
}

/** Số tiền VND gọn: "199.000đ" (Tiếng Việt) / "199,000 VND" (English) */
export function formatVnd(n: number): string {
  const v = n.toLocaleString(appLocale());
  return appLocale() === 'vi-VN' ? `${v}đ` : `${v} VND`;
}

export function formatCurrency(n: number): string {
  if (n === 0) return 'Miễn phí';
  return new Intl.NumberFormat(appLocale(), { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(n);
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(appLocale(), opts).format(d);
}

export function formatDateTime(iso: string): string {
  return formatDate(iso, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'Chưa hoạt động';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} ngày trước`;
  return formatDate(iso);
}

export function formatDuration(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m`;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function formatClock(totalSec: number): string {
  const t = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const mm = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return h ? `${h}:${mm}` : mm;
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function percent(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

/** Hôm nay (YYYY-MM-DD) theo giờ máy người dùng — không dùng toISOString() (UTC: 00:00–07:00 giờ VN ra ngày hôm qua) */
export function localYmd(d = new Date()): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Số ngày từ hôm nay (theo lịch) tới ngày YYYY-MM-DD — khớp cách máy chủ tính "còn N ngày" */
export function daysUntil(ymd: string): number {
  return Math.round((Date.parse(`${ymd.slice(0, 10)}T00:00:00Z`) - Date.parse(`${localYmd()}T00:00:00Z`)) / 86_400_000);
}

export function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function getCorrectKey(q: { correctAnswer: { key: string } | string | string[] }): string {
  const c = q.correctAnswer;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c[0] ?? '';
  return c.key;
}

/** Đáp án học viên có đúng không: câu tự gõ (FILL_IN_BLANK) khớp một trong các đáp án chấp nhận ("a | b"), câu trắc nghiệm so khoá */
export function isAnswerCorrect(q: { type?: string; correctAnswer: { key: string } | string | string[] }, given: string | undefined | null): boolean {
  if (!given) return false;
  if (q.type === 'FILL_IN_BLANK') return typedAnswerMatches(given, Array.isArray(q.correctAnswer) ? q.correctAnswer : getCorrectKey(q));
  return given === getCorrectKey(q);
}

export const ROLE_LABEL: Record<string, string> = {
  GUEST: 'Khách',
  STUDENT: 'Học viên',
  TEACHER: 'Giáo viên',
  HEAD_TEACHER: 'Trưởng bộ môn',
  ADMIN: 'Quản trị viên',
};

export const ROLE_HOME: Record<string, string> = {
  STUDENT: '/',
  TEACHER: '/teacher/dashboard',
  HEAD_TEACHER: '/head/dashboard',
  ADMIN: '/admin/dashboard',
  GUEST: '/',
};

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** ExamSetup → query phòng thi: ?parts=PART_1,PART_5&time=20 (time=none: không giới hạn). Full test không cần query */
export function examSetupQuery(s: ExamSetup): string {
  return s.mode === 'FULL' ? '' : `?parts=${s.parts.join(',')}&time=${s.minutes ?? 'none'}`;
}

/** Link học viên bấm để làm bài được giao: phòng thi (đúng Part + thời gian giáo viên đặt), bài giảng, đề Viết / Nói */
/** Nhãn loại bài theo nội dung (Luyện dịch / Flashcard buổi lưu bằng loại GRAMMAR / VOCAB) */
export const assignmentKindLabel = (type: string, target: { kind?: string } | null | undefined, labels: Record<string, string>) =>
  target?.kind === 'TRANSLATION' ? 'Luyện dịch' : target?.kind === 'FLASHCARD' ? 'Flashcard buổi học' : labels[type] ?? type;

export function assignmentHref(t: AssignmentTarget): string {
  switch (t.kind) {
    case 'EXAM':
      return `/app/exam/${t.testId}${examSetupQuery(t.setup)}`;
    case 'LESSON':
      return `/app/courses/${t.courseId}/lessons/${t.lessonIds[0]}`;
    case 'GRAMMAR':
      return `/app/grammar/${t.slug}`;
    case 'VOCAB':
      return `/app/vocabulary/flashcards/${t.topicId}`;
    case 'WRITING':
      return `/app/writing?task=${t.taskId}`;
    case 'SPEAKING':
      return `/app/speaking?part=${t.partId}`;
    case 'DICTATION':
      return `/app/dictation?passage=${t.passageId}`;
    case 'TRANSLATION':
      return `/app/translation/${t.lessonId}`;
    case 'FLASHCARD':
      return `/app/courses/${t.courseId}/buoi/${t.sessionNo}/flashcard`;
  }
}

/** Đọc lại ExamSetup từ query; không có Part hợp lệ = full test */
export function parseExamSetup(search: string, allParts: string[], fullMinutes: number): ExamSetup {
  const q = new URLSearchParams(search);
  const parts = (q.get('parts') ?? '').split(',').filter((p) => allParts.includes(p));
  if (!parts.length) return { mode: 'FULL', parts: allParts, minutes: fullMinutes };
  const t = q.get('time');
  return { mode: 'PRACTICE', parts, minutes: t === 'none' ? null : Math.max(1, Number(t) || fullMinutes) };
}

/**
 * Đường dẫn khu quản lý học vụ dùng chung giữa Trưởng bộ môn (/head) và Quản trị (/admin):
 * các trang giám sát học vụ được admin dùng lại, link nội bộ phải ở lại đúng khu vực đang đứng.
 */
export const staffPath = (p: string) => (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin') ? '/admin' : '/head') + p;

/** Ngày hôm nay theo giờ máy, dạng YYYY-MM-DD */
export const localIsoDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Trạng thái hiển thị của buổi học: buổi chưa đánh dấu đã dạy nhưng ngày đã qua → "Chưa cập nhật"
 * (không ghi "Sắp dạy" cho buổi trong quá khứ).
 */
export function sessionState(s: { date: string; status: 'DONE' | 'UPCOMING' | 'CANCELLED' }): { label: string; tone: 'green' | 'gray' | 'blue' | 'amber' } {
  if (s.status === 'DONE') return { label: 'Đã dạy', tone: 'green' };
  if (s.status === 'CANCELLED') return { label: 'Nghỉ', tone: 'gray' };
  return s.date < localIsoDate() ? { label: 'Chưa cập nhật', tone: 'amber' } : { label: 'Sắp dạy', tone: 'blue' };
}

/** Chặng của khoá trọn gói: part_title "Chặng 3 · Part 1–2 · Mô tả tranh…" → { no: 3, name: "Part 1–2 · Mô tả tranh…" } */
export const stageOf = (part?: string | null) => {
  const m = /^Chặng (\d+) · (.+)$/.exec(part ?? '');
  return m ? { no: Number(m[1]), name: m[2] } : null;
};

/** Máy nên giảm hiệu ứng: màn nhỏ / cảm ứng, bật tiết kiệm dữ liệu, hoặc cấu hình yếu (≤ 4 nhân, ≤ 4 GB RAM) */
export function isLowPowerDevice(): boolean {
  if (typeof window === 'undefined') return true;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (window.matchMedia?.('(max-width: 1023px), (pointer: coarse)').matches) return true;
  if (nav.connection?.saveData) return true;
  if ((nav.hardwareConcurrency ?? 8) <= 4) return true;
  if ((nav.deviceMemory ?? 8) <= 4) return true;
  return false;
}

/**
 * Phòng học của lớp — các lớp học online: ô "phòng" lưu link phòng học (Google Meet / Zoom / Teams).
 * Link → { label: "Google Meet", href }; chữ bắt đầu "Online…" giữ nguyên; dữ liệu cũ kiểu "Phòng 401" / trống → "Online".
 */
export const roomInfo = (room?: string | null): { label: string; href?: string } => {
  const r = room?.trim() ?? '';
  if (/^https?:\/\//i.test(r)) {
    const host = (() => {
      try {
        return new URL(r).hostname.replace(/^www\./, '');
      } catch {
        return '';
      }
    })();
    const app = /meet\.google\./.test(host) ? 'Google Meet' : /zoom\./.test(host) ? 'Zoom' : /teams\.(microsoft|live)\./.test(host) ? 'Microsoft Teams' : host || 'Phòng học online';
    return { label: app, href: r };
  }
  return { label: /^online/i.test(r) ? r : 'Online' };
};
/** Nhãn ngắn cho dòng thông tin lớp: "Online · Google Meet" */
export const roomText = (room?: string | null) => {
  const { label, href } = roomInfo(room);
  return href ? `Online · ${label}` : label;
};
