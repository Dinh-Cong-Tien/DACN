/** Chấm sơ bộ Viết / Nói bằng AI (Gemini) — xem backend learner/ai-grading.ts */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { useAuthStore } from '@/shared/stores/authStore';

export interface AiFeedback {
  id?: string;
  gradedAt?: string;
  stored?: boolean;
  criteria: { key: string; label: string; score: number; comment: string }[];
  total: number;
  overall: string;
  strengths: string[];
  improvements: string[];
  errors: { quote: string; correction: string; type: 'GRAMMAR' | 'VOCABULARY' | 'SPELLING' | 'COHESION' | 'TASK' | string; explanation: string }[];
  suggestions: { original: string; improved: string; why: string }[];
  wordCount: number;
  minWords: number | null;
  transcript?: string;
  model: string;
  pronunciationEstimated?: boolean;
}
export interface AiStatus {
  enabled: boolean;
  model: string | null;
  limit: number;
  used: number;
  left: number;
}

const KEY = ['learner', 'ai-status'] as const;
export const useAiStatus = () => {
  const authed = useAuthStore((s) => !!s.user);
  return useQuery({ queryKey: KEY, queryFn: () => api.get<AiStatus>('/learner/ai/status'), enabled: authed, staleTime: 60_000 });
};
export const useRefreshAiStatus = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: KEY });
};

/** Chấm thử (không lưu) — bài đang viết hoặc bản chép lời trước khi nộp */
export const previewAi = (questionId: string, text: string) => api.post<AiFeedback>('/learner/ai/preview', { questionId, text });
/** Chấm bài đã nộp trong lượt làm → lưu bản nháp AI cho giáo viên */
export const gradeAttemptAi = (attemptId: string, questionId: string, transcript?: string) => api.post<AiFeedback>('/learner/ai/grade', { attemptId, questionId, transcript });
/** Chấm bài nộp của bài được giao */
export const gradeAssignmentAi = (assignmentId: string, transcript?: string) => api.post<AiFeedback>('/learner/ai/grade-submission', { assignmentId, transcript });
