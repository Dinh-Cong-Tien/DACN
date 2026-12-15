import { RouteObject } from 'react-router-dom';
import { AuthGuard } from '../guards/AuthGuard';
import { RoleGuard } from '../guards/RoleGuard';
import { AdminLayout } from '@/layouts/admin/AdminLayout';
import { lazyPage } from './lazyPage';

// Trang tải theo nhu cầu (mỗi trang một chunk) — xem lazyPage.tsx
const AdminDashboardPage = lazyPage(() => import('@/roles/admin/pages/AdminDashboardPage'), 'AdminDashboardPage');
const AdminUsersPage = lazyPage(() => import('@/roles/admin/pages/AdminUsersPage'), 'AdminUsersPage');
const AdminSkillTagsPage = lazyPage(() => import('@/roles/admin/pages/AdminSkillTagsPage'), 'AdminSkillTagsPage');
const AdminCoursesPage = lazyPage(() => import('@/roles/admin/pages/AdminCoursesPage'), 'AdminCoursesPage');
const AdminQuestionsPage = lazyPage(() => import('@/roles/admin/pages/AdminQuestionsPage'), 'AdminQuestionsPage');
const AdminTestsPage = lazyPage(() => import('@/roles/admin/pages/AdminTestsPage'), 'AdminTestsPage');
const AdminBlogPage = lazyPage(() => import('@/roles/admin/pages/AdminBlogPage'), 'AdminBlogPage');
const AdminAnalyticsPage = lazyPage(() => import('@/roles/admin/pages/AdminAnalyticsPage'), 'AdminAnalyticsPage');
const AdminSystemPage = lazyPage(() => import('@/roles/admin/pages/AdminSystemPage'), 'AdminSystemPage');
const AdminAuditLogsPage = lazyPage(() => import('@/roles/admin/pages/AdminAuditLogsPage'), 'AdminAuditLogsPage');
const NotificationsPage = lazyPage(() => import('@/roles/common/NotificationsPage'), 'NotificationsPage');
const AdminSettingsPage = lazyPage(() => import('@/roles/admin/pages/AdminSettingsPage'), 'AdminSettingsPage');
const AccountSettingsPage = lazyPage(() => import('@/roles/common/AccountSettingsPage'), 'AccountSettingsPage');
const AdminLearningPage = lazyPage(() => import('@/roles/admin/pages/AdminLearningPage'), 'AdminLearningPage');
const AdminClassesPage = lazyPage(() => import('@/roles/admin/pages/AdminClassesPage'), 'AdminClassesPage');
const AdminSupportPage = lazyPage(() => import('@/roles/admin/pages/AdminSupportPage'), 'AdminSupportPage');
const AdminBillingPage = lazyPage(() => import('@/roles/admin/pages/AdminBillingPage'), 'AdminBillingPage');
const AdminBroadcastsPage = lazyPage(() => import('@/roles/admin/pages/AdminBroadcastsPage'), 'AdminBroadcastsPage');
const HeadSubjectsPage = lazyPage(() => import('@/roles/head/pages/HeadSubjectsPage'), 'HeadSubjectsPage');
const HeadTeachersPage = lazyPage(() => import('@/roles/head/pages/HeadTeachersPage'), 'HeadTeachersPage');
const HeadTeacherDetailPage = lazyPage(() => import('@/roles/head/pages/HeadTeacherDetailPage'), 'HeadTeacherDetailPage');
const HeadClassDetailPage = lazyPage(() => import('@/roles/head/pages/HeadClassDetailPage'), 'HeadClassDetailPage');
const HeadStudentsPage = lazyPage(() => import('@/roles/head/pages/HeadStudentsPage'), 'HeadStudentsPage');
const HeadStudentDetailPage = lazyPage(() => import('@/roles/head/pages/HeadStudentDetailPage'), 'HeadStudentDetailPage');
const HeadSchedulePage = lazyPage(() => import('@/roles/head/pages/HeadSchedulePage'), 'HeadSchedulePage');
const HeadAssignmentsPage = lazyPage(() => import('@/roles/head/pages/HeadAssignmentsPage'), 'HeadAssignmentsPage');
const HeadResultsPage = lazyPage(() => import('@/roles/head/pages/HeadResultsPage'), 'HeadResultsPage');
const HeadClassContentPage = lazyPage(() => import('@/roles/head/pages/HeadClassContentPage'), 'HeadClassContentPage');
const HeadApprovalsPage = lazyPage(() => import('@/roles/head/pages/HeadApprovalsPage'), 'HeadApprovalsPage');
const HeadGradingReviewPage = lazyPage(() => import('@/roles/head/pages/HeadGradingReviewPage'), 'HeadGradingReviewPage');
const HeadComplaintsPage = lazyPage(() => import('@/roles/head/pages/HeadComplaintsPage'), 'HeadComplaintsPage');
const HeadReportsPage = lazyPage(() => import('@/roles/head/pages/HeadReportsPage'), 'HeadReportsPage');
const HeadCoursesPage = lazyPage(() => import('@/roles/teacher/pages/TeacherCoursesPage'), 'HeadCoursesPage');

/** Khu Đào tạo của admin dùng lại các trang học vụ của Trưởng bộ môn (API /head, phạm vi = toàn hệ thống) */

export const adminRoutes: RouteObject[] = [
  {
    element: <AuthGuard />,
    children: [
      {
        element: <RoleGuard minRole="ADMIN" />,
        children: [
          {
            path: '/admin',
            element: <AdminLayout />,
            children: [
              { index: true, element: <AdminDashboardPage /> },
              { path: 'dashboard', element: <AdminDashboardPage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'skill-tags', element: <AdminSkillTagsPage /> },
              { path: 'courses', element: <AdminCoursesPage /> },
              { path: 'questions', element: <AdminQuestionsPage /> },
              { path: 'tests', element: <AdminTestsPage /> },
              { path: 'blog', element: <AdminBlogPage /> },
              { path: 'analytics', element: <AdminAnalyticsPage /> },
              { path: 'system', element: <AdminSystemPage /> },
              { path: 'audit-logs', element: <AdminAuditLogsPage /> },
              { path: 'settings', element: <AdminSettingsPage /> },
              { path: 'account', element: <AccountSettingsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'learning', element: <AdminLearningPage /> },
              { path: 'learning/:kind', element: <AdminLearningPage /> },
              { path: 'class-courses', element: <HeadCoursesPage /> },
              { path: 'classes', element: <AdminClassesPage /> },
              { path: 'classes/:id', element: <HeadClassDetailPage /> },
              { path: 'departments', element: <HeadSubjectsPage /> },
              { path: 'teachers', element: <HeadTeachersPage /> },
              { path: 'teachers/:id', element: <HeadTeacherDetailPage /> },
              { path: 'students', element: <HeadStudentsPage /> },
              { path: 'students/:id', element: <HeadStudentDetailPage /> },
              { path: 'schedule', element: <HeadSchedulePage /> },
              { path: 'assignments', element: <HeadAssignmentsPage /> },
              { path: 'results', element: <HeadResultsPage /> },
              { path: 'class-content', element: <HeadClassContentPage /> },
              { path: 'approvals', element: <HeadApprovalsPage /> },
              { path: 'grading-review', element: <HeadGradingReviewPage /> },
              { path: 'grading-review/:reviewId', element: <HeadGradingReviewPage /> },
              { path: 'complaints', element: <HeadComplaintsPage /> },
              { path: 'reports', element: <HeadReportsPage /> },
              { path: 'support', element: <AdminSupportPage /> },
              { path: 'billing', element: <AdminBillingPage /> },
              { path: 'broadcasts', element: <AdminBroadcastsPage /> },
            ],
          },
        ],
      },
    ],
  },
];
