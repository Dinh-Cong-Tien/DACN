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
  /** bài mẫu viết lại ở bậc cao hơn một bậc */
  modelAnswer?: { level: string; text: string; highlights: string[] };
  /** bài Nói chấm trực tiếp từ file ghi âm */
  fromAudio?: boolean;
  speech?: { wpm: number; fillers: number; longPauses: number; pronunciation: { word: string; issue: string; tip: string }[] };
}
/** GET /learner/ai/history — điểm từng tiêu chí qua các lần chấm (AI nháp + giáo viên chính thức) */
export interface AiHistory {
  kind: 'WRITING' | 'SPEAKING';
  criteria: { key: string; label: string }[];
  points: { date: string; source: 'AI' | 'TEACHER'; total: number; criteria: Record<string, number>; title: string }[];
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
export const previewAi = (questionId: string, text: string, audioUrl?: string) => api.post<AiFeedback>('/learner/ai/preview', { questionId, text, audioUrl });
export const useAiHistory = (kind: 'WRITING' | 'SPEAKING') => {
  const authed = useAuthStore((s) => !!s.user);
  return useQuery({ queryKey: ['learner', 'ai-history', kind], queryFn: () => api.get<AiHistory>('/learner/ai/history', { kind }), enabled: authed });
};
/** Chấm bài đã nộp trong lượt làm → lưu bản nháp AI cho giáo viên */
export const gradeAttemptAi = (attemptId: string, questionId: string, transcript?: string) => api.post<AiFeedback>('/learner/ai/grade', { attemptId, questionId, transcript });
/** Chấm bài nộp của bài được giao */
export const gradeAssignmentAi = (assignmentId: string, transcript?: string) => api.post<AiFeedback>('/learner/ai/grade-submission', { assignmentId, transcript });
