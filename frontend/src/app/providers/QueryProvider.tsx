import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRealtime } from '@/shared/api/realtime';
import { ApiError } from '@/shared/api/client';
import { useSiteConfig } from '@/shared/api/cms';
import { setSiteName } from '@/shared/hooks';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      // lỗi 4xx (không có quyền, không tồn tại) và đang bảo trì (503 MAINTENANCE) không thử lại — báo ngay
      retry: (n, e) => n < 1 && !(e instanceof ApiError && ((e.status >= 400 && e.status < 500) || e.code === 'MAINTENANCE')),
    },
  },
});

/** Mở kết nối WebSocket một lần cho cả app (cập nhật số liệu theo thời gian thực vào cache) */
const Realtime: React.FC = () => {
  useRealtime();
  return null;
};

/** Cấu hình công khai: tên hệ thống lên tiêu đề tab + dải báo bảo trì */
const SiteConfigSync: React.FC = () => {
  const cfg = useSiteConfig();
  useEffect(() => setSiteName(cfg.siteName), [cfg.siteName]);
  if (!cfg.maintenance) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[100] bg-amber-500 px-4 py-1.5 text-center text-xs font-bold text-slate-900 shadow">
      Hệ thống đang bảo trì — một số chức năng tạm ngừng, vui lòng quay lại sau ít phút.
    </div>
  );
};

export const QueryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <Realtime />
      <SiteConfigSync />
      {children}
    </QueryClientProvider>
  );
};
