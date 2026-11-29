import { Navigate, RouteObject } from 'react-router-dom';
import { AuthGuard } from '../guards/AuthGuard';
import { RoleGuard } from '../guards/RoleGuard';
import { StudentLayout } from '@/layouts/student/StudentLayout';
import { StudentLearningPathPage } from '@/roles/student/pages/StudentLearningPathPage';
import { StudentLessonPage } from '@/roles/student/pages/StudentLessonPage';
import { StudentPracticePage } from '@/roles/student/pages/StudentPracticePage';
import { StudentPracticeSessionPage } from '@/roles/student/pages/StudentPracticeSessionPage';
import { StudentMockTestsPage } from '@/roles/student/pages/StudentMockTestsPage';
import { StudentMockTestDetailPage } from '@/roles/student/pages/StudentMockTestDetailPage';
import { StudentExamPage } from '@/roles/student/pages/StudentExamPage';
import { StudentExamResultPage } from '@/roles/student/pages/StudentExamResultPage';
import { StudentMistakesPage } from '@/roles/student/pages/StudentMistakesPage';
import { StudentReviewPage } from '@/roles/student/pages/StudentReviewPage';
import { StudentDrillsPage } from '@/roles/student/pages/StudentDrillsPage';
import { StudentDictationPage } from '@/roles/student/pages/StudentDictationPage';
import { StudentVocabularyPage } from '@/roles/student/pages/StudentVocabularyPage';
import { StudentFlashcardPage } from '@/roles/student/pages/StudentFlashcardPage';
import { StudentGrammarPage } from '@/roles/student/pages/StudentGrammarPage';
import { StudentWritingPage } from '@/roles/student/pages/StudentWritingPage';
import { StudentSpeakingPage } from '@/roles/student/pages/StudentSpeakingPage';
import { StudentProgressPage } from '@/roles/student/pages/StudentProgressPage';
import { StudentAchievementsPage } from '@/roles/student/pages/StudentAchievementsPage';
import { StudentLeaderboardPage } from '@/roles/student/pages/StudentLeaderboardPage';
import { StudentBookmarksPage } from '@/roles/student/pages/StudentBookmarksPage';
import { StudentSavedWordsPage } from '@/roles/student/pages/StudentSavedWordsPage';
import { StudentProfilePage } from '@/roles/student/pages/StudentProfilePage';
import { StudentSettingsPage } from '@/roles/student/pages/StudentSettingsPage';
import { StudentClassesPage } from '@/roles/student/pages/StudentClassesPage';
import { NotificationsPage } from '@/roles/common/NotificationsPage';
import { StudentSessionFlashcardPage } from '@/roles/student/pages/StudentSessionFlashcardPage';
import { StudentSessionQuizPage } from '@/roles/student/pages/StudentSessionQuizPage';
import { StudentWritingSpeakingPage } from '@/roles/student/pages/StudentWritingSpeakingPage';
import { StudentToeicExtrasPage, StudentVstepExtrasPage } from '@/roles/student/pages/StudentExtrasPages';
import { StudentTranslationPage } from '@/roles/student/pages/translation/StudentTranslationPage';
import { StudentTranslationLessonPage } from '@/roles/student/pages/translation/StudentTranslationLessonPage';
import { StudentMindmapDetailPage, StudentMindmapListPage } from '@/roles/student/pages/mindmap/StudentMindmapPages';
import { StudentReadingPage } from '@/roles/student/pages/reading/StudentReadingPage';
import { StudentReadingTopicsPage } from '@/roles/student/pages/reading/StudentReadingTopicsPage';
import { StudentReadingSessionPage } from '@/roles/student/pages/reading/StudentReadingSessionPage';
import { StudentReadingSpeedPage } from '@/roles/student/pages/reading/StudentReadingSpeedPage';
import { StudentReadingPart7Page } from '@/roles/student/pages/reading/StudentReadingPart7Page';
import { StudentReadingSimPage } from '@/roles/student/pages/reading/StudentReadingSimPage';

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
