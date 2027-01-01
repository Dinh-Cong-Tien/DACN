import path from 'node:path';
import { seoRouter } from '../modules/seo/seo.routes';
import express from 'express';
import { corsMiddleware } from '../config/cors';
import { securityMiddleware } from '../config/security';
import { appRouter } from './routes';
import { errorHandler } from '../middleware/error-handler';
import { notFoundHandler } from '../middleware/not-found';
import { globalRateLimit } from '../middleware/rate-limit';
import { mediaMirror, originalMediaOf } from '../middleware/media-mirror';
import { serveDir } from '../lib/storage';
import { trackActivity } from '../lib/idle-gate';
import { maintenanceGate } from '../core/auth';

export const app = express();

// IP thật của người dùng (rate limit theo IP, IP phiên đăng nhập, nhật ký): tin X-Forwarded-For do PROXY CỦA HẠ TẦNG gắn vào.
//  - máy dev: Vite / Nginx cục bộ → chỉ loopback
//  - Render (biến RENDER do Render đặt): load balancer nằm trong mạng nội bộ 10.x → tin thêm dải nội bộ (uniquelocal).
//    Trước đây chỉ tin loopback nên req.ip luôn là IP load balancer → MỌI người dùng chung 1 hạn mức
//    (60 lượt đăng nhập / 5 phút, 8 lượt vào lớp / 10 phút… cho cả hệ thống).
//  Ghi đè bằng TRUST_PROXY (vd "1", "true", "loopback, uniquelocal") nếu hạ tầng khác.
const trustProxy = process.env.TRUST_PROXY ?? (process.env.RENDER ? 'loopback, uniquelocal' : 'loopback');
app.set('trust proxy', trustProxy === 'true' ? true : /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
app.disable('x-powered-by');

app.use(securityMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Audio / ảnh VSTEP tự lưu (scripts/mirror-vstep-media.ts) — nội dung công khai, hỗ trợ Range để tua audio
app.use('/api/v1/static/vstep', serveDir('vstep-media', 'public, max-age=2592000', originalMediaOf));
// Phát âm từ vựng (scripts tạo mp3 → B2): /api/v1/static/vocab/<wordId>.mp3
app.use('/api/v1/static/vocab', serveDir('vocab-media', 'public, max-age=2592000'));
// Bản sao lưu audio Listening (gốc ở Supabase bên thứ ba — scripts/mirror-external-audio.ts); dùng khi link gốc hỏng
app.use('/api/v1/static/listening', serveDir('listening-media', 'public, max-age=2592000'));
// Ảnh minh hoạ từ vựng tự tạo (emoji Twemoji trên nền màu — scripts/illustrate-missing-words.ts) cho từ không có ảnh chụp
app.use('/api/v1/static/dict-art', serveDir('dict-art', 'public, max-age=31536000, immutable'));
// sitemap công khai — trước rate limit / chế độ bảo trì (bot tìm kiếm vẫn đọc được)
app.use('/api/v1/seo', seoRouter);
// Ghi nhận người dùng đang hoạt động (tác vụ nền + kết nối CSDL chỉ chạy khi có người dùng) — không tính /health, media tĩnh
app.use('/api', (req, res, next) => (req.path === '/health' ? next() : trackActivity(req, res, next)));
app.use('/api', globalRateLimit);
// Chế độ bảo trì: chỉ admin dùng API (static media vẫn phục vụ)
app.use('/api', (req, res, next) => (req.path === '/health' ? next() : maintenanceGate(req, res, next)));

// Link media VSTEP ngoài → file đã tự lưu (nếu có), không sửa DB dùng chung
app.use('/api', mediaMirror);
app.use('/api', appRouter);

app.use(notFoundHandler);
app.use(errorHandler);
