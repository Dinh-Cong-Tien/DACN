import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRealtime } from '@/shared/api/realtime';
import { ApiError } from '@/shared/api/client';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      // lỗi 4xx (không có quyền, không tồn tại) không thử lại — báo ngay
      retry: (n, e) => n < 1 && !(e instanceof ApiError && e.status >= 400 && e.status < 500),
    },
  },
});

/** Mở kết nối WebSocket một lần cho cả app (cập nhật số liệu theo thời gian thực vào cache) */
const Realtime: React.FC = () => {
  useRealtime();
  return null;
};

export const QueryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <Realtime />
      {children}
    </QueryClientProvider>
  );
};
