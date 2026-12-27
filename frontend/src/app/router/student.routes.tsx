import { Navigate, RouteObject } from 'react-router-dom';
import { AuthGuard } from '../guards/AuthGuard';
import { RoleGuard } from '../guards/RoleGuard';
import { StudentLayout } from '@/layouts/student/StudentLayout';
import { lazyPage } from './lazyPage';

// Trang tải theo nhu cầu (mỗi trang một chunk) — xem lazyPage.tsx
const StudentLearningPathPage = lazyPage(() => import('@/roles/student/pages/StudentLearningPathPage'), 'StudentLearningPathPage');
const StudentLessonPage = lazyPage(() => import('@/roles/student/pages/StudentLessonPage'), 'StudentLessonPage');
const StudentShadowingPage = lazyPage(() => import('@/roles/student/pages/StudentShadowingPage'), 'StudentShadowingPage');
const StudentShadowingPlayerPage = lazyPage(() => import('@/roles/student/pages/StudentShadowingPlayerPage'), 'StudentShadowingPlayerPage');
const StudentPracticePage = lazyPage(() => import('@/roles/student/pages/StudentPracticePage'), 'StudentPracticePage');
const StudentPracticeSessionPage = lazyPage(() => import('@/roles/student/pages/StudentPracticeSessionPage'), 'StudentPracticeSessionPage');
const StudentMockTestsPage = lazyPage(() => import('@/roles/student/pages/StudentMockTestsPage'), 'StudentMockTestsPage');
const StudentMockTestDetailPage = lazyPage(() => import('@/roles/student/pages/StudentMockTestDetailPage'), 'StudentMockTestDetailPage');
const StudentExamPage = lazyPage(() => import('@/roles/student/pages/StudentExamPage'), 'StudentExamPage');
const StudentExamResultPage = lazyPage(() => import('@/roles/student/pages/StudentExamResultPage'), 'StudentExamResultPage');
const StudentMistakesPage = lazyPage(() => import('@/roles/student/pages/StudentMistakesPage'), 'StudentMistakesPage');
const StudentReviewPage = lazyPage(() => import('@/roles/student/pages/StudentReviewPage'), 'StudentReviewPage');
const StudentDrillsPage = lazyPage(() => import('@/roles/student/pages/StudentDrillsPage'), 'StudentDrillsPage');
const StudentDictationPage = lazyPage(() => import('@/roles/student/pages/StudentDictationPage'), 'StudentDictationPage');
const StudentVocabularyPage = lazyPage(() => import('@/roles/student/pages/StudentVocabularyPage'), 'StudentVocabularyPage');
const StudentFlashcardPage = lazyPage(() => import('@/roles/student/pages/StudentFlashcardPage'), 'StudentFlashcardPage');
const StudentGrammarPage = lazyPage(() => import('@/roles/student/pages/StudentGrammarPage'), 'StudentGrammarPage');
const StudentWritingPage = lazyPage(() => import('@/roles/student/pages/StudentWritingPage'), 'StudentWritingPage');
const StudentSpeakingPage = lazyPage(() => import('@/roles/student/pages/StudentSpeakingPage'), 'StudentSpeakingPage');
const StudentProgressPage = lazyPage(() => import('@/roles/student/pages/StudentProgressPage'), 'StudentProgressPage');
const StudentAchievementsPage = lazyPage(() => import('@/roles/student/pages/StudentAchievementsPage'), 'StudentAchievementsPage');
const StudentLeaderboardPage = lazyPage(() => import('@/roles/student/pages/StudentLeaderboardPage'), 'StudentLeaderboardPage');
const StudentBookmarksPage = lazyPage(() => import('@/roles/student/pages/StudentBookmarksPage'), 'StudentBookmarksPage');
const StudentSavedWordsPage = lazyPage(() => import('@/roles/student/pages/StudentSavedWordsPage'), 'StudentSavedWordsPage');
const StudentProfilePage = lazyPage(() => import('@/roles/student/pages/StudentProfilePage'), 'StudentProfilePage');
const StudentSettingsPage = lazyPage(() => import('@/roles/student/pages/StudentSettingsPage'), 'StudentSettingsPage');
const StudentClassesPage = lazyPage(() => import('@/roles/student/pages/StudentClassesPage'), 'StudentClassesPage');
const NotificationsPage = lazyPage(() => import('@/roles/common/NotificationsPage'), 'NotificationsPage');
const StudentSessionFlashcardPage = lazyPage(() => import('@/roles/student/pages/StudentSessionFlashcardPage'), 'StudentSessionFlashcardPage');
const StudentSessionQuizPage = lazyPage(() => import('@/roles/student/pages/StudentSessionQuizPage'), 'StudentSessionQuizPage');
const StudentWritingSpeakingPage = lazyPage(() => import('@/roles/student/pages/StudentWritingSpeakingPage'), 'StudentWritingSpeakingPage');
const StudentToeicExtrasPage = lazyPage(() => import('@/roles/student/pages/StudentExtrasPages'), 'StudentToeicExtrasPage');
const StudentVstepExtrasPage = lazyPage(() => import('@/roles/student/pages/StudentExtrasPages'), 'StudentVstepExtrasPage');
const StudentTranslationPage = lazyPage(() => import('@/roles/student/pages/translation/StudentTranslationPage'), 'StudentTranslationPage');
const StudentTranslationLessonPage = lazyPage(() => import('@/roles/student/pages/translation/StudentTranslationLessonPage'), 'StudentTranslationLessonPage');
const StudentMindmapDetailPage = lazyPage(() => import('@/roles/student/pages/mindmap/StudentMindmapPages'), 'StudentMindmapDetailPage');
const StudentMindmapListPage = lazyPage(() => import('@/roles/student/pages/mindmap/StudentMindmapPages'), 'StudentMindmapListPage');
const StudentReadingPage = lazyPage(() => import('@/roles/student/pages/reading/StudentReadingPage'), 'StudentReadingPage');
const StudentReadingTopicsPage = lazyPage(() => import('@/roles/student/pages/reading/StudentReadingTopicsPage'), 'StudentReadingTopicsPage');
const StudentReadingSessionPage = lazyPage(() => import('@/roles/student/pages/reading/StudentReadingSessionPage'), 'StudentReadingSessionPage');
const StudentReadingSpeedPage = lazyPage(() => import('@/roles/student/pages/reading/StudentReadingSpeedPage'), 'StudentReadingSpeedPage');
const StudentReadingPart7Page = lazyPage(() => import('@/roles/student/pages/reading/StudentReadingPart7Page'), 'StudentReadingPart7Page');
const StudentReadingSimPage = lazyPage(() => import('@/roles/student/pages/reading/StudentReadingSimPage'), 'StudentReadingSimPage');

export const studentRoutes: RouteObject[] = [
  {
    element: <AuthGuard />,
    children: [
      {
        element: <RoleGuard minRole="STUDENT" />,
        children: [
          // Phòng thi focus mode (không sidebar)
          { path: '/app/exam/:id', element: <StudentExamPage /> },
          {
            path: '/app',
            element: <StudentLayout />,
            children: [
              { index: true, element: <Navigate to="/" replace /> },
              // Trang Tổng quan đã gộp vào trang chủ (khối "Góc học tập")
              { path: 'dashboard', element: <Navigate to="/" replace /> },
              { path: 'learning-path', element: <StudentLearningPathPage /> },
              { path: 'classes', element: <StudentClassesPage /> },
              // Danh sách khoá học dùng chung trang /courses (học viên thấy tiến độ ngay trên đó)
              { path: 'courses', element: <Navigate to="/courses" replace /> },
              { path: 'courses/:id', element: <StudentLessonPage /> },
              { path: 'courses/:id/lessons/:lessonId', element: <StudentLessonPage /> },
              // Flashcard theo buổi học của khoá
              { path: 'courses/:courseId/buoi/:no/flashcard', element: <StudentSessionFlashcardPage /> },
              { path: 'courses/:courseId/buoi/:no/kiem-tra', element: <StudentSessionQuizPage /> },
              { path: 'practice', element: <StudentPracticePage /> },
              { path: 'practice/session/:part', element: <StudentPracticeSessionPage /> },
              { path: 'mock-tests', element: <StudentMockTestsPage /> },
              { path: 'mock-tests/:id', element: <StudentMockTestDetailPage /> },
              { path: 'mock-tests/:id/result', element: <StudentExamResultPage /> },
              { path: 'mistakes', element: <StudentMistakesPage /> },
              { path: 'review', element: <StudentReviewPage /> },
              { path: 'drills', element: <StudentDrillsPage /> },
              // Luyện Reading TOEIC chuyên sâu (Part 5 / 6 / 7)
              { path: 'reading', element: <StudentReadingPage /> },
              { path: 'reading/part-5', element: <StudentReadingTopicsPage /> },
              { path: 'reading/luyen', element: <StudentReadingSessionPage /> },
              { path: 'reading/speed', element: <StudentReadingSpeedPage /> },
              { path: 'reading/part-7', element: <StudentReadingPart7Page /> },
              { path: 'reading/mo-phong', element: <StudentReadingSimPage /> },
              { path: 'dictation', element: <StudentDictationPage /> },
              // Nghe & nói theo qua video YouTube có phụ đề theo câu
              { path: 'listen-repeat', element: <StudentShadowingPage /> },
              { path: 'listen-repeat/:id', element: <StudentShadowingPlayerPage /> },
              // Luyện bổ trợ VSTEP: luyện dịch Việt → Anh, mindmap chủ đề Nói / Viết
              { path: 'translation', element: <StudentTranslationPage /> },
              { path: 'translation/:id', element: <StudentTranslationLessonPage /> },
              { path: 'mindmap', element: <StudentMindmapListPage /> },
              { path: 'mindmap/:id', element: <StudentMindmapDetailPage /> },
              { path: 'vocabulary', element: <StudentVocabularyPage /> },
              { path: 'vocabulary/saved', element: <StudentSavedWordsPage /> },
              { path: 'vocabulary/flashcards', element: <StudentFlashcardPage /> },
              { path: 'vocabulary/flashcards/:topicId', element: <StudentFlashcardPage /> },
              { path: 'grammar', element: <StudentGrammarPage /> },
              { path: 'grammar/:slug', element: <StudentGrammarPage /> },
              // Luyện Viết & Nói VSTEP: trang chọn kỹ năng
              { path: 'writing-speaking', element: <StudentWritingSpeakingPage /> },
              { path: 'vstep-extras', element: <StudentVstepExtrasPage /> },
              { path: 'toeic-extras', element: <StudentToeicExtrasPage /> },
              { path: 'writing', element: <StudentWritingPage /> },
              { path: 'speaking', element: <StudentSpeakingPage /> },
              { path: 'progress', element: <StudentProgressPage /> },
              { path: 'achievements', element: <StudentAchievementsPage /> },
              { path: 'leaderboard', element: <StudentLeaderboardPage /> },
              { path: 'bookmarks', element: <StudentBookmarksPage /> },
              { path: 'profile', element: <StudentProfilePage /> },
              { path: 'settings', element: <StudentSettingsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
            ],
          },
        ],
      },
    ],
  },
];
