/**
 * API phía học viên — /api/v1/learner (cần đăng nhập) + vài endpoint nội dung /catalog dùng riêng cho trang học viên.
 * Hook TanStack Query; mutation tự invalidate các truy vấn liên quan.
 */
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import type { ClassJoinRequestDto, ExamState, IMockTest, IQuestion, JoinClassResult, OpenClassDto } from '@toeic-vstep/shared';
import type {
  Achievement,
  AppNotification,
  Assignment,
  AttemptSummary,
  ClassAnnouncement,
  ClassRoom,
  ExamType,
  GrammarTopic,
  LeaderboardEntry,
  LessonExercise,
  Material,
  Milestone,
  Mistake,
  MistakeCause,
  MockTestSummary,
  MyAssignmentState,
  TestPartInfo,
  VocabTopic,
  VocabWord,
} from '@/shared/types';
import { useAuthStore } from '@/shared/stores/authStore';
import { api, http, tokenStore } from './client';
import { toast } from '@/shared/stores/uiStore';

// ---------- Kiểu DTO ----------
export interface Goal {
  id: string;
  examType: ExamType;
  currentLevel?: string | null;
  targetScore?: number | null;
  targetLevel?: string | null;
  targetDate?: string;
  purpose?: string | null;
  studyDays: number[];
  minutesPerDay: number;
  preferredSlot?: string | null;
}
export type GoalInput = Omit<Goal, 'id'> & { placementAttemptId?: string; selfAssessment?: { Listening: number; Reading: number; Writing?: number; Speaking?: number } };
export interface LearningPathDto {
  id: string;
  examType: ExamType;
  version: number;
  /** PLACEMENT = sinh theo kết quả bài đầu vào */
  generatedBy?: string;
  /** điều chỉnh hằng tuần theo mức thành thạo gần nhất */
  replan?: { at: string | null; notes: string[] } | null;
  progress: number;
  /** thống kê học từ ngày bắt đầu lộ trình */
  stats?: PathStats;
  milestones: Milestone[];
}
export interface PathStats {
  /** hôm nay là ngày thứ mấy của lộ trình / tổng số ngày tới ngày thi (null: chưa đặt ngày thi) */
  day: number;
  totalDays: number | null;
  activeDays: number;
  minutes: number;
  questions: number;
  correctPct: number | null;
  lessons: number;
  cardsReviewed: number;
  wordsLearned: number;
  wordsMastered: number;
  wordsTotal: number;
  mockTests: number;
}

// ---------- Bài kiểm tra đầu vào thích ứng (máy chủ chấm) ----------
export interface PlacementStage {
  attemptId: string;
  examType: ExamType;
  stage: 1 | 2;
  stages: 2;
  serverNow: string;
  deadlineAt: string;
  /** câu của chặng hiện tại — không kèm đáp án */
  questions: IQuestion[];
}
export interface PlacementResult {
  attemptId: string;
  examType: ExamType;
  theta: number;
  se: number;
  correct: number;
  total: number;
  score: number;
  /** khoảng tin cậy 95% */
  scoreLow: number;
  scoreHigh: number;
  level: string | null;
  parts: { part: string; label: string; correct: number; total: number; pct: number }[];
  weakParts: string[];
  completedAt: string;
}
export const placementApi = {
  start: (examType: ExamType) => api.post<PlacementStage>('/learner/placement', { examType }),
  submitStage: (id: string, answers: { questionId: string; selectedKey: string | null }[]) =>
    api.post<{ next?: PlacementStage; result?: PlacementResult }>(`/learner/placement/${id}/answers`, { answers }),
  latest: (examType?: ExamType) => api.get<PlacementResult | null>('/learner/placement/latest', examType ? { examType } : undefined),
};

export interface AttemptAnswerDto {
  questionId: string;
  selectedKey?: string;
  textAnswer?: string;
  audioUrl?: string;
  isFlagged?: boolean;
  answeredAt?: string;
}
export interface AttemptDto {
  id: string;
  testId: string | null;
  mode: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'GRADING' | 'COMPLETED' | 'ABANDONED' | 'EXPIRED';
  startedAt: string;
  timeLimitSec: number | null;
  timeSpentSec: number;
  setup: { mode: 'FULL' | 'PRACTICE'; parts: string[]; minutes: number | null };
  /** chế độ thi thật — null: thi thường */
  integrity?: { strict: boolean; tabSwitches: number; fullscreenExits: number } | null;
  /** Giờ máy chủ lúc trả dữ liệu — bù lệch đồng hồ máy học viên */
  serverNow?: string;
  /** Đề full có giờ: hạn nộp theo máy chủ (thoát ra / tải lại trang vẫn tính giờ). null = luyện tập */
  deadlineAt?: string | null;
  /** Trạng thái phòng thi do máy chủ lưu (chế độ thi thật, khoá chặng, audio đã phát) */
  examState?: ExamState | null;
  /** Phiên luyện Part: vì sao chọn các câu (backend practice-picker.ts) */
  selection?: PracticeSelectionDto | null;
  answers: AttemptAnswerDto[];
}
export type PickReason = 'NEW' | 'REVIEW' | 'REPEAT';
export interface PracticeSelectionDto {
  reasons: Record<string, PickReason>;
  /** theta: năng lực ở Part (thang Rasch) · thetaN: số câu đã làm dùng để ước lượng · target: độ khó mục tiêu (≈70% đúng) */
  parts: { part: string; theta: number; thetaN: number; target: number; counts: Record<PickReason, number> }[];
  prior: { theta: number; source: 'FULL' | 'GOAL' | 'NONE'; score: number | null };
}
export interface PartResult {
  part: string;
  correct: number;
  total: number;
  timeSec: number;
  scaled: number | null;
}
export interface AttemptResult {
  summary: AttemptSummary & { mode?: string; status?: string };
  partResults: PartResult[] | null;
  cefr: string | null;
  answers: (AttemptAnswerDto & {
    isCorrect: boolean | null;
    timeSpentMs: number;
    /** đáp án dùng để chấm câu này lúc nộp */
    gradedKey?: string;
    /** đáp án hiện tại nếu câu đã được hiệu đính sau đó (điểm cũ không đổi) */
    revisedKey?: string;
    grading?: { totalScore: number; criteria: Record<string, number>; feedback?: string | null; adjusted?: boolean; adjustNote?: string };
  })[];
}
/** Câu hỏi trả từ API có thêm vài trường ngoài IQuestion */
export type ApiQuestion = IQuestion & { translationVi?: string | null; audioUrl?: string; imageUrl?: string; taskConfig?: Record<string, unknown> };
export interface AttemptPayload {
  attempt: AttemptDto;
  test: IMockTest;
  result?: AttemptResult;
  xpGained?: number;
  /** nộp kèm bài giao: false = lượt này KHÔNG được tính vào bài giao (đã đóng / đã nộp trước / không còn trong lớp) */
  assignmentAccepted?: boolean;
  /** true: máy chủ trả lại lượt đang làm dở cùng đề (chưa nộp) */
  resumed?: boolean;
}
export interface StartAttemptInput {
  testId?: string;
  mode?: 'FULL' | 'PRACTICE';
  parts?: string[];
  minutes?: number | null;
  questionCount?: number;
  examType?: ExamType;
  assignmentId?: string;
  lessonId?: string;
  restart?: boolean;
  /** Làm trên các câu chỉ định (đề Viết/Nói tự luyện) */
  questionIds?: string[];
  /** Chế độ thi thật (đề FULL có giờ) — máy chủ khoá chặng theo giờ */
  strict?: boolean;
}
/** Tiến trình phòng thi gửi kèm khi lưu / nộp (máy chủ chỉ cho tăng) */
export type ExamStateInput = Partial<Pick<ExamState, 'shiftSec' | 'lockBefore' | 'played'>>;
export interface SaveAnswerItem {
  questionId: string;
  selectedKey?: string | null;
  textAnswer?: string | null;
  audioUrl?: string | null;
  isFlagged?: boolean;
  timeSpentMs?: number;
}
export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type MistakeDto = Mistake & { note?: string; cardId?: string };
export type VocabWordDto = VocabWord & { isLearning?: boolean; cardId?: string; topicId?: string; ipaUk?: string; meaningEn?: string; exampleVi?: string; imageUrl?: string; audioUrl?: string };
export interface ReviewDue {
  totalDue: number;
  /** số thẻ câu sai / từ vựng đến hạn (đếm đủ, không bị giới hạn bởi limit) */
  dueMistakes?: number;
  dueWords?: number;
  upcoming7d: number;
  words: VocabWordDto[];
  mistakes: MistakeDto[];
  /** flashcard khoá học đến hạn (từ vựng theo buổi) — đã cộng vào totalDue */
  dueCourseWords?: number;
  courses?: DueCourseCards[];
}
export interface DueCourseCards {
  courseId: string;
  slug: string;
  title: string;
  due: number;
  upcoming7d: number;
  sessions: { no: number; due: number }[];
}
export interface ReviewResult {
  cardId: string;
  status: 'LEARNING' | 'REVIEWING' | 'MASTERED';
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: string;
  /** Ôn trước hạn: không đổi lịch, không tính lượt ôn / XP */
  early?: true;
}

export type Confidence = 'LOW' | 'MEDIUM' | 'HIGH';
/** Điểm dự đoán + gợi ý tuần này (trang Tiến độ) */
export interface ProgressInsights {
  toeic: { listening: number | null; reading: number | null; total: number | null; confidence: Confidence; range: number; basis: { questions: number; fullTest: boolean } } | null;
  vstep: { listening: number | null; reading: number | null; writing: number | null; speaking: number | null; total: number | null; cefr: string | null; complete: boolean; confidence: Confidence; range: number; basis: { questions: number; fullTest: boolean } } | null;
  tips: { kind: 'WEAK' | 'REVIEW' | 'TEST' | 'TIME' | 'START'; title: string; detail: string; to: string }[];
  target: { examType: string; score: string | null } | null;
}
export interface ProgressDto {
  insights?: ProgressInsights;
  dailyActivity: { date: string; minutes: number; questions: number }[];
  heatmap: Record<string, number>;
  scoreHistory: number[];
  vstepScoreHistory: number[];
  skillScores: { skill: string; score: number; max: number }[];
  /** hasData = false: kỹ năng chưa có câu nào (giá trị 0 chỉ để vẽ trục) */
  radar: { label: string; value: number; hasData?: boolean }[];
  totals: {
    minutes: number;
    questions: number;
    attempts: number;
    streak: number;
    longestStreak: number;
    xp: number;
    cardsDue: number;
    mistakesOpen: number;
    wordsMastered: number;
    bestToeic: number | null;
    latestToeic: number | null;
    todayMinutes: number;
    dailyGoalMinutes: number;
  };
}
/** GET /learner/today — kế hoạch hôm nay + tiến độ tới mục tiêu (backend: today.ts, pace.ts) */
export type TodayTaskKind = 'REVIEW' | 'SESSION' | 'WEAK' | 'MISTAKES' | 'PATH' | 'TEST' | 'SKILL';
export interface TodayTask {
  id: string;
  kind: TodayTaskKind;
  title: string;
  detail: string;
  reason: string;
  minutes: number;
  to: string;
  done: boolean;
  optional?: boolean;
  /** bước lộ trình chưa mở (xong bước trước mới làm được) */
  locked?: boolean;
  /** kỹ năng mà nhiệm vụ này tính vào */
  skill?: PlanSkill;
}
export type PaceStatus = 'NO_GOAL' | 'NO_DATA' | 'NO_DATE' | 'REACHED' | 'ON_TRACK' | 'BEHIND' | 'AT_RISK';
export interface TodayPace {
  exam: 'TOEIC' | 'VSTEP';
  status: PaceStatus;
  target: number | null;
  targetLabel: string | null;
  current: number | null;
  /** ESTIMATED: ước từ trình độ xuất phát + giờ học hiệu quả (cùng số liệu kế hoạch về đích) */
  currentSource: 'FULL' | 'PREDICTED' | 'ESTIMATED' | null;
  /** PLAN: số liệu từ kế hoạch về đích (minutesPerDayNeeded = phút/BUỔI) · LEGACY: ước 1 điểm/giờ (phút/ngày) */
  basis?: 'PLAN' | 'LEGACY';
  /** điểm dự đoán từ bài luyện (tham khảo) */
  predicted?: number | null;
  daysLeft: number | null;
  targetDate: string | null;
  history: { date: string; score: number }[];
  gap: number | null;
  weeksLeft: number | null;
  needPerWeek: number | null;
  ratePerWeek: number | null;
  rateSource: 'HISTORY' | 'HOURS' | null;
  projected: number | null;
  minutesPerDayNeeded: number | null;
}
export type GoalPlanStatus = 'REACHED' | 'AHEAD' | 'ON_TRACK' | 'CATCH_UP' | 'AT_RISK' | 'PASSED';
/** Kế hoạch về đích (backend goal-plan.ts) */
export interface GoalPlanDto {
  exam: 'TOEIC' | 'VSTEP';
  status: GoalPlanStatus;
  minutes: number;
  cap: number;
  requiredMinutes: number;
  doneMinutes: number;
  remainingMinutes: number;
  studyDaysLeft: number;
  totalStudyDays: number;
  neededPerDay: number;
  plannedPerDay: number;
  progressPct: number;
  expectedPct: number;
  source: 'SCORE' | 'TIME';
  current: number;
  suggestDate: string | null;
  reachableScore: number | null;
  target: number;
  targetLabel: string;
  targetDate: string;
  startScore: number;
  /** trình độ xuất phát lấy từ: mục tiêu · đề full gần nhất · điểm dự đoán · mức nền */
  startSource: 'GOAL' | 'FULL' | 'PREDICTED' | 'DEFAULT';
  /** tốc độ học cá nhân (1 = trung bình) đo từ đề full theo giờ học hiệu quả */
  efficiency: { factor: number; confidence: number; measuredPerHour: number | null; expectedPerHour: number | null; tests: number; hours: number; basis: 'DEFAULT' | 'MEASURED' };
  /** mốc kiểm tra định kỳ bằng đề full */
  checkpoint: { next: string | null; intervalDays: number; index: number; total: number; due: boolean; overdueDays: number; final: boolean };
  /** giờ hiệu quả tích luỹ: kế hoạch / thực tế */
  trajectory: { date: string; planned: number; actual: number | null }[];
  scores: { date: string; score: number }[];
  todayEffective: number;
}
export type PlanSkill = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING' | 'VOCAB';
export interface SkillShareDto {
  skill: PlanSkill;
  label: string;
  minutes: number;
  doneMinutes: number;
  pct: number | null;
  needPct: number | null;
  source: 'DATA' | 'SELF' | 'NONE';
  reason: string;
}
/** Tóm tắt lúc đặt mục tiêu (PUT /learner/goal) */
export interface GoalPlanSummary {
  hours: number;
  neededPerDay: number | null;
  status: GoalPlanStatus | null;
  suggestDate: string | null;
  reachableScore: number | null;
  studyDays: number | null;
  cap: number | null;
}

export interface TodayDto {
  date: string;
  restDay: boolean;
  minutesGoal: number;
  /** phút hôm nay: GOAL = bù/giảm để về đích đúng ngày thi · BALANCE = cân đối 7 ngày quanh phút/ngày; null = chưa đặt mục tiêu */
  budget: { mode: 'GOAL' | 'BALANCE'; base: number; minutes: number; delta: number; reason: string | null; balance?: number; plan?: GoalPlanDto; missing?: ('TARGET_DATE' | 'TARGET')[] } | null;
  minutesDone: number;
  /** phút hôm nay chia theo kỹ năng */
  skills: SkillShareDto[];
  /** tuần trước: phút kế hoạch / phút thật / phút hiệu quả */
  lastWeek: { from: string; to: string; planned: number; actual: number; effective: number; studyDays: number; activeDays: number; pct: number } | null;
  tasks: TodayTask[];
  extra: TodayTask[];
  doneCount: number;
  totalCount: number;
  pace: TodayPace;
  week: { minutes: number; goalMinutes: number; activeDays: number; goalDays: number };
  streak: { current: number; freezes: number; atRisk: boolean; lastFrozen: string | null };
}

export type LeagueKey = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'DIAMOND';
export interface LeaderboardDto {
  period: 'week' | 'month' | 'all';
  scope?: 'all' | 'league';
  entries: (LeaderboardEntry & { isMe?: boolean; avatarUrl?: string; league?: LeagueKey })[];
  myRank: number | null;
  /** giải đấu tuần (theo XP tuần trước) + XP tuần này cần để lên giải kế / giữ giải */
  league?: { key: LeagueKey; label: string; weekPoints: number; next: { key: LeagueKey; label: string; need: number } | null; keepNeed: number } | null;
}

export type ClassRoomDto = ClassRoom & { room?: string; level?: string; description?: string; teacherAvatarUrl?: string; teacherEmail?: string };
export type AssignmentDto = Assignment & { className?: string; note?: string; maxScore?: number };
export interface ClassDetailDto {
  class: ClassRoomDto;
  announcements: ClassAnnouncement[];
  materials: (Material & { fileUrl?: string; description?: string })[];
  assignments: AssignmentDto[];
  myAssignments: Record<string, MyAssignmentState>;
  upcomingSessions: { id: string; classId: string; date: string; start: string; end: string; room: string; topic: string; status: string }[];
  /** Điểm danh của tôi ở các buổi đã dạy */
  attendance: { sessionId: string; date: string; start: string; topic: string; mark: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'; note?: string }[];
}
export interface MyAssignmentsDto {
  assignments: AssignmentDto[];
  states: Record<string, MyAssignmentState>;
}

export interface BookmarkDto {
  id: string;
  targetType: 'QUESTION' | 'LESSON' | 'WORD' | 'GRAMMAR_TOPIC' | 'POST' | 'TEST' | 'COURSE';
  targetId: string;
  note?: string;
  createdAt: string;
  title: string;
  subtitle?: string;
  link?: string;
}
export interface BillingDto {
  plan: 'FREE' | 'VIP';
  subscription?: { id: string; planCode: string; planName: string; startsAt?: string; endsAt?: string; status: string } | null;
  transactions: { id: string; orderCode: string; planId: string; planName: string; amount: number; discount: number; method: string; status: string; createdAt: string; paidAt?: string; transferNote?: string }[];
  /** Tài khoản nhận chuyển khoản; null = admin chưa cấu hình */
  payTo?: PayTo | null;
}
export interface PayTo {
  bankName: string;
  accountNo: string;
  accountName: string;
  /** mã BIN ngân hàng → ảnh VietQR (null: không nhận ra ngân hàng) */
  bin?: string | null;
}
export interface DictationResult {
  attemptId: string;
  accuracy: number;
  matched: number;
  total: number;
  diff: { word: string; status: 'ok' | 'wrong' | 'missing' | 'extra'; expected?: string }[];
  reference: string;
}
export interface DictationPassage {
  id: string;
  title: string;
  level?: string | null;
  /** kỳ thi của bài (giao bài: chỉ hiện bài cùng kỳ thi với lớp) */
  examType?: 'TOEIC' | 'VSTEP';
  transcript: string;
  /** startMs/endMs có giá trị → phát đúng đoạn audio thật của câu; không có → đọc bằng giọng máy */
  /** audioUrl: file nghe riêng của câu (đề ETS) — ưu tiên hơn cắt đoạn startMs/endMs */
  segments?: { text: string; textVi?: string; startMs?: number | null; endMs?: number | null; audioUrl?: string | null }[];
  audioUrl?: string | null;
  /** bài nghe qua video YouTube: phát đoạn startMs–endMs của câu trong IFrame player */
  youtubeId?: string;
  /** kênh của bài video (nhóm bài trong danh sách) */
  channel?: string;
  /** phần thi VSTEP (VSTEP_L1..L3) của bài cắt từ đề; trống = bài theo cấp độ */
  part?: string;
  description?: string;
  /** số câu (chỉ có ở danh sách) */
  sentences?: number;
  [k: string]: unknown;
}

// ---------- Khoá truy vấn ----------
const K = {
  goal: ['learner', 'goal'] as QueryKey,
  path: ['learner', 'path'] as QueryKey,
  attempt: (id: string) => ['learner', 'attempt', id] as QueryKey,
  attempts: ['learner', 'attempts'] as QueryKey,
  mistakes: ['learner', 'mistakes'] as QueryKey,
  review: ['learner', 'review'] as QueryKey,
  progress: ['learner', 'progress'] as QueryKey,
  today: ['learner', 'today'] as QueryKey,
  achievements: ['learner', 'achievements'] as QueryKey,
  leaderboard: (p: string) => ['learner', 'leaderboard', p] as QueryKey,
  classes: ['learner', 'classes'] as QueryKey,
  classDetail: (id: string) => ['learner', 'classes', id] as QueryKey,
  assignments: ['learner', 'assignments'] as QueryKey,
  notifications: ['learner', 'notifications'] as QueryKey,
  bookmarks: ['learner', 'bookmarks'] as QueryKey,
  billing: ['learner', 'billing'] as QueryKey,
  vocabTopics: ['learner', 'vocab', 'topics'] as QueryKey,
  vocabWords: (t: string) => ['learner', 'vocab', 'words', t] as QueryKey,
  myWords: ['learner', 'vocab', 'mine'] as QueryKey,
};

/** Chỉ gọi API cá nhân khi đã đăng nhập */
const useAuthed = () => !!useAuthStore((s) => s.user && s.token);

// ---------- Mục tiêu & lộ trình ----------
export const useGoal = () => useQuery({ queryKey: K.goal, queryFn: () => api.get<Goal | null>('/learner/goal'), enabled: useAuthed() });
// lộ trình tự tiến theo dữ liệu học → luôn lấy lại khi mở trang
export const usePath = () => useQuery({ queryKey: K.path, queryFn: () => api.get<LearningPathDto | null>('/learner/path'), enabled: useAuthed(), refetchOnMount: 'always' });
export function useSaveGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (g: GoalInput) => api.put<{ goal: Goal; path: LearningPathDto | null; plan: GoalPlanSummary | null }>('/learner/goal', g),
    onSuccess: (r) => {
      qc.setQueryData(K.goal, r.goal);
      qc.setQueryData(K.path, r.path);
    },
  });
}
export function useCompletePathItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => api.post<LearningPathDto>(`/learner/path/items/${itemId}/complete`),
    onSuccess: (p) => qc.setQueryData(K.path, p),
  });
}

// ---------- Làm bài ----------
export const startAttempt = (body: StartAttemptInput) => api.post<AttemptPayload>('/learner/attempts', body);
/** Câu tương tự lỗi sai (cùng chủ điểm / Part, độ khó gần) → mở phiên luyện bằng startAttempt({ questionIds }) */
/** Câu luyện của một chủ điểm ngữ pháp (theo tag) → mở phiên /app/practice/session/similar */
export const grammarPractice = (slug: string, count = 10) => api.post<{ questionIds: string[]; title: string }>(`/learner/grammar/${slug}/practice`, { count });
export const similarQuestions = (b: { mistakeIds?: string[]; groupKey?: string; count?: number }) =>
  api.post<{ questionIds: string[]; basis: 'TAG' | 'PART'; targetB: number }>('/learner/mistakes/similar', b);
export const saveAnswers = (id: string, answers: SaveAnswerItem[], timeSpentSec?: number, examState?: ExamStateInput) =>
  api.put<{ savedAt: string; count: number; dropped?: number; examState?: ExamState | null }>(`/learner/attempts/${id}/answers`, { answers, timeSpentSec, examState });
export const submitAttempt = (id: string, answers: SaveAnswerItem[], timeSpentSec?: number, clientInfo?: Record<string, unknown>, examState?: ExamStateInput) =>
  api.post<AttemptPayload>(`/learner/attempts/${id}/submit`, { answers, timeSpentSec, clientInfo, examState });

// useAuthed() gọi trước, không đặt sau && — nếu không, số hook đổi khi id từ undefined → có giá trị (React báo sai thứ tự hook, trang sập)
export const useAttempt = (id?: string) => {
  const authed = useAuthed();
  return useQuery({ queryKey: K.attempt(id ?? ''), queryFn: () => api.get<AttemptPayload>(`/learner/attempts/${id}`), enabled: !!id && authed, staleTime: 0 });
};
export function useStartAttempt() {
  return useMutation({ mutationFn: startAttempt });
}
export function useSaveAnswers(id?: string) {
  return useMutation({ mutationFn: (v: { answers: SaveAnswerItem[]; timeSpentSec?: number }) => saveAnswers(id!, v.answers, v.timeSpentSec) });
}
export function useSubmitAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; answers: SaveAnswerItem[]; timeSpentSec?: number; clientInfo?: Record<string, unknown>; examState?: ExamStateInput }) => submitAttempt(v.id, v.answers, v.timeSpentSec, v.clientInfo, v.examState),
    onSuccess: (r) => {
      qc.setQueryData(K.attempt(r.attempt.id), r);
      ['attempts', 'mistakes', 'review', 'progress', 'today', 'achievements', 'path', 'assignments', 'leaderboard'].forEach((k) => qc.invalidateQueries({ queryKey: ['learner', k] }));
    },
  });
}
export const useAttempts = (params: { examType?: ExamType; testId?: string; mode?: string; pageSize?: number } = {}, enabled = true) => {
  const authed = useAuthed();
  return useQuery({ queryKey: [...K.attempts, params], queryFn: () => api.get<Paged<AttemptSummary>>('/learner/attempts', { pageSize: 50, ...params }), enabled: authed && enabled });
};

// ---------- Lỗi sai ----------
export const useMistakes = (params: { cause?: MistakeCause; part?: string; resolved?: boolean } = {}) =>
  useQuery({
    queryKey: [...K.mistakes, params],
    queryFn: () => api.get<Paged<MistakeDto> | MistakeDto[]>('/learner/mistakes', { pageSize: 200, ...params }).then((r) => (Array.isArray(r) ? r : r.items)),
    enabled: useAuthed(),
  });
export function useUpdateMistake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; note?: string; cause?: MistakeCause; isResolved?: boolean }) => api.patch<MistakeDto>(`/learner/mistakes/${v.id}`, { note: v.note, cause: v.cause, isResolved: v.isResolved }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: K.mistakes });
      qc.invalidateQueries({ queryKey: K.review });
    },
  });
}
export function useDeleteMistake() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.delete(`/learner/mistakes/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: K.mistakes }) });
}

// ---------- Ôn tập SM-2 ----------
// luôn tải lại khi mở trang (lịch ôn đổi theo phút: thẻ Quên hẹn 10 phút) — không dùng bản cache 5 phút
export const useReviewDue = () => useQuery({ queryKey: K.review, queryFn: () => api.get<ReviewDue>('/learner/review/due', { limit: 100 }), enabled: useAuthed(), refetchOnMount: 'always', staleTime: 0 });
export function useReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { cardId?: string; wordId?: string; mistakeId?: string; quality: number; responseMs?: number }) => api.post<ReviewResult>('/learner/review', v),
    onSuccess: () => {
      // 'review' = danh sách thẻ đến hạn: bấm Quên (hẹn 10 phút) phải hiện ngay ở "Ôn N thẻ đến hạn"
      ['progress', 'mistakes', 'vocab', 'path', 'today', 'review'].forEach((k) => qc.invalidateQueries({ queryKey: ['learner', k] }));
    },
  });
}

/** Đặt lại toàn bộ tiến độ từ vựng của tôi (xoá thẻ SRS của từ) */
export function useResetVocab() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ removed: number }>('/learner/vocab/reset', {}),
    // chờ dữ liệu tải lại xong rồi mới gọi onSuccess của nơi dùng (để trang chốt bộ thẻ từ dữ liệu mới)
    onSuccess: () => Promise.all(['progress', 'vocab', 'path', 'today', 'review'].map((k) => qc.invalidateQueries({ queryKey: ['learner', k] }))),
  });
}

// ---------- Từ vựng ----------
export const useVocabTopics = () => useQuery({ queryKey: K.vocabTopics, queryFn: () => api.get<VocabTopic[]>('/learner/vocab/topics') , enabled: useAuthed() });
export const useVocabWords = (topic?: string) => {
  const authed = useAuthed();
  return useQuery({
    queryKey: K.vocabWords(topic ?? ''),
    queryFn: () => api.get<{ topic: { id: string; slug: string; name: string; icon: string; total: number }; words: VocabWordDto[] }>(`/learner/vocab/topics/${topic}/words`),
    enabled: !!topic && authed,
  });
};
export const useMyWords = () => useQuery({ queryKey: K.myWords, queryFn: () => api.get<VocabWordDto[]>('/learner/vocab/my-words'), enabled: useAuthed() });
export function useLearnWords() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { wordIds?: string[]; topicId?: string; headwords?: string[] }) => api.post<{ added: number; limited?: boolean; matched?: number; unknown?: string[] }>('/learner/vocab/learn', v),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learner', 'vocab'] });
      qc.invalidateQueries({ queryKey: K.review });
    },
  });
}

// ---------- Tiến độ, thành tích, BXH ----------
export const useProgress = () => useQuery({ queryKey: K.progress, queryFn: () => api.get<ProgressDto>('/learner/progress'), enabled: useAuthed() });
/** luôn lấy lại khi mở trang — trạng thái "đã xong" đổi sau mỗi lượt học */
export const useToday = () => useQuery({ queryKey: K.today, queryFn: () => api.get<TodayDto>('/learner/today'), enabled: useAuthed(), refetchOnMount: 'always', staleTime: 0 });
export const useAchievements = () => useQuery({ queryKey: K.achievements, queryFn: () => api.get<Achievement[]>('/learner/achievements'), enabled: useAuthed() });
export const useLeaderboard = (period: 'week' | 'month' | 'all' = 'week', scope: 'all' | 'league' = 'all') =>
  useQuery({ queryKey: [...K.leaderboard(period), scope], queryFn: () => api.get<LeaderboardDto>('/learner/leaderboard', { period, limit: 50, scope }), enabled: useAuthed() });

// ---------- Lớp & bài tập ----------
export const useMyClasses = () => useQuery({ queryKey: K.classes, queryFn: () => api.get<ClassRoomDto[]>('/learner/classes'), enabled: useAuthed() });
export const useClassDetail = (id?: string) => {
  const authed = useAuthed();
  return useQuery({ queryKey: K.classDetail(id ?? ''), queryFn: () => api.get<ClassDetailDto>(`/learner/classes/${id}`), enabled: !!id && authed });
};
export const useMyAssignments = () => useQuery({ queryKey: K.assignments, queryFn: () => api.get<MyAssignmentsDto>('/learner/assignments'), enabled: useAuthed() });
/** Phúc khảo bài Viết / Nói đã có điểm */
export function useAppealAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; reason: string }) => api.post<{ ticketId: string }>(`/learner/assignments/${v.id}/appeal`, { reason: v.reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: K.assignments });
      qc.invalidateQueries({ queryKey: ['learner', 'classes'] });
    },
  });
}

/** Nhập mã mời → gửi YÊU CẦU vào lớp (giáo viên duyệt mới vào) */
export function useJoinClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api.post<JoinClassResult>('/learner/classes/join', { code }),
    onSuccess: () => qc.invalidateQueries({ queryKey: JOIN_KEYS.all }),
  });
}

const JOIN_KEYS = { all: ['learner', 'class-join'] as const, open: ['learner', 'class-join', 'open'] as const, mine: ['learner', 'class-join', 'mine'] as const };
/** Lớp đang mở của khoá tôi đã đăng ký (chưa có lớp) */
export const useOpenClasses = (enabled = true) => useQuery({ queryKey: JOIN_KEYS.open, queryFn: () => api.get<OpenClassDto[]>('/learner/classes/open'), enabled });
/** Yêu cầu vào lớp của tôi (đang chờ + kết quả gần đây) — tự làm mới để thấy khi giáo viên duyệt */
export const useMyJoinRequests = (enabled = true) =>
  useQuery({
    queryKey: JOIN_KEYS.mine,
    queryFn: () => api.get<ClassJoinRequestDto[]>('/learner/classes/requests'),
    enabled,
    refetchInterval: (q) => ((q.state.data ?? []).some((r) => r.status === 'PENDING') ? 30_000 : false),
  });
export function useRequestJoinClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { classId: string; note?: string }) => api.post<JoinClassResult>(`/learner/classes/${v.classId}/request`, { note: v.note }),
    onSuccess: () => qc.invalidateQueries({ queryKey: JOIN_KEYS.all }),
  });
}
export function useCancelJoinRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ ok: true }>(`/learner/classes/requests/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: JOIN_KEYS.all }),
  });
}
export function useSubmitAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; content?: string; audioUrl?: string }) => api.post<MyAssignmentState>(`/learner/assignments/${v.id}/submit`, { content: v.content, audioUrl: v.audioUrl }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: K.assignments });
      qc.invalidateQueries({ queryKey: K.classes });
    },
  });
}

// ---------- Thông báo ----------
export const useNotifications = () =>
  useQuery({
    queryKey: K.notifications,
    queryFn: () => api.get<Paged<AppNotification> & { unread: number }>('/learner/notifications', { pageSize: 50 }),
    enabled: useAuthed(),
    refetchInterval: 60_000,
  });
export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.post(`/learner/notifications/${id}/read`), onSuccess: () => qc.invalidateQueries({ queryKey: K.notifications }) });
}
export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => api.post('/learner/notifications/read-all'), onSuccess: () => qc.invalidateQueries({ queryKey: K.notifications }) });
}
export function useDeleteNotification() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.delete(`/learner/notifications/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: K.notifications }) });
}

// ---------- Mục đã lưu ----------
export const useBookmarks = () => useQuery({ queryKey: K.bookmarks, queryFn: () => api.get<BookmarkDto[]>('/learner/bookmarks'), enabled: useAuthed() });
export function useAddBookmark() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { targetType: BookmarkDto['targetType']; targetId: string; note?: string }) => api.post<BookmarkDto>('/learner/bookmarks', v), onSuccess: () => qc.invalidateQueries({ queryKey: K.bookmarks }) });
}
export function useRemoveBookmark() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (idOrTargetId: string) => api.delete(`/learner/bookmarks/${idOrTargetId}`), onSuccess: () => qc.invalidateQueries({ queryKey: K.bookmarks }) });
}

// ---------- Gói ----------
export const useBilling = (opts: { poll?: boolean; enabled?: boolean } = {}) => {
  const authed = useAuthed();
  return useQuery({ queryKey: K.billing, queryFn: () => api.get<BillingDto>('/learner/billing'), enabled: authed && (opts.enabled ?? true), refetchInterval: opts.poll ? 5_000 : false });
};
export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (orderCode: string) => api.post(`/learner/billing/orders/${orderCode}/cancel`), onSuccess: () => qc.invalidateQueries({ queryKey: K.billing }) });
}
export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { planCode: string; method: 'MOMO' | 'VNPAY' | 'CARD' | 'BANK'; couponCode?: string }) => api.post<{ orderCode: string; amount: number; discount: number; status: string; transferNote: string; payTo: PayTo | null }>('/learner/billing/orders', v),
    onSuccess: () => qc.invalidateQueries({ queryKey: K.billing }),
  });
}

// ---------- Luyện tập ----------
export const usePracticeOverview = () =>
  useQuery({ queryKey: ['learner', 'practice-overview'], queryFn: () => api.get<{ byPart: Record<string, number>; total: number }>('/learner/practice/overview'), enabled: useAuthed() });

// ---------- Chép chính tả ----------
export const submitDictation = (body: { passageId: string; typedText: string; segmentIndex?: number; replays?: number; timeSpentSec?: number; assignmentId?: string }) => api.post<DictationResult>('/learner/dictation', body);

// ---------- Nội dung dùng cho trang học viên (catalog) ----------
export const useTests = (params: { examType?: ExamType; kind?: string } = {}) =>
  useQuery({ queryKey: ['catalog', 'tests', params], queryFn: () => api.get<MockTestSummary[]>('/catalog/tests', params) });
export const useTest = (idOrSlug?: string) =>
  useQuery({ queryKey: ['catalog', 'test', idOrSlug], queryFn: () => api.get<MockTestSummary & { kind?: string; sections?: { id: string; name: string; questions: number }[] }>(`/catalog/tests/${idOrSlug}`), enabled: !!idOrSlug });
export const usePartsInfo = (examType: ExamType = 'TOEIC') =>
  useQuery({ queryKey: ['catalog', 'parts-info', examType], queryFn: () => api.get<TestPartInfo[]>('/catalog/tests/parts-info', { examType }), staleTime: Infinity });
export const useGrammarTopics = () => useQuery({ queryKey: ['catalog', 'grammar'], queryFn: () => api.get<GrammarTopic[]>('/catalog/grammar') });
export const usePracticeTasks = (kind: 'writing' | 'speaking', params: { examType?: ExamType; part?: string; limit?: number } = {}, enabled = true) =>
  useQuery({ queryKey: ['catalog', 'practice', kind, params], queryFn: () => api.get<ApiQuestion[]>(`/catalog/practice/${kind}`, params), enabled });
export const useDictationList = () => useQuery({ queryKey: ['catalog', 'dictation'], queryFn: () => api.get<DictationPassage[]>('/catalog/practice/dictation') });
export const useDictationPassage = (id?: string) =>
  useQuery({ queryKey: ['catalog', 'dictation', id], queryFn: () => api.get<DictationPassage>(`/catalog/practice/dictation/${id}`), enabled: !!id });

// ---------- Phiên đăng nhập (dùng chung mọi vai trò) ----------
export interface LoginSession {
  id: string;
  device: string;
  ip?: string;
  lastActiveAt: string;
  current: boolean;
}
export const useSessions = () => {
  const uid = useAuthStore((st) => st.user?.id);
  return useQuery({ queryKey: ['learner', 'sessions', uid], enabled: !!uid, queryFn: () => api.post<LoginSession[]>('/learner/sessions', { refreshToken: tokenStore.get()?.refreshToken }) });
};
export const useRevokeSession = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.delete<{ ok: true }>(`/learner/sessions/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['learner', 'sessions'] }) });
};

// ---------- Ảnh đại diện ----------
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** Thu nhỏ + cắt vuông giữa ảnh còn 256×256 JPEG (≈20 KB) trước khi gửi — ảnh lưu thẳng trong CSDL */
async function shrinkAvatar(file: File, size = 256): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không xử lý được ảnh'))), 'image/jpeg', 0.86));
}

/** Tải ảnh đại diện (≤ 10 MB, tự thu nhỏ) → backend lưu vào users.avatar_url; trả url mới */
export async function uploadAvatar(file: File): Promise<string> {
  if (!AVATAR_TYPES.includes(file.type)) throw new Error('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP');
  if (file.size > 10 * 1024 * 1024) throw new Error('Ảnh tối đa 10 MB');
  const blob = await shrinkAvatar(file);
  const res = await http.post<{ data: { url: string } }>('/learner/uploads/avatar', blob, { headers: { 'Content-Type': 'image/jpeg' } });
  return res.data.data.url;
}

// ---------------- Khoá học theo buổi (trang /courses/:slug) ----------------
export type StudyPlanGoal = { studyDays: number[]; /** ngày có buổi của khoá (cách nhau ≥ 1 ngày nghỉ) */ sessionDays?: number[]; minutesPerDay: number; targetDate: string | null; hasGoal: boolean };
export type StudySessionState = 'done' | 'missed' | 'today' | 'upcoming';
export type StudySession = {
  no: number;
  date: string;
  sectionId: string;
  sectionTitle: string;
  partNo: number;
  partTitle: string | null;
  durationMin: number;
  lessons: { id: string; title: string; type: string; skill: string | null; durationMin: number; completed: boolean; completedAt: string | null }[];
  cups: number;
  total: number;
  completedAt: string | null;
  state: StudySessionState;
  /** Flashcard của buổi (null = buổi không có thẻ) */
  flashcards?: SessionFlashcardSummary | null;
};
/** Số liệu bộ thẻ của một buổi trên bảng lộ trình */
export type SessionFlashcardSummary = {
  /** tổng số thẻ (kể cả thẻ của bài chưa mở) */
  total: number;
  /** số thẻ đã mở để luyện */
  available: number;
  /** đã nhớ (đang ôn ngắt quãng hoặc đã thuộc) */
  learned: number;
  /** đã thuộc (khoảng ôn ≥ 21 ngày) */
  mastered: number;
  /** đến hạn ôn hôm nay */
  due: number;
  /** chưa học lần nào */
  fresh: number;
  /** buổi ôn tập: thẻ lấy từ các buổi liền trước */
  review: boolean;
  /** chưa luyện được: chưa đăng nhập / chưa học khoá / bài của buổi còn khoá */
  locked: boolean;
};
export type StudyPlan = {
  course: { id: string; slug: string; title: string; track: string | null; level: string | null };
  goal: StudyPlanGoal;
  /** Học viên đã học khoá (có ngày theo lịch + tiến độ) */
  enrolled: boolean;
  today: string;
  startDate: string;
  rescheduled: boolean;
  sessions: StudySession[];
  stats: {
    daysLeft: number;
    totalDays: number;
    endDate: string;
    cups: number;
    cupsTotal: number;
    sectionsDone: number;
    sectionsTotal: number;
    sessionsDone: number;
    sessionsTotal: number;
    plannedByToday: number;
    missed: number;
    behindPct: number;
    todaySession: number | null;
    nextSession: number | null;
  };
};
/** Khách xem được (lịch mẫu); học viên kèm tiến độ — key gồm id người dùng để đổi tài khoản không dùng nhầm cache */
export const useStudyPlan = (courseId?: string) => {
  const uid = useAuthStore((st) => st.user?.id ?? 'guest');
  return useQuery({ queryKey: ['learner', 'study-plan', courseId, uid], queryFn: () => api.get<StudyPlan>(`/catalog/courses/${courseId}/plan`), enabled: !!courseId });
};
export function useReschedulePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => api.post<StudyPlan>(`/learner/study-plan/${courseId}/reschedule`),
    onSuccess: (plan) => qc.invalidateQueries({ queryKey: ['learner', 'study-plan', plan.course.id] }),
  });
}

// ---------------- Flashcard theo buổi học (trang /app/courses/:courseId/buoi/:no/flashcard) ----------------
export type CourseCardKind = 'WORD' | 'PHRASE' | 'GRAMMAR' | 'SOUND';
export type CourseCardStatus = 'NEW' | 'LEARNING' | 'REVIEWING' | 'MASTERED';
export interface CourseCard {
  key: string;
  kind: CourseCardKind;
  lessonId: string;
  lessonTitle: string;
  /** buổi chứa thẻ */
  sessionNo: number;
  /** mặt trước: từ (WORD) hoặc tên tình huống / điểm ngữ pháp / quy tắc phát âm (tiếng Việt) */
  front: string;
  ipa?: string;
  pos?: string;
  /** mặt sau: nghĩa (WORD) hoặc mẫu câu / công thức / cách đọc */
  back: string;
  note?: string;
  example?: string;
  /** câu / từ để đọc to; null = không đọc */
  speak: string | null;
  status: CourseCardStatus;
  dueAt: string | null;
  intervalDays: number;
  repetitions: number;
  easeFactor: number;
  /** FSRS */
  stability: number;
  difficulty: number;
  fsrsState: number;
  lastReviewAt: string | null;
  lapses: number;
}
export interface SessionDeck {
  course: { id: string; slug: string; title: string };
  enrolled: boolean;
  session: { no: number; date: string; state: StudySessionState; sectionTitle: string; partTitle: string | null; total: number };
  /** SESSION = thẻ của chính buổi; REVIEW = buổi ôn tập, thẻ lấy từ các buổi liền trước */
  source: 'SESSION' | 'REVIEW';
  reviewFrom: { from: number; to: number } | null;
  lessons: { id: string; title: string; completed: boolean; cards: number }[];
  cards: CourseCard[];
  /** số thẻ thuộc bài chưa mở */
  lockedCards: number;
  /** thẻ của các buổi trước đã đến hạn ôn */
  dueEarlier: CourseCard[];
  summary: SessionFlashcardSummary | null;
}
export const useSessionDeck = (courseId?: string, no?: number) =>
  useQuery({ queryKey: ['learner', 'course-cards', courseId, no], queryFn: () => api.get<SessionDeck>(`/learner/courses/${courseId}/sessions/${no}/cards`), enabled: !!courseId && !!no });
// ---------------- Mức thành thạo + kiểm tra nhanh cuối buổi ----------------
export interface LessonMastery {
  completed: boolean;
  /** điểm bài tập cao nhất (%) */
  score: number | null;
  hasExercises: boolean;
  /** số từ vựng của bài / đã nhớ (flashcard Đã nhớ / Đã thuộc) */
  words: number;
  learned: number;
  /** "Nắm chắc": hoàn thành + bài tập ≥ 80% + nhớ ≥ 80% từ vựng */
  mastered: boolean;
}
export interface CourseMastery {
  masteryPct: number;
  lessons: Record<string, LessonMastery>;
  sessions: { no: number; lessons: number; completed: number; mastered: number; quizAvailable: boolean; quiz: { best: number; attempts: number; passed: boolean } | null }[];
}
export const useCourseMastery = (courseId?: string) =>
  useQuery({ queryKey: ['learner', 'course-mastery', courseId], queryFn: () => api.get<CourseMastery>(`/learner/courses/${courseId}/mastery`), enabled: useAuthed() && !!courseId, staleTime: 30_000 });
export interface SessionQuiz {
  course: { id: string; slug: string; title: string };
  session: { no: number; sectionTitle: string; partTitle: string | null; total: number };
  lessons: { id: string; title: string; completed: boolean }[];
  exercises: (LessonExercise & { lessonTitle: string })[];
  passPct: number;
  best: { best: number; attempts: number } | null;
}
export const useSessionQuiz = (courseId?: string, no?: number) =>
  useQuery({ queryKey: ['learner', 'session-quiz', courseId, no], queryFn: () => api.get<SessionQuiz>(`/learner/courses/${courseId}/sessions/${no}/quiz`), enabled: !!courseId && !!no, staleTime: Infinity, refetchOnWindowFocus: false });
export const submitSessionQuiz = (courseId: string, no: number, scorePct: number) => api.post<{ best: number; attempts: number; passed: boolean }>(`/learner/courses/${courseId}/sessions/${no}/quiz`, { scorePct });

/** Bộ thẻ của một bài — bước Flashcard trong trang bài học */
export interface LessonDeck {
  enrolled: boolean;
  sessionNo: number;
  /** LESSON = từ vựng của chính bài; SESSION = bài không có từ mới → từ vựng của buổi chứa bài */
  scope: 'LESSON' | 'SESSION';
  cards: CourseCard[];
  lockedCards: number;
}
export const useLessonDeck = (courseId?: string, lessonId?: string, enabled = true) =>
  useQuery({ queryKey: ['learner', 'course-cards', courseId, 'lesson', lessonId], queryFn: () => api.get<LessonDeck>(`/learner/courses/${courseId}/lessons/${lessonId}/cards`), enabled: enabled && !!courseId && !!lessonId });
export function useCourseCardReview(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { key: string; quality: number }) => api.post<CourseCard & { savedToNotes?: boolean; forgot?: number }>(`/learner/courses/${courseId}/cards/review`, v),
    // làm mới số liệu khi xong phiên (trang gọi invalidate) — không làm mới sau từng thẻ để bộ thẻ đang học không bị xáo
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['learner', 'progress'] });
      // quên từ 2 lần trở lên → máy chủ đã thêm vào "Từ cần nhớ"
      if (r.savedToNotes) {
        qc.invalidateQueries({ queryKey: ['learner', 'reading', 'words'] });
        toast.info(`Đã thêm "${r.front}" vào Từ cần nhớ`, `Bạn đã quên từ này ${r.forgot ?? 2} lần — từ được đưa vào sổ từ để ôn thêm.`);
      }
    },
  });
}
export function useInvalidateCourseCards() {
  const qc = useQueryClient();
  return (courseId: string) => {
    qc.invalidateQueries({ queryKey: ['learner', 'course-cards', courseId] });
    qc.invalidateQueries({ queryKey: ['learner', 'study-plan', courseId] });
    qc.invalidateQueries({ queryKey: ['learner', 'course-mastery', courseId] });
  };
}
