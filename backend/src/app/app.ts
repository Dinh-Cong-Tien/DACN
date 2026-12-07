import path from 'node:path';
import express from 'express';
import { corsMiddleware } from '../config/cors';
import { securityMiddleware } from '../config/security';
import { appRouter } from './routes';
import { errorHandler } from '../middleware/error-handler';
import { notFoundHandler } from '../middleware/not-found';
import { globalRateLimit } from '../middleware/rate-limit';
import { mediaMirror } from '../middleware/media-mirror';
import { serveDir } from '../lib/storage';

export const app = express();

// Sau reverse proxy (Vite dev / Nginx) lấy IP thật từ X-Forwarded-For của proxy cục bộ
app.set('trust proxy', 'loopback');
app.disable('x-powered-by');

app.use(securityMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Audio / ảnh VSTEP tự lưu (scripts/mirror-vstep-media.ts) — nội dung công khai, hỗ trợ Range để tua audio
app.use('/api/v1/static/vstep', serveDir('vstep-media', 'public, max-age=2592000'));
app.use('/api', globalRateLimit);

// Link media VSTEP ngoài → file đã tự lưu (nếu có), không sửa DB dùng chung
app.use('/api', mediaMirror);
app.use('/api', appRouter);

app.use(notFoundHandler);
app.use(errorHandler);
