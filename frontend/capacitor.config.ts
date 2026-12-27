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
  plugins: {
    // nhắc lịch học/dạy đặt sẵn trên máy (báo cả khi tắt app / mất mạng)
    LocalNotifications: { smallIcon: 'ic_stat_orbi', iconColor: '#0F8A6C' },
  },
};

export default config;
