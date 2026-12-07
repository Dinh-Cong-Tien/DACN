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
  FRONTEND_URL: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  // Đăng nhập một chạm (OAuth2) — để trống thì nút tương ứng báo chưa cấu hình
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
  FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID ?? '',
  FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET ?? '',
  // Chấm sơ bộ Viết / Nói bằng Gemini — để trống key thì tính năng tự ẩn
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? '',
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  /** số lần chấm AI tối đa mỗi học viên mỗi ngày (kiểm soát chi phí) */
  AI_DAILY_LIMIT: Number(process.env.AI_DAILY_LIMIT ?? 20),
  /** Số bài giáo viên cho AI chấm trước mỗi ngày (chấm hàng loạt) */
  AI_TEACHER_DAILY_LIMIT: Number(process.env.AI_TEACHER_DAILY_LIMIT ?? 100),
  // Lưu file tải lên trên kho chuẩn S3 (AWS S3 / Backblaze B2 / R2…; bucket private, phát qua link ký tạm thời) — để trống S3_BUCKET thì lưu ổ đĩa backend/uploads
  /** Địa chỉ máy chủ S3 khác AWS, vd Backblaze B2: https://s3.us-west-004.backblazeb2.com — để trống = AWS */
  S3_ENDPOINT: process.env.S3_ENDPOINT ?? '',
  S3_BUCKET: process.env.S3_BUCKET ?? '',
  S3_REGION: process.env.S3_REGION || 'ap-southeast-1',
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID ?? '',
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY ?? '',
};
