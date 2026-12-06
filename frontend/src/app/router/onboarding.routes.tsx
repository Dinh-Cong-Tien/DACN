import { RouteObject } from 'react-router-dom';
import { AuthGuard } from '../guards/AuthGuard';
import { OnboardingLayout } from '@/layouts/onboarding/OnboardingLayout';
import { lazyPage } from './lazyPage';

// Trang tải theo nhu cầu (mỗi trang một chunk) — xem lazyPage.tsx
const GoalPage = lazyPage(() => import('@/pages/onboarding/GoalPage'), 'GoalPage');
const TargetPage = lazyPage(() => import('@/pages/onboarding/TargetPage'), 'TargetPage');
const SchedulePage = lazyPage(() => import('@/pages/onboarding/SchedulePage'), 'SchedulePage');
const SkillsPage = lazyPage(() => import('@/pages/onboarding/SkillsPage'), 'SkillsPage');
const PlacementTestPage = lazyPage(() => import('@/pages/onboarding/PlacementTestPage'), 'PlacementTestPage');
const PlacementResultPage = lazyPage(() => import('@/pages/onboarding/PlacementResultPage'), 'PlacementResultPage');

export const onboardingRoutes: RouteObject[] = [
  {
    path: '/onboarding',
    element: <AuthGuard />,
    children: [
      {
        element: <OnboardingLayout />,
        children: [
          { index: true, element: <GoalPage /> },
          { path: 'goal', element: <GoalPage /> },
          { path: 'target', element: <TargetPage /> },
          { path: 'schedule', element: <SchedulePage /> },
          { path: 'skills', element: <SkillsPage /> },
          { path: 'placement-test', element: <PlacementTestPage /> },
          { path: 'placement-result', element: <PlacementResultPage /> },
        ],
      },
    ],
  },
];
