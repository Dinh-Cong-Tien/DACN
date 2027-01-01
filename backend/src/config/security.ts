import helmet from 'helmet';

// CORP mặc định của helmet là same-origin → trình duyệt chặn <img>/<audio> nhúng media backend từ domain khác
// (web toeic-frontend-*.onrender.com, app Android https://localhost) — lỗi ERR_BLOCKED_BY_RESPONSE.NotSameOrigin.
// Cho phép cross-origin: quyền ĐỌC dữ liệu API vẫn do CORS kiểm soát (config/cors.ts).
export const securityMiddleware = helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } });
