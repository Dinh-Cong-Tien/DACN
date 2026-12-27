// ==========================================
// ORBILINGO SHARED TYPES & INTERFACES
// ==========================================

export type ExamType = 'TOEIC' | 'VSTEP';

export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export type SkillType = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING' | 'VOCABULARY' | 'GRAMMAR';

export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_BLANK'
  | 'MATCHING'
  | 'ESSAY'
  | 'SPEAKING_AUDIO'
  /** Bài nói ghi âm (tên enum trong CSDL) */
  | 'SPEAKING_RESPONSE';

/** Cấu hình bài tự luận / bài nói (question.task_config) */
export interface ITaskConfig {
  title?: string;
  minutes?: number;
  /** Viết: số từ tối thiểu */
  minWords?: number;
  /** Nói: giây chuẩn bị, giây trả lời tối đa */
  prepSec?: number;
  responseSec?: number;
}

export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADING' | 'COMPLETED' | 'EXPIRED';

export type MistakePrimaryCause =
  | 'GRAMMAR_MISUNDERSTANDING'
  | 'VOCABULARY_DEFICIT'
  | 'LISTENING_MISHEARD'
  | 'READING_MISINTERPRETATION'
  | 'TIME_PRESSURE'
  | 'CARELESS_MISTAKE'
  | 'UNCLASSIFIED';

export type ReviewStatus = 'LEARNING' | 'REVIEWING' | 'MASTERED';

// ==========================================
// USER & AUTH
// ==========================================
export interface IUser {
  id: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  streakCount: number;
  lastStudyAt?: string | null;
  profile?: IUserProfile | null;
}

export interface IUserProfile {
  fullName: string;
  avatarUrl?: string | null;
  phoneNumber?: string | null;
  dateOfBirth?: string | null;
  bio?: string | null;
}

export interface IAuthResponse {
  user: IUser;
  accessToken: string;
}

// ==========================================
// QUESTION & PASSAGE
// ==========================================
export interface IQuestionOption {
  key: string;   // 'A', 'B', 'C', 'D'
  text: string;  // Nội dung lựa chọn
}

export interface IQuestion {
  id: string;
  examType: ExamType;
  type: QuestionType;
  skillType: SkillType;
  partOrSkill: string;
  level: string;
  stem: string;
  options: IQuestionOption[];
  correctAnswer: { key: string } | string | string[];
  explanation?: string | null;
  /** Câu chưa có lời giải: câu then chốt trong bài đọc / lời thoại chứa ý của đáp án đúng (tự tìm, chỉ khi xem lại bài) */
  evidence?: { sentences: string[]; keywords: string[]; confidence: number; kind?: 'ANSWER' | 'CONTEXT' } | null;
  difficulty: number;
  tags: string[];
  passageId?: string | null;
  passage?: IPassage | null;
  orderInPassage?: number;
  /** Ảnh gắn với câu (vd. VSTEP Speaking Part 3) */
  imageUrl?: string | null;
  /** Bài Viết / Nói: tiêu đề, thời gian, số từ tối thiểu, thời gian chuẩn bị */
  taskConfig?: ITaskConfig | null;
  /** Bản dịch câu hỏi + phương án (chỉ khi xem lại bài) */
  translationVi?: string | null;
  /** Script nghe = lời đọc trong audio của câu (chỉ khi xem lại bài): P1 4 câu mô tả, P2 câu hỏi + 3 câu đáp, P3/P4 lời thoại + phần đọc câu hỏi */
  script?: IScript | null;
}

export interface IScript {
  /** audio = chép từ file audio của câu; text = dựng từ câu hỏi + phương án (câu chưa có bản chép audio) */
  source: 'audio' | 'text';
  lines: IScriptLine[];
}

export interface IScriptLine {
  /** (A) / Câu hỏi / Câu 32 / Man / Woman */
  label?: string;
  en: string;
  vi?: string;
  kind?: 'question' | 'option' | 'talk';
}

export interface IPassage {
  id: string;
  examType: ExamType;
  partOrSkill: string;
  title?: string | null;
  content: string;
  audioUrl?: string | null;
  imageUrl?: string | null;
  /** Câu nghe không có tệp audio: lời máy đọc (text-to-speech) */
  speakText?: string | null;
}

// ==========================================
// EXAM & ATTEMPTS
// ==========================================
export interface IMockTest {
  id: string;
  title: string;
  slug: string;
  examType: ExamType;
  targetLevel?: string | null;
  durationMinutes: number;
  totalQuestions: number;
  sections: IMockTestSection[];
}

export interface IMockTestSection {
  id: string;
  name: string;
  skillType: SkillType;
  durationMins?: number | null;
  orderIndex: number;
  questions: IQuestion[];
}

export interface IExamAttemptAnswer {
  questionId: string;
  selectedKey?: string;
  textAnswer?: string;
  answeredAt: string;
  isFlagged?: boolean;
}

export interface IExamAttempt {
  id: string;
  userId: string;
  testId: string;
  status: AttemptStatus;
  answers: Record<string, IExamAttemptAnswer>;
  score?: number | null;
  listeningScore?: number | null;
  readingScore?: number | null;
  writingScore?: number | null;
  speakingScore?: number | null;
  correctCount?: number | null;
  totalCount: number;
  timeSpentSec: number;
  startedAt: string;
  submittedAt?: string | null;
  weakSkills?: Record<string, number> | null;
}

// ==========================================
// ERROR INTELLIGENCE & MISTAKE NOTEBOOK
// ==========================================
export interface IMistakeItem {
  id: string;
  userId: string;
  questionId: string;
  question: IQuestion;
  userWrongAnswer: any;
  mistakeCount: number;
  sourceContext: string;
  primaryCause: MistakePrimaryCause;
  grammarTopicTag?: string | null;
  notes?: string | null;
  isResolved: boolean;
  nextReviewAt: string;
}

// ==========================================
// SPACED REPETITION (SRS)
// ==========================================
export interface ISrsItem {
  id: string;
  userId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  lastReviewedAt?: string | null;
}

export interface ISrsCalculateResult {
  intervalDays: number;
  repetitions: number;
  easeFactor: number;
  nextReviewAt: Date;
}
export * from './dictionary';
export * from './course-reco';
export * from './shadowing';
export * from './classJoin';
