import { Navigate, RouteObject } from 'react-router-dom';
import { AuthGuard } from '../guards/AuthGuard';
import { RoleGuard } from '../guards/RoleGuard';
import { HeadTeacherLayout } from '@/layouts/head/HeadTeacherLayout';
import { lazyPage } from './lazyPage';

// Trang tải theo nhu cầu (mỗi trang một chunk) — xem lazyPage.tsx
const HeadDashboardPage = lazyPage(() => import('@/roles/head/pages/HeadDashboardPage'), 'HeadDashboardPage');
const HeadSubjectsPage = lazyPage(() => import('@/roles/head/pages/HeadSubjectsPage'), 'HeadSubjectsPage');
const HeadQuestionBankPage = lazyPage(() => import('@/roles/head/pages/HeadQuestionBankPage'), 'HeadQuestionBankPage');
const HeadTeachersPage = lazyPage(() => import('@/roles/head/pages/HeadTeachersPage'), 'HeadTeachersPage');
const HeadTeacherDetailPage = lazyPage(() => import('@/roles/head/pages/HeadTeacherDetailPage'), 'HeadTeacherDetailPage');
const HeadClassesPage = lazyPage(() => import('@/roles/head/pages/HeadClassesPage'), 'HeadClassesPage');
const HeadClassDetailPage = lazyPage(() => import('@/roles/head/pages/HeadClassDetailPage'), 'HeadClassDetailPage');
const HeadStudentsPage = lazyPage(() => import('@/roles/head/pages/HeadStudentsPage'), 'HeadStudentsPage');
const HeadSchedulePage = lazyPage(() => import('@/roles/head/pages/HeadSchedulePage'), 'HeadSchedulePage');
const HeadGradingReviewPage = lazyPage(() => import('@/roles/head/pages/HeadGradingReviewPage'), 'HeadGradingReviewPage');
const HeadLibraryPage = lazyPage(() => import('@/roles/head/pages/HeadLibraryPage'), 'HeadLibraryPage');
const HeadApprovalsPage = lazyPage(() => import('@/roles/head/pages/HeadApprovalsPage'), 'HeadApprovalsPage');
const HeadReportsPage = lazyPage(() => import('@/roles/head/pages/HeadReportsPage'), 'HeadReportsPage');
const HeadComplaintsPage = lazyPage(() => import('@/roles/head/pages/HeadComplaintsPage'), 'HeadComplaintsPage');
const HeadAssignmentsPage = lazyPage(() => import('@/roles/head/pages/HeadAssignmentsPage'), 'HeadAssignmentsPage');
const HeadResultsPage = lazyPage(() => import('@/roles/head/pages/HeadResultsPage'), 'HeadResultsPage');
const HeadClassContentPage = lazyPage(() => import('@/roles/head/pages/HeadClassContentPage'), 'HeadClassContentPage');
const HeadStudentDetailPage = lazyPage(() => import('@/roles/head/pages/HeadStudentDetailPage'), 'HeadStudentDetailPage');
const NotificationsPage = lazyPage(() => import('@/roles/common/NotificationsPage'), 'NotificationsPage');
const AccountSettingsPage = lazyPage(() => import('@/roles/common/AccountSettingsPage'), 'AccountSettingsPage');
const HeadCoursesPage = lazyPage(() => import('@/roles/teacher/pages/TeacherCoursesPage'), 'HeadCoursesPage');

export const headRoutes: RouteObject[] = [
  {
    element: <AuthGuard />,
    children: [
      {
        element: <RoleGuard minRole="HEAD_TEACHER" />,
        children: [
          {
            path: '/head',
            element: <HeadTeacherLayout />,
            children: [
              { index: true, element: <HeadDashboardPage /> },
              { path: 'dashboard', element: <HeadDashboardPage /> },
              { path: 'subjects', element: <HeadSubjectsPage /> },
              { path: 'question-bank', element: <HeadQuestionBankPage /> },
              { path: 'teachers', element: <HeadTeachersPage /> },
              { path: 'teachers/:id', element: <HeadTeacherDetailPage /> },
              { path: 'courses', element: <HeadCoursesPage /> },
              { path: 'classes', element: <HeadClassesPage /> },
              { path: 'classes/:id', element: <HeadClassDetailPage /> },
              { path: 'students', element: <HeadStudentsPage /> },
              { path: 'students/:id', element: <HeadStudentDetailPage /> },
              { path: 'assignments', element: <HeadAssignmentsPage /> },
              { path: 'results', element: <HeadResultsPage /> },
              { path: 'class-content', element: <HeadClassContentPage /> },
              { path: 'schedule', element: <HeadSchedulePage /> },
              { path: 'grading-review', element: <HeadGradingReviewPage /> },
              { path: 'grading-review/:reviewId', element: <HeadGradingReviewPage /> },
              { path: 'library', element: <Navigate to="/head/library/courses" replace /> },
              { path: 'library/:kind', element: <HeadLibraryPage /> },
              { path: 'approvals', element: <HeadApprovalsPage /> },
              { path: 'reports', element: <HeadReportsPage /> },
              { path: 'complaints', element: <HeadComplaintsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'settings', element: <AccountSettingsPage /> },
            ],
          },
        ],
      },
    ],
  },
];
