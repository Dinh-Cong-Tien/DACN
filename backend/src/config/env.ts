import dotenv from 'dotenv';
dotenv.config();

const required = (name: string, fallback?: string) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Thiếu biến môi trường ${name}`);
  return v;
};

export const env = {
  PORT: Number(process.env.PORT ?? 5000),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  DATABASE_URL: required('DATABASE_URL'),
  JWT_SECRET: required('JWT_SECRET'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '15m',
  REFRESH_TOKEN_DAYS: Number(process.env.REFRESH_TOKEN_DAYS ?? 30),
  // Link trong email đặt lại mật khẩu, sitemap. Trên Render (biến RENDER do Render tự đặt) chưa khai báo → địa chỉ frontend production
  FRONTEND_URL: process.env.FRONTEND_URL || (process.env.RENDER ? 'https://toeic-frontend-8ewz.onrender.com' : 'http://localhost:3000'),
  // Đăng nhập một chạm (OAuth2) — để trống thì nút tương ứng báo chưa cấu hình
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
  FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID ?? '',
  FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET ?? '',
  // Chấm sơ bộ Viết / Nói bằng Gemini — để trống key thì tính năng tự ẩn
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || (process.env.GEMINI_API_KEYS ?? '').split(',')[0]?.trim() || '',
  /** nhiều key (phân cách dấu phẩy) — hết hạn mức key này thì tự chuyển key kế tiếp */
  GEMINI_API_KEYS: [...new Set([process.env.GEMINI_API_KEY ?? '', ...(process.env.GEMINI_API_KEYS ?? '').split(',')].map((k) => k.trim()).filter(Boolean))],
  // gemini-2.5-* đã khoá với key tạo mới (404) → mặc định dòng 3.5
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
  /** số lần chấm AI tối đa mỗi học viên mỗi ngày (kiểm soát chi phí) */
  AI_DAILY_LIMIT: Number(process.env.AI_DAILY_LIMIT ?? 20),
  /** Số bài giáo viên cho AI chấm trước mỗi ngày (chấm hàng loạt) */
  AI_TEACHER_DAILY_LIMIT: Number(process.env.AI_TEACHER_DAILY_LIMIT ?? 100),
  // Kho file Backblaze B2 (giao thức chuẩn S3; bucket private, phát qua link ký tạm thời) — tên biến B2_* (hoặc S3_* cũ).
  // Để trống bucket thì lưu ổ đĩa backend/uploads
  /** vd https://s3.us-east-005.backblazeb2.com — để trống = Amazon S3 */
  S3_ENDPOINT: process.env.B2_ENDPOINT || process.env.S3_ENDPOINT || '',
  S3_BUCKET: process.env.B2_BUCKET || process.env.S3_BUCKET || '',
  S3_REGION: process.env.B2_REGION || process.env.S3_REGION || 'ap-southeast-1',
  S3_ACCESS_KEY_ID: process.env.B2_KEY_ID || process.env.S3_ACCESS_KEY_ID || '',
  S3_SECRET_ACCESS_KEY: process.env.B2_APPLICATION_KEY || process.env.S3_SECRET_ACCESS_KEY || '',
  // Gửi email (SMTP: Gmail app password / Brevo / SendGrid / Mailgun …) — để trống SMTP_HOST thì quên mật khẩu chuyển thành phiếu hỗ trợ.
  // SMTP_HOST=log: không gửi thật, ghi nội dung thư vào log (chạy thử ở máy)
  SMTP_HOST: process.env.SMTP_HOST ?? '',
  SMTP_PORT: Number(process.env.SMTP_PORT ?? 587),
  SMTP_USER: process.env.SMTP_USER ?? '',
  SMTP_PASS: process.env.SMTP_PASS ?? '',
  /** vd "OrbiLingo <no-reply@orbilingo.vn>" */
  MAIL_FROM: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  // Web Push nhắc lịch học (tạo bằng `npx web-push generate-vapid-keys`) — để trống thì chỉ còn thông báo trong app + nhắc trên app Android
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY ?? '',
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY ?? '',
  VAPID_SUBJECT: process.env.VAPID_SUBJECT || 'mailto:support@orbilingo.vn',
  /** nhắc trước giờ học bao nhiêu phút (giáo viên + học viên) */
  SESSION_REMINDER_MINUTES: Number(process.env.SESSION_REMINDER_MINUTES ?? 30),
  /** SESSION_REMINDERS=false để tắt job nhắc lịch học */
  SESSION_REMINDERS: process.env.SESSION_REMINDERS !== 'false',
};
