export type TeachingMode = "board" | "projector";

export type LectureType = "normal" | "coding" | "revision";

export type SignalKind = "lost" | "fast" | "example" | "got_it";

export type SessionPhase = "live" | "exit_check" | "ended";

export type ClassStatusLevel = "on_track" | "watch" | "group_alert";

export type DifficultyBand = "Easy" | "Medium" | "Hardest";

export interface AutoRulesConfig {
  autoPauseNudge: boolean;
  autoPushStudyCard: boolean;
}

export interface LectureButtonPreset {
  kind: SignalKind;
  label: string;
  subtitle: string;
  tone: "rose" | "amber" | "indigo" | "emerald";
}

export interface TopicConfig {
  index: number;
  title: string;
  hint?: string;
}

export interface TopicSignals {
  lost: number;
  fast: number;
  example: number;
  got_it?: number;
}

export interface PulsePoint {
  timestamp: number;
  intensity: number;
  totalSignals: number;
  label: string;
}

export interface QuickCheckQuestion {
  topicIndex: number;
  topicTitle: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: "gemini" | "curated";
  launchedAt: number;
}

export interface QuickCheckAggregate {
  topicIndex: number;
  totalAnswered: number;
  correctCount: number;
  accuracyPct: number;
}

export interface PrivacyShieldView {
  statusLevel: ClassStatusLevel;
  headline: string;
  subtext: string;
  hideExactNumbers: boolean;
  isGroupAlert: boolean;
  totalJoined: number;
  strugglingCountExact: number;
  understandingCountExact: number;
  strugglePctExact: number;
  visibleStrugglingCount: number | null;
  visibleUnderstandingCount: number | null;
  visibleSignals: TopicSignals | null;
}

export interface TopicSnapshot {
  index: number;
  title: string;
  hint?: string;
  totalJoinedAtEnd: number;
  strugglingCount: number;
  understandingCount: number;
  signals: TopicSignals;
  strugglePct: number;
  flaggedForReview: boolean;
  flagReasons: string[];
  exitCheckVotes: number;
  quickCheckAnswered: number;
  quickCheckCorrect: number;
  verifiedAccuracyPct: number | null;
  difficultyScore: number;
  difficultyBand: DifficultyBand;
}

export interface FlaggedTopicItem {
  index: number;
  title: string;
  priority: "Critical" | "High" | "Moderate";
  difficultyScore: number;
  strugglingCount: number;
  strugglePct: number;
  exitCheckVotes: number;
  reasons: string[];
}

export interface EndOfClassAnalytics {
  topics: TopicSnapshot[];
  flaggedTopics: FlaggedTopicItem[];
  hardestTopicTitle: string | null;
  exitCheckTotalVotes: number;
  exitCheckClearVotes: number;
  overallUnderstandingPct: number;
  perceivedClarityPct: number;
  verifiedUnderstandingPct: number | null;
  quickCheckTotalResponses: number;
}

export interface TextbookRecommendation {
  title: string;
  authors: string;
  chapterHint: string;
  whyItHelps: string;
}

export interface StudyGuidePayload {
  subject: string;
  topic: string;
  source: "gemini" | "curated";
  summary: string;
  intuitionExample: string;
  keyTakeaways: string[];
  textbooks: TextbookRecommendation[];
}

export interface RecapStep {
  minuteRange: string;
  focusTopic: string;
  action: string;
}

export interface RecapPlanPayload {
  subject: string;
  source: "gemini" | "curated";
  totalMinutes: 4;
  steps: RecapStep[];
  googleCalendarUrl: string;
}

export interface MultiClassTrendEntry {
  sessionId: string;
  code: string;
  subject: string;
  endedAt: number;
  totalJoined: number;
  avgUnderstandingPct: number;
  hardestTopic: string;
  flaggedCount: number;
}

export interface CourseClassRecord {
  sessionId: string;
  code: string;
  subject: string;
  endedAt: number;
  totalJoined: number;
  overallUnderstandingPct: number;
  verifiedUnderstandingPct: number | null;
  hardestTopic: string | null;
  flaggedTopicTitles: string[];
  confusedTopics: Array<{
    title: string;
    strugglePct: number;
    strugglingCount: number;
  }>;
}

export interface SubjectCourseMemory {
  subjectKey: string;
  subjectName: string;
  sessionCount: number;
  lastEndedAt: number;
  lastHardestTopic: string | null;
  lastFlaggedTopics: string[];
  trapTopics: Array<{
    title: string;
    occurrences: number;
    avgStrugglePct: number;
  }>;
  recentClasses: CourseClassRecord[];
  markdownSummary: string;
}

export interface TeacherPublicState {
  sessionId: string;
  code: string;
  subject: string;
  teachingMode: TeachingMode;
  lectureType: LectureType;
  autoRules: AutoRulesConfig;
  smallRoomScaling: boolean;
  phase: SessionPhase;
  createdAt: number;
  endedAt: number | null;
  currentTopicIndex: number;
  topics: TopicConfig[];
  totalJoined: number;
  recentJoinBurst: number;
  pausedForExample: boolean;
  autoPauseNudgeActive: boolean;
  autoPushedStudyTopicIndex: number | null;
  activeQuickCheck: QuickCheckQuestion | null;
  quickCheckAggregate: QuickCheckAggregate | null;
  privacyShield: PrivacyShieldView;
  completedTopics: TopicSnapshot[];
  pulseHistory: PulsePoint[];
  exitCheckTotalVotes: number;
  exitCheckClearVotes: number;
  endAnalytics: EndOfClassAnalytics | null;
  multiClassTrends: MultiClassTrendEntry[];
}

export interface StudentPublicState {
  sessionId: string;
  code: string;
  subject: string;
  lectureType: LectureType;
  phase: SessionPhase;
  currentTopicIndex: number;
  currentTopic: TopicConfig | null;
  topics: TopicConfig[];
  totalJoined: number;
  hasSubmittedCurrentTopic: boolean;
  submittedSignalKind: SignalKind | null;
  autoPushedStudyTopicIndex: number | null;
  activeQuickCheck: Omit<QuickCheckQuestion, "correctIndex" | "explanation"> | null;
  hasSubmittedQuickCheck: boolean;
  quickCheckResult: {
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  } | null;
  hasSubmittedExitCheck: boolean;
  exitCheckChoice: "clear" | number | null;
}

export type DemoActionKind =
  | "join_25"
  | "confused_1"
  | "confused_5"
  | "fast_5"
  | "example_5"
  | "simulate_exit_check"
  | "reset_current_topic";
