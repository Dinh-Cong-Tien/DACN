import React, { useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/shared/stores/authStore';
import { ROLE_HOME } from '@/shared/utils';

/**
 * Chặn người đã đăng nhập vào trang auth → chuyển về dashboard theo role.
 * Chỉ áp dụng khi đã đăng nhập sẵn lúc vào trang; nếu vừa đăng nhập/đăng ký ngay tại đây
 * thì để trang tự điều hướng (?next=, state.from, /onboarding/goal) thay vì bị guard đè.
 */
export const GuestGuard: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const isAuth = useAuthStore((s) => s.isAuthenticated());
  const enteredAsGuest = useRef(!isAuth);
  const { pathname } = useLocation();
  // Trang đặt mật khẩu mới dành cho người ĐÃ đăng nhập (mật khẩu tạm) — không đẩy về trang chủ (RoleGuard lại đẩy về đây → lặp vô hạn)
  if (pathname.startsWith('/auth/reset-password')) return <Outlet />;
  if (isAuth && user?.mustChangePassword) return <Navigate to="/auth/reset-password" replace />;
  if (isAuth && user && !enteredAsGuest.current) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return <Outlet />;
};
