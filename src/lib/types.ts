export type TeachingMode = "board" | "projector";

export type SignalKind = "lost" | "fast" | "example";

export type SessionPhase = "live" | "exit_check" | "ended";

export type ClassStatusLevel = "on_track" | "watch" | "group_alert";

export type DifficultyBand = "Easy" | "Medium" | "Hardest";

export interface TopicConfig {
  index: number;
  title: string;
  hint?: string;
}

export interface TopicSignals {
  lost: number;
  fast: number;
  example: number;
}

export interface PulsePoint {
  timestamp: number;
  intensity: number;
  totalSignals: number;
  label: string;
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

export interface TeacherPublicState {
  sessionId: string;
  code: string;
  subject: string;
  teachingMode: TeachingMode;
  smallRoomScaling: boolean;
  phase: SessionPhase;
  createdAt: number;
  endedAt: number | null;
  currentTopicIndex: number;
  topics: TopicConfig[];
  totalJoined: number;
  recentJoinBurst: number;
  pausedForExample: boolean;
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
  phase: SessionPhase;
  currentTopicIndex: number;
  currentTopic: TopicConfig | null;
  topics: TopicConfig[];
  totalJoined: number;
  hasSubmittedCurrentTopic: boolean;
  submittedSignalKind: SignalKind | null;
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
