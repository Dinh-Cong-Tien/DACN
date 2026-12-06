import { createBrowserRouter } from 'react-router-dom';
import { RouteError } from './RouteError';
import { publicRoutes } from './public.routes';
import { authRoutes } from './auth.routes';
import { onboardingRoutes } from './onboarding.routes';
import { studentRoutes } from './student.routes';
import { teacherRoutes } from './teacher.routes';
import { headRoutes } from './head.routes';
import { adminRoutes } from './admin.routes';

// Route gốc không đường dẫn: errorElement bắt lỗi render của mọi trang con (không trắng cả ứng dụng)
export const router = createBrowserRouter([
  { errorElement: <RouteError />, children: [...authRoutes, ...onboardingRoutes, ...studentRoutes, ...teacherRoutes, ...headRoutes, ...adminRoutes, ...publicRoutes] },
]);
