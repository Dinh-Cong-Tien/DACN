import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * SEO lúc build: thay __SITE_URL__ trong index.html (ảnh chia sẻ cần URL tuyệt đối) và sinh robots.txt
 * trỏ "Sitemap:" về backend (/api/v1/seo/sitemap.xml — sinh động từ bài blog, khoá học).
 * VITE_SITE_URL = địa chỉ frontend; VITE_API_BASE_URL (biến app dùng gọi API, xem shared/api/client.ts) tuyệt đối thì dùng làm host sitemap.
 */
function seo(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const site = (env.VITE_SITE_URL ?? '').replace(/\/+$/, '');
  // cùng quy tắc với shared/api/client.ts getBaseUrl(): thiếu đuôi /v1 thì tự thêm
  const raw = (env.VITE_API_BASE_URL || env.VITE_API_URL || '').replace(/\/+$/, '');
  const api = raw && !raw.endsWith('/v1') ? `${raw}/v1` : raw;
  const sitemap = /^https?:\/\//.test(api) ? `${api}/seo/sitemap.xml` : site ? `${site}${api || '/api/v1'}/seo/sitemap.xml` : '';
  return {
    name: 'orbi-seo',
    transformIndexHtml: (html) => html.replace(/__SITE_URL__/g, site),
    generateBundle() {
      const lines = ['User-agent: *', 'Allow: /', 'Disallow: /app', 'Disallow: /admin', 'Disallow: /teacher', 'Disallow: /head', 'Disallow: /auth', 'Disallow: /onboarding', ...(sitemap ? ['', `Sitemap: ${sitemap}`] : [])];
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: lines.join('\n') + '\n' });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), seo(mode)],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    // Cổng 3000 đang bận thì báo lỗi thay vì tự mở server thứ hai ở 3001
    strictPort: true,
    // Gọi API backend (Express, cổng 5000) qua cùng origin
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true, // WebSocket /api/ws (số liệu thời gian thực)
        xfwd: true,
        // Backend (cổng 5000) chưa chạy: trả 503 kèm thông báo rõ ràng thay cho 500 trống của proxy
        configure: (proxy) => {
          proxy.on('error', (_err, _req, res) => {
            const r = res as import('node:http').ServerResponse;
            if (r.headersSent || typeof r.writeHead !== 'function') return;
            r.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
            r.end(JSON.stringify({ error: { code: 'BACKEND_DOWN', message: 'Không kết nối được máy chủ. Hãy bật backend: cd backend && npx tsx watch src/app/server.ts' } }));
          });
        },
      },
    },
  },
}));
