import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logger } from '../lib/logger';
import { HttpError } from '../core/http';

/** Tên trường hiển thị trong thông báo lỗi */
const FIELD_VI: Record<string, string> = {
  fullName: 'Họ tên', full_name: 'Họ tên', email: 'Email', password: 'Mật khẩu', phone: 'Số điện thoại', name: 'Tên', code: 'Mã', title: 'Tiêu đề',
  slug: 'Đường dẫn (slug)', stem: 'Nội dung câu hỏi', options: 'Các lựa chọn', minutesPerDay: 'Số phút mỗi ngày', targetDate: 'Ngày thi', dueAt: 'Hạn nộp',
};

/** Định dạng lỗi thống nhất: `{ error: { code, message, details? } }`. */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({ field: e.path.join('.'), message: e.message }));
    // Lỗi tự viết (tiếng Việt) → hiện thẳng; lỗi mặc định của zod (tiếng Anh) → nêu tên trường sai thay vì câu chung chung
    const vi = details.find((d) => /[^\u0000-\u007f]/.test(d.message));
    const fields = [...new Set(details.map((d) => FIELD_VI[d.field.split('.').pop() ?? ''] ?? d.field).filter(Boolean))];
    const message = vi?.message ?? (fields.length ? `Dữ liệu không hợp lệ: ${fields.slice(0, 3).join(', ')}` : 'Dữ liệu không hợp lệ');
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message, details } });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = ([] as string[]).concat((err.meta?.target as string[] | string | undefined) ?? []).map((t) => FIELD_VI[t] ?? t);
      return res.status(409).json({ error: { code: 'DUPLICATE', message: target.length ? `${target.join(', ')} đã tồn tại` : 'Dữ liệu đã tồn tại', details: err.meta } });
    }
    if (err.code === 'P2025') return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' } });
    if (err.code === 'P2003') return res.status(409).json({ error: { code: 'IN_USE', message: 'Dữ liệu đang được tham chiếu, không thể xoá' } });
  }
  // Lỗi có sẵn mã 4xx (express.static không thấy tệp → 404, body quá lớn → 413…)
  const status = (err as { status?: unknown; statusCode?: unknown })?.status ?? (err as { statusCode?: unknown })?.statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    const code = status === 404 ? 'NOT_FOUND' : status === 413 ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST';
    const message = status === 404 ? 'Không tìm thấy tệp' : status === 413 ? 'Tệp quá lớn' : 'Yêu cầu không hợp lệ';
    return res.status(status).json({ error: { code, message } });
  }
  const msg = err instanceof Error ? err.message : String(err);
  // id trên URL/body không phải UUID hợp lệ (Prisma P2023 / validation, PostgreSQL 22P02) → coi như không tồn tại, không trả 500
  if (/Error creating UUID|invalid character: expected an optional prefix of `urn:uuid:`|invalid input syntax for type uuid|P2023|22P02/.test(msg)) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' } });
  }
  // Vi phạm CHECK / trigger trong PostgreSQL (mã 23514)
  if (/23514|check_violation/.test(msg)) return res.status(400).json({ error: { code: 'CONSTRAINT', message: msg.split('\n').pop() } });

  logger.error({ err, path: req.path }, 'Unhandled error');
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: process.env.NODE_ENV === 'production' ? 'Lỗi máy chủ' : msg } });
}
