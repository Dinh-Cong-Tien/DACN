/**
 * Gợi ý khoá học theo khoá đã xem / đang học / đã ghi danh / đang theo dõi / lớp đang học.
 * Contract: @toeic-vstep/shared (types/course-reco.ts).
 */
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { CourseRecommendations, CourseRecoItem, CourseRelated } from '@toeic-vstep/shared';
import type { Course } from '@/shared/types';
import { useAuthStore } from '@/shared/stores/authStore';
import { api, errorMessage } from './client';
import { useAddBookmark, useBookmarks, useRemoveBookmark } from './learner';
import { toast } from '@/shared/stores/uiStore';

export type RecoItem = CourseRecoItem<Course>;
export type RecoResult = CourseRecommendations<Course>;

const useStudentId = () => useAuthStore((s) => (s.user?.role === 'STUDENT' && s.token ? s.user.id : null));

export const recoKeys = {
  mine: (uid: string, limit: number) => ['learner', 'course-reco', uid, limit] as const,
  related: (uid: string, idOrSlug: string, limit: number) => ['catalog', 'course-related', uid, idOrSlug, limit] as const,
};

/** Gợi ý cho học viên đang đăng nhập (vai trò khác → không gọi) */
export const useCourseRecommendations = (limit = 8) => {
  const uid = useStudentId();
  return useQuery({
    queryKey: recoKeys.mine(uid ?? '', limit),
    queryFn: () => api.get<RecoResult>('/learner/courses/recommendations', { limit }),
    enabled: !!uid,
    staleTime: 60_000,
  });
};

/** Khoá liên quan ở trang chi tiết khoá (khách cũng xem được) */
export const useRelatedCourses = (idOrSlug?: string, limit = 6) => {
  const uid = useAuthStore((s) => s.user?.id ?? 'guest');
  return useQuery({
    queryKey: recoKeys.related(uid, idOrSlug ?? '', limit),
    queryFn: () => api.get<CourseRelated<Course>>(`/catalog/courses/${idOrSlug}/related`, { limit }),
    enabled: !!idOrSlug,
    staleTime: 5 * 60_000,
  });
};

/** Ghi một lượt xem khoá (học viên) — mỗi lần mở trang một lần, lỗi bỏ qua; server gộp các lần mở trong 30 phút */
export const useRecordCourseView = (idOrSlug?: string) => {
  const uid = useStudentId();
  useEffect(() => {
    if (!uid || !idOrSlug) return;
    api.post(`/learner/courses/${idOrSlug}/view`).catch(() => undefined);
  }, [uid, idOrSlug]);
};

/** Theo dõi khoá = bookmark COURSE; đổi trạng thái thì làm mới gợi ý */
export const useCourseFollow = (courseId?: string) => {
  const uid = useStudentId();
  const qc = useQueryClient();
  const { data: bookmarks = [] } = useBookmarks();
  const add = useAddBookmark();
  const remove = useRemoveBookmark();
  const following = !!courseId && bookmarks.some((b) => b.targetType === 'COURSE' && b.targetId === courseId);
  const refresh = () => qc.invalidateQueries({ queryKey: ['learner', 'course-reco'] });
  const toggle = () => {
    if (!courseId) return;
    if (following)
      remove.mutate(courseId, {
        onSuccess: () => (refresh(), toast.info('Đã bỏ theo dõi khoá học')),
        onError: (e) => toast.error('Chưa bỏ theo dõi được', errorMessage(e)),
      });
    else
      add.mutate(
        { targetType: 'COURSE', targetId: courseId },
        {
          onSuccess: () => (refresh(), toast.success('Đang theo dõi khoá học', 'Xem lại trong mục Đã lưu. Gợi ý khoá học sẽ dựa thêm vào khoá này.')),
          onError: (e) => toast.error('Chưa theo dõi được', errorMessage(e)),
        }
      );
  };
  return { enabled: !!uid && !!courseId, following, toggle, pending: add.isPending || remove.isPending };
};
