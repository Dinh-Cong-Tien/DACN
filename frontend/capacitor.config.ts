import type { CapacitorConfig } from '@capacitor/cli';

/**
 * App Android/iOS bọc bản build Vite (dist). API trỏ tới backend qua VITE_API_BASE_URL trong .env.mobile
 * (build bằng `pnpm build:mobile`), vì trong app không có Vite proxy /api.
 */
const config: CapacitorConfig = {
  appId: 'vn.orbilingo.app',
  appName: 'OrbiLingo',
  webDir: 'dist',
  android: {
    // Trang chạy ở https://localhost → cookie/localStorage/getUserMedia hoạt động như web thật
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
