import { Navigate, RouteObject } from 'react-router-dom';
import { AuthGuard } from '../guards/AuthGuard';
import { RoleGuard } from '../guards/RoleGuard';
import { TeacherLayout } from '@/layouts/teacher/TeacherLayout';
import { lazyPage } from './lazyPage';

// Trang tải theo nhu cầu (mỗi trang một chunk) — xem lazyPage.tsx
const TeacherDashboardPage = lazyPage(() => import('@/roles/teacher/pages/TeacherDashboardPage'), 'TeacherDashboardPage');
const TeacherClassesPage = lazyPage(() => import('@/roles/teacher/pages/TeacherClassesPage'), 'TeacherClassesPage');
const TeacherCoursesPage = lazyPage(() => import('@/roles/teacher/pages/TeacherCoursesPage'), 'TeacherCoursesPage');
const TeacherClassDetailPage = lazyPage(() => import('@/roles/teacher/pages/TeacherClassDetailPage'), 'TeacherClassDetailPage');
const TeacherAssignmentsPage = lazyPage(() => import('@/roles/teacher/pages/TeacherAssignmentsPage'), 'TeacherAssignmentsPage');
const TeacherGradingPage = lazyPage(() => import('@/roles/teacher/pages/TeacherGradingPage'), 'TeacherGradingPage');
const TeacherLibraryPage = lazyPage(() => import('@/roles/teacher/pages/TeacherLibraryPage'), 'TeacherLibraryPage');
const TeacherSchedulePage = lazyPage(() => import('@/roles/teacher/pages/TeacherSchedulePage'), 'TeacherSchedulePage');
const TeacherAttendancePage = lazyPage(() => import('@/roles/teacher/pages/TeacherAttendancePage'), 'TeacherAttendancePage');
const TeacherGradebookPage = lazyPage(() => import('@/roles/teacher/pages/TeacherGradebookPage'), 'TeacherGradebookPage');
const TeacherStudentsPage = lazyPage(() => import('@/roles/teacher/pages/TeacherStudentsPage'), 'TeacherStudentsPage');
const TeacherMaterialsPage = lazyPage(() => import('@/roles/teacher/pages/TeacherMaterialsPage'), 'TeacherMaterialsPage');
const TeacherAnalyticsPage = lazyPage(() => import('@/roles/teacher/pages/TeacherAnalyticsPage'), 'TeacherAnalyticsPage');
const TeacherAuthoringPage = lazyPage(() => import('@/roles/teacher/pages/TeacherAuthoringPage'), 'TeacherAuthoringPage');
const TeacherQuestionBankPage = lazyPage(() => import('@/roles/teacher/pages/TeacherQuestionBankPage'), 'TeacherQuestionBankPage');
const NotificationsPage = lazyPage(() => import('@/roles/common/NotificationsPage'), 'NotificationsPage');
const AccountSettingsPage = lazyPage(() => import('@/roles/common/AccountSettingsPage'), 'AccountSettingsPage');

export const teacherRoutes: RouteObject[] = [
  {
    element: <AuthGuard />,
    children: [
      {
        element: <RoleGuard minRole="TEACHER" />,
        children: [
          {
            path: '/teacher',
            element: <TeacherLayout />,
            children: [
              { index: true, element: <TeacherDashboardPage /> },
              { path: 'dashboard', element: <TeacherDashboardPage /> },
              { path: 'classes', element: <TeacherClassesPage /> },
              { path: 'classes/:id', element: <TeacherClassDetailPage /> },
              { path: 'assignments', element: <TeacherAssignmentsPage /> },
              { path: 'grading', element: <TeacherGradingPage /> },
              { path: 'grading/:submissionId', element: <TeacherGradingPage /> },
              { path: 'library', element: <Navigate to="/teacher/library/courses" replace /> },
              { path: 'library/:kind', element: <TeacherLibraryPage /> },
              { path: 'authoring', element: <TeacherAuthoringPage /> },
              { path: 'question-bank', element: <TeacherQuestionBankPage /> },
              { path: 'schedule', element: <TeacherSchedulePage /> },
              { path: 'attendance', element: <TeacherAttendancePage /> },
              { path: 'attendance/:sessionId', element: <TeacherAttendancePage /> },
              { path: 'gradebook', element: <TeacherGradebookPage /> },
              { path: 'students', element: <TeacherStudentsPage /> },
              { path: 'courses', element: <TeacherCoursesPage /> },
              { path: 'materials', element: <TeacherMaterialsPage /> },
              { path: 'analytics', element: <TeacherAnalyticsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'settings', element: <AccountSettingsPage /> },
            ],
          },
        ],
      },
    ],
  },
];
