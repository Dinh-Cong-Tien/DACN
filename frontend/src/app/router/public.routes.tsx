import { RouteObject } from 'react-router-dom';
import { GuestLayout } from '@/layouts/guest/GuestLayout';
import { lazyPage } from './lazyPage';

// Trang tải theo nhu cầu (mỗi trang một chunk) — xem lazyPage.tsx
const HomePage = lazyPage(() => import('@/pages/marketing/HomePage'), 'HomePage');
const ToeicPage = lazyPage(() => import('@/pages/marketing/ToeicPage'), 'ToeicPage');
const VstepPage = lazyPage(() => import('@/pages/marketing/VstepPage'), 'VstepPage');
const CoursesPage = lazyPage(() => import('@/pages/marketing/CoursesPage'), 'CoursesPage');
const LessonPathPage = lazyPage(() => import('@/pages/marketing/LessonPathPage'), 'LessonPathPage');
const PracticePage = lazyPage(() => import('@/pages/marketing/PracticePage'), 'PracticePage');
const MockTestsPage = lazyPage(() => import('@/pages/marketing/MockTestsPage'), 'MockTestsPage');
const QuestionBankPage = lazyPage(() => import('@/pages/marketing/QuestionBankPage'), 'QuestionBankPage');
const LeaderboardPage = lazyPage(() => import('@/pages/marketing/LeaderboardPage'), 'LeaderboardPage');
const PricingPage = lazyPage(() => import('@/pages/marketing/PricingPage'), 'PricingPage');
const BlogPage = lazyPage(() => import('@/pages/marketing/BlogPage'), 'BlogPage');
const BlogDetailPage = lazyPage(() => import('@/pages/marketing/BlogDetailPage'), 'BlogDetailPage');
const BlogCategoryPage = lazyPage(() => import('@/pages/marketing/BlogCategoryPage'), 'BlogCategoryPage');
const FAQPage = lazyPage(() => import('@/pages/marketing/FAQPage'), 'FAQPage');
const AboutPage = lazyPage(() => import('@/pages/marketing/AboutPage'), 'AboutPage');
const ContactPage = lazyPage(() => import('@/pages/marketing/ContactPage'), 'ContactPage');
const HelpPage = lazyPage(() => import('@/pages/marketing/HelpPage'), 'HelpPage');
const LegalPage = lazyPage(() => import('@/pages/marketing/LegalPage'), 'LegalPage');
const ScoreConverterPage = lazyPage(() => import('@/pages/marketing/ScoreConverterPage'), 'ScoreConverterPage');
const ResourcesPage = lazyPage(() => import('@/pages/marketing/ResourcesPage'), 'ResourcesPage');
const NotFoundPage = lazyPage(() => import('@/pages/marketing/NotFoundPage'), 'NotFoundPage');
const DictionaryPage = lazyPage(() => import('@/pages/marketing/DictionaryPage'), 'DictionaryPage');
const TryPage = lazyPage(() => import('@/pages/marketing/TryPage'), 'TryPage');

export const publicRoutes: RouteObject[] = [
  {
    path: '/',
    element: <GuestLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'try', element: <TryPage /> },
      { path: 'toeic', element: <ToeicPage /> },
      { path: 'vstep', element: <VstepPage /> },
      { path: 'courses', element: <CoursesPage /> },
      // Khoá học: /courses/ngu-phap, /courses/tu-vung-phat-am, /courses/nen-tang-toeic, /courses/nen-tang-vstep
      { path: 'courses/:slug', element: <LessonPathPage /> },
      { path: 'practice', element: <PracticePage /> },
      { path: 'mock-tests', element: <MockTestsPage /> },
      { path: 'question-bank', element: <QuestionBankPage /> },
      { path: 'leaderboard', element: <LeaderboardPage /> },
      { path: 'score-converter', element: <ScoreConverterPage /> },
      { path: 'dictionary', element: <DictionaryPage /> },
      { path: 'dictionary/:word', element: <DictionaryPage /> },
      { path: 'resources', element: <ResourcesPage /> },
      { path: 'pricing', element: <PricingPage /> },
      { path: 'blog', element: <BlogPage /> },
      { path: 'blog/category/:slug', element: <BlogCategoryPage /> },
      { path: 'blog/:slug', element: <BlogDetailPage /> },
      { path: 'faq', element: <FAQPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'help', element: <HelpPage /> },
      { path: 'privacy', element: <LegalPage kind="privacy" /> },
      { path: 'terms', element: <LegalPage kind="terms" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
