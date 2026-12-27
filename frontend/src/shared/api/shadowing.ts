/**
 * Nghe & shadowing qua video YouTube — contract: @toeic-vstep/shared (types/shadowing.ts).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ShadowProgress, ShadowProgressInput, ShadowVideoCard, ShadowVideoDetail, ShadowVideoList } from '@toeic-vstep/shared';
import { api } from './client';

export const shadowKeys = {
  list: ['learner', 'shadowing'] as const,
  one: (id: string) => ['learner', 'shadowing', id] as const,
};

/** Danh sách; còn video đang chép phụ đề thì tự tải lại mỗi 5 giây */
export const useShadowVideos = () =>
  useQuery({
    queryKey: shadowKeys.list,
    queryFn: () => api.get<ShadowVideoList>('/learner/shadowing'),
    staleTime: 30_000,
    refetchInterval: (q) => (q.state.data?.items.some((v) => v.status === 'PROCESSING') ? 5000 : false),
  });

export const useShadowVideo = (id?: string) =>
  useQuery({
    queryKey: shadowKeys.one(id ?? ''),
    queryFn: () => api.get<ShadowVideoDetail>(`/learner/shadowing/${id}`),
    enabled: !!id,
    staleTime: 5 * 60_000,
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' ? 5000 : false),
  });

export const useAddShadowVideo = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (url: string) => api.post<ShadowVideoCard>('/learner/shadowing', { url }),
    onSuccess: () => qc.invalidateQueries({ queryKey: shadowKeys.list }),
  });
};

export const useDeleteShadowVideo = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ ok: boolean }>(`/learner/shadowing/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: shadowKeys.list }),
  });
};

/** Ghi tiến độ; cập nhật luôn cache của video để thanh tiến độ đổi ngay */
export const useSaveShadowProgress = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ShadowProgressInput) => api.put<ShadowProgress>(`/learner/shadowing/${id}/progress`, body),
    onSuccess: (progress) => {
      qc.setQueryData<ShadowVideoDetail>(shadowKeys.one(id), (v) => (v ? { ...v, progress } : v));
      qc.setQueryData<ShadowVideoList>(shadowKeys.list, (l) => (l ? { items: l.items.map((v) => (v.id === id ? { ...v, progress } : v)) } : l));
    },
  });
};
