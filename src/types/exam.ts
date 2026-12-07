export type QuestionType = "mcq" | "fill_blank" | "true_false" | "short_answer";

export type DifficultyLevel = "foundational" | "standard" | "challenging";

export interface SyllabusImageInput {
  id: string;
  name: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
  dataBase64: string;
  sizeBytes: number;
}

export interface QuestionCounts {
  mcq: number;
  fillBlank: number;
  trueFalse: number;
  shortAnswer: number;
}

export interface McqQuestion {
  id: string;
  type: "mcq";
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  marks: number;
  explanation: string;
}

export interface FillBlankQuestion {
  id: string;
  type: "fill_blank";
  topic: string;
  promptBefore: string;
  promptAfter: string;
  acceptedAnswers: string[];
  marks: number;
  explanation: string;
}

export interface TrueFalseQuestion {
  id: string;
  type: "true_false";
  topic: string;
  statement: string;
  correctAnswer: boolean;
  marks: number;
  explanation: string;
}

export interface ShortAnswerQuestion {
  id: string;
  type: "short_answer";
  topic: string;
  question: string;
  modelAnswer: string;
  keyPoints: string[];
  marks: number;
  explanation: string;
}

export type ExamQuestion =
  | McqQuestion
  | FillBlankQuestion
  | TrueFalseQuestion
  | ShortAnswerQuestion;

export interface GeneratedExam {
  id: string;
  examTitle: string;
  subject: string;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  instructions: string;
  syllabusPreview: string;
  createdAt: string;
  questions: ExamQuestion[];
  totalMarks: number;
}

export type AnswerMap = Record<string, string | number | boolean | null>;

export interface QuestionGradeResult {
  questionId: string;
  type: QuestionType;
  topic: string;
  earnedMarks: number;
  maxMarks: number;
  status: "correct" | "partial" | "incorrect" | "skipped";
  userAnswerDisplay: string;
  correctAnswerDisplay: string;
  feedback: string;
}

export interface SectionSummary {
  type: QuestionType;
  label: string;
  earnedMarks: number;
  maxMarks: number;
  percentage: number;
  correctCount: number;
  totalCount: number;
}

export interface TopicSummary {
  topic: string;
  earnedMarks: number;
  maxMarks: number;
  percentage: number;
}

export interface GradedExamReport {
  examId: string;
  examTitle: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  gradeLetter: string;
  passed: boolean;
  answeredCount: number;
  totalQuestions: number;
  summaryFeedback: string;
  sectionSummaries: SectionSummary[];
  topicSummaries: TopicSummary[];
  results: QuestionGradeResult[];
  gradedAt: string;
}

export interface SavedExamRecord {
  exam: GeneratedExam;
  lastReport?: GradedExamReport;
}
