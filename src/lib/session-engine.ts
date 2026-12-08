import crypto from "node:crypto";
import { buildSubjectCourseMemory, normalizeSubjectKey } from "./course-memory";
import { buildEndOfClassAnalytics, type RawTopicRecord } from "./difficulty-analytics";
import { computeStrugglePct, evaluatePrivacyShield } from "./privacy-shield";
import { runSessionDemoAction } from "./session-demo";
import {
  evictExpiredSessions,
  fanOutSessionState,
  generateRoomCode,
  getStore,
  type InternalSession,
  MAX_COURSE_RECORDS_PER_SUBJECT,
  MAX_PULSE_POINTS,
  MAX_TRENDS,
  resetStoreForTests,
  saveStoreToDisk,
  subscribeToSession,
} from "./session-store";
import type {
  AutoRulesConfig,
  CourseClassRecord,
  DemoActionKind,
  LectureType,
  MultiClassTrendEntry,
  QuickCheckAggregate,
  QuickCheckQuestion,
  SignalKind,
  StudentPublicState,
  SubjectCourseMemory,
  TeacherPublicState,
  TeachingMode,
  TopicConfig,
  TopicSnapshot,
} from "./types";

export { resetStoreForTests, subscribeToSession };

function appendPulsePoint(session: InternalSession, label: string): void {
  const totalJoined = session.joinedDevices.size;
  const struggling = session.activeTopicStrugglingDevices.size;
  const intensity =
    totalJoined > 0 ? Math.min(100, Math.round((struggling / totalJoined) * 100)) : 0;

  session.pulseHistory.push({
    timestamp: Date.now(),
    intensity,
    totalSignals: struggling,
    label,
  });

  if (session.pulseHistory.length > MAX_PULSE_POINTS) {
    session.pulseHistory.splice(0, session.pulseHistory.length - MAX_PULSE_POINTS);
  }
}

function evaluateAutoRules(session: InternalSession): {
  autoPauseNudgeActive: boolean;
  autoPushedStudyTopicIndex: number | null;
} {
  const totalJoined = session.joinedDevices.size;
  if (totalJoined === 0 || session.phase !== "live") {
    return {
      autoPauseNudgeActive: false,
      autoPushedStudyTopicIndex: session.autoPushedStudyTopicIndex,
    };
  }

  const fastPct = computeStrugglePct(totalJoined, session.activeTopicSignals.fast);
  const examplePct = computeStrugglePct(totalJoined, session.activeTopicSignals.example);
  const minThreshold = session.smallRoomScaling && totalJoined < 10 ? 2 : 3;

  const autoPauseNudgeActive =
    session.autoRules.autoPauseNudge &&
    session.activeTopicSignals.fast >= minThreshold &&
    fastPct >= 25;

  let pushed = session.autoPushedStudyTopicIndex;
  if (
    session.autoRules.autoPushStudyCard &&
    session.activeTopicSignals.example >= minThreshold &&
    examplePct >= 20
  ) {
    pushed = session.currentTopicIndex;
    session.autoPushedStudyTopicIndex = pushed;
  }

  return { autoPauseNudgeActive, autoPushedStudyTopicIndex: pushed };
}

function buildQuickCheckAggregate(session: InternalSession): QuickCheckAggregate | null {
  const qc = session.activeQuickCheck;
  if (!qc) return null;
  const votes = session.quickCheckVotesByTopic.get(qc.topicIndex);
  const totalAnswered = votes?.size ?? 0;
  let correctCount = 0;
  if (votes) {
    for (const selected of votes.values()) {
      if (selected === qc.correctIndex) correctCount += 1;
    }
  }
  const accuracyPct =
    totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 1000) / 10 : 0;
  return { topicIndex: qc.topicIndex, totalAnswered, correctCount, accuracyPct };
}

function buildExitVoteCounts(session: InternalSession): Map<number, number> {
  const counts = new Map<number, number>();
  for (const choice of session.exitCheckVotesByDevice.values()) {
    if (typeof choice === "number") {
      counts.set(choice, (counts.get(choice) ?? 0) + 1);
    }
  }
  return counts;
}

function getCompletedTopicSnapshots(session: InternalSession): TopicSnapshot[] {
  const exitVotes = buildExitVoteCounts(session);
  const completedRecords = Array.from(session.completedTopicRecords.values()).sort(
    (a, b) => a.config.index - b.config.index
  );
  if (completedRecords.length === 0) return [];

  const withExit = completedRecords.map((rec) => ({
    ...rec,
    exitCheckVotes: exitVotes.get(rec.config.index) ?? rec.exitCheckVotes,
  }));
  return buildEndOfClassAnalytics(withExit, 0).topics;
}

/**
 * Projects the privacy-shielded TeacherPublicState view for a classroom room code.
 */
export function getTeacherPublicState(code: string): TeacherPublicState | null {
  const store = getStore();
  const session = store.sessionsByCode.get(code.toUpperCase());
  if (!session) return null;

  const currentTopic = session.topics[session.currentTopicIndex] ?? session.topics[0];
  const privacyShield = evaluatePrivacyShield({
    totalJoined: session.joinedDevices.size,
    strugglingCount: session.activeTopicStrugglingDevices.size,
    signals: session.activeTopicSignals,
    currentTopicTitle: currentTopic?.title ?? "Current Topic",
    smallRoomScaling: session.smallRoomScaling,
  });

  const autoState = evaluateAutoRules(session);
  let exitCheckClearVotes = 0;
  for (const choice of session.exitCheckVotesByDevice.values()) {
    if (choice === "clear") exitCheckClearVotes += 1;
  }

  return {
    sessionId: session.sessionId,
    code: session.code,
    subject: session.subject,
    teachingMode: session.teachingMode,
    lectureType: session.lectureType,
    autoRules: { ...session.autoRules },
    smallRoomScaling: session.smallRoomScaling,
    phase: session.phase,
    createdAt: session.createdAt,
    endedAt: session.endedAt,
    currentTopicIndex: session.currentTopicIndex,
    topics: session.topics,
    totalJoined: session.joinedDevices.size,
    recentJoinBurst: session.recentJoinBurst,
    pausedForExample: session.pausedForExample,
    autoPauseNudgeActive: autoState.autoPauseNudgeActive,
    autoPushedStudyTopicIndex: autoState.autoPushedStudyTopicIndex,
    activeQuickCheck: session.activeQuickCheck,
    quickCheckAggregate: buildQuickCheckAggregate(session),
    privacyShield,
    completedTopics: getCompletedTopicSnapshots(session),
    pulseHistory: [...session.pulseHistory],
    exitCheckTotalVotes: session.exitCheckVotesByDevice.size,
    exitCheckClearVotes,
    endAnalytics: session.endAnalytics,
    multiClassTrends: [...store.trends],
  };
}

/**
 * Projects the anonymous StudentPublicState view for a specific Device ID without
 * ever leaking Quick Check answers prior to submission.
 */
export function getStudentPublicState(code: string, deviceId?: string | null): StudentPublicState | null {
  const store = getStore();
  const session = store.sessionsByCode.get(code.toUpperCase());
  if (!session) return null;

  const currentTopic = session.topics[session.currentTopicIndex] ?? null;
  const submittedSignalKind = deviceId
    ? session.activeTopicSubmittedDevices.get(deviceId) ?? null
    : null;
  const exitCheckChoice = deviceId
    ? session.exitCheckVotesByDevice.get(deviceId) ?? null
    : null;

  const qc = session.activeQuickCheck;
  const qcSelected =
    qc && deviceId ? session.quickCheckVotesByTopic.get(qc.topicIndex)?.get(deviceId) ?? null : null;

  return {
    sessionId: session.sessionId,
    code: session.code,
    subject: session.subject,
    lectureType: session.lectureType,
    phase: session.phase,
    currentTopicIndex: session.currentTopicIndex,
    currentTopic,
    topics: session.topics,
    totalJoined: session.joinedDevices.size,
    hasSubmittedCurrentTopic: submittedSignalKind !== null,
    submittedSignalKind,
    autoPushedStudyTopicIndex: session.autoPushedStudyTopicIndex,
    activeQuickCheck: qc
      ? {
          topicIndex: qc.topicIndex,
          topicTitle: qc.topicTitle,
          question: qc.question,
          options: qc.options,
          source: qc.source,
          launchedAt: qc.launchedAt,
        }
      : null,
    hasSubmittedQuickCheck: qcSelected !== null,
    quickCheckResult:
      qc && qcSelected !== null
        ? {
            selectedIndex: qcSelected,
            correctIndex: qc.correctIndex,
            isCorrect: qcSelected === qc.correctIndex,
            explanation: qc.explanation,
          }
        : null,
    hasSubmittedExitCheck: exitCheckChoice !== null,
    exitCheckChoice,
  };
}

function broadcastSessionUpdate(code: string): void {
  fanOutSessionState(code, getTeacherPublicState(code));
}

/**
 * Creates a new live classroom session and returns its initial TeacherPublicState.
 */
export function createSession(params: {
  subject: string;
  teachingMode: TeachingMode;
  lectureType?: LectureType;
  autoRules?: AutoRulesConfig;
  smallRoomScaling?: boolean;
  topics: Array<{ title: string; hint?: string }>;
}): TeacherPublicState {
  const store = getStore();
  const now = Date.now();
  evictExpiredSessions(store, now);

  const code = generateRoomCode(store.sessionsByCode);
  const topics: TopicConfig[] = params.topics.map((t, index) => ({
    index,
    title: t.title,
    hint: t.hint,
  }));

  const session: InternalSession = {
    sessionId: crypto.randomUUID(),
    code,
    subject: params.subject,
    teachingMode: params.teachingMode,
    lectureType: params.lectureType ?? "normal",
    autoRules: params.autoRules ?? { autoPauseNudge: true, autoPushStudyCard: true },
    smallRoomScaling: Boolean(params.smallRoomScaling),
    phase: "live",
    createdAt: now,
    updatedAt: now,
    endedAt: null,
    currentTopicIndex: 0,
    topics,
    joinedDevices: new Set(),
    recentJoinBurst: 0,
    pausedForExample: false,
    autoPushedStudyTopicIndex: null,
    activeTopicSubmittedDevices: new Map(),
    activeTopicStrugglingDevices: new Set(),
    activeTopicSignals: { lost: 0, fast: 0, example: 0, got_it: 0 },
    completedTopicRecords: new Map(),
    activeQuickCheck: null,
    quickCheckVotesByTopic: new Map(),
    exitCheckVotesByDevice: new Map(),
    pulseHistory: [
      {
        timestamp: now,
        intensity: 4,
        totalSignals: 0,
        label: `Class started: ${topics[0]?.title ?? params.subject}`,
      },
    ],
    endAnalytics: null,
  };

  store.sessionsByCode.set(code, session);
  const state = getTeacherPublicState(code);
  if (!state) throw new Error("Failed to initialize session state");
  return state;
}

/**
 * Updates live teaching mode, lecture preset, small-room scaling, or Auto-Rules.
 */
export function updateSessionMode(
  code: string,
  updates: {
    teachingMode?: TeachingMode;
    lectureType?: LectureType;
    smallRoomScaling?: boolean;
    autoRules?: Partial<AutoRulesConfig>;
  }
): TeacherPublicState | null {
  const store = getStore();
  const upper = code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return null;

  if (updates.teachingMode) session.teachingMode = updates.teachingMode;
  if (updates.lectureType) session.lectureType = updates.lectureType;
  if (typeof updates.smallRoomScaling === "boolean") {
    session.smallRoomScaling = updates.smallRoomScaling;
  }
  if (updates.autoRules) {
    if (typeof updates.autoRules.autoPauseNudge === "boolean") {
      session.autoRules.autoPauseNudge = updates.autoRules.autoPauseNudge;
    }
    if (typeof updates.autoRules.autoPushStudyCard === "boolean") {
      session.autoRules.autoPushStudyCard = updates.autoRules.autoPushStudyCard;
    }
  }

  session.updatedAt = Date.now();
  broadcastSessionUpdate(upper);
  return getTeacherPublicState(upper);
}

/**
 * Deduplicates and registers a student's unique Device ID in O(1) time.
 */
export function joinDevice(
  code: string,
  deviceId: string
): { newlyJoined: boolean; studentState: StudentPublicState } | null {
  const store = getStore();
  const upper = code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return null;

  if (session.phase === "ended") {
    const state = getStudentPublicState(upper, deviceId);
    return state ? { newlyJoined: false, studentState: state } : null;
  }

  const alreadyJoined = session.joinedDevices.has(deviceId);
  if (!alreadyJoined) {
    session.joinedDevices.add(deviceId);
    session.recentJoinBurst += 1;
    session.updatedAt = Date.now();
    broadcastSessionUpdate(upper);
  }

  const studentState = getStudentPublicState(upper, deviceId);
  return studentState ? { newlyJoined: !alreadyJoined, studentState } : null;
}

export type SubmitSignalResult =
  | { ok: true; studentState: StudentPublicState }
  | { ok: false; status: 404 | 409 | 400; error: string };

function applyDeviceSignal(
  session: InternalSession,
  deviceId: string,
  signal: SignalKind
): void {
  session.activeTopicSubmittedDevices.set(deviceId, signal);
  if (signal === "got_it") {
    session.activeTopicSignals.got_it = (session.activeTopicSignals.got_it ?? 0) + 1;
    return;
  }
  session.activeTopicStrugglingDevices.add(deviceId);
  session.activeTopicSignals[signal] += 1;
}

/**
 * Records an anonymous student pulse signal for the active topic, enforcing
 * 1-submission-per-device-per-topic locking and recomputing Auto-Rules.
 */
export function submitSignal(params: {
  code: string;
  deviceId: string;
  signal: SignalKind;
  topicIndex: number;
}): SubmitSignalResult {
  const store = getStore();
  const upper = params.code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return { ok: false, status: 404, error: "Class session not found" };
  if (session.phase !== "live") {
    return { ok: false, status: 409, error: "Class is no longer accepting live topic pulses" };
  }
  if (params.topicIndex !== session.currentTopicIndex) {
    return {
      ok: false,
      status: 409,
      error: "Topic changed before submission completed — unlocked for the current topic",
    };
  }

  session.joinedDevices.add(params.deviceId);
  if (session.activeTopicSubmittedDevices.has(params.deviceId)) {
    return {
      ok: false,
      status: 409,
      error: `Recorded for Topic ${session.currentTopicIndex + 1} — unlocks on next topic`,
    };
  }

  applyDeviceSignal(session, params.deviceId, params.signal);
  session.updatedAt = Date.now();

  const topicTitle = session.topics[session.currentTopicIndex]?.title ?? "Topic";
  appendPulsePoint(
    session,
    params.signal === "got_it"
      ? `${topicTitle}: +1 positive confirmation`
      : `${topicTitle}: +1 ${params.signal}`
  );
  evaluateAutoRules(session);
  broadcastSessionUpdate(upper);

  const studentState = getStudentPublicState(upper, params.deviceId);
  return studentState
    ? { ok: true, studentState }
    : { ok: false, status: 404, error: "Class session not found" };
}

function snapshotCurrentTopic(session: InternalSession, explicitFlagReason?: string): void {
  const idx = session.currentTopicIndex;
  const config = session.topics[idx];
  if (!config) return;

  const existing = session.completedTopicRecords.get(idx);
  const strugglingCount = session.activeTopicStrugglingDevices.size;
  const totalJoined = session.joinedDevices.size;

  const qcVotes = session.quickCheckVotesByTopic.get(idx);
  const qcAnswered = qcVotes?.size ?? 0;
  let qcCorrect = 0;
  if (qcVotes && session.activeQuickCheck?.topicIndex === idx) {
    for (const choice of qcVotes.values()) {
      if (choice === session.activeQuickCheck.correctIndex) qcCorrect += 1;
    }
  }

  const reasons = new Set<string>(existing?.flagReasons ?? []);
  if (explicitFlagReason) reasons.add(explicitFlagReason);
  if (strugglingCount > 0 && reasons.size === 0) {
    reasons.add(
      `${strugglingCount} student${strugglingCount === 1 ? "" : "s"} quietly signaled confusion during lecture`
    );
  }

  session.completedTopicRecords.set(idx, {
    config,
    totalJoinedAtEnd: Math.max(existing?.totalJoinedAtEnd ?? 0, totalJoined),
    strugglingCount: Math.max(existing?.strugglingCount ?? 0, strugglingCount),
    signals: {
      lost: Math.max(existing?.signals.lost ?? 0, session.activeTopicSignals.lost),
      fast: Math.max(existing?.signals.fast ?? 0, session.activeTopicSignals.fast),
      example: Math.max(existing?.signals.example ?? 0, session.activeTopicSignals.example),
      got_it: Math.max(existing?.signals.got_it ?? 0, session.activeTopicSignals.got_it ?? 0),
    },
    flaggedForReview:
      Boolean(existing?.flaggedForReview) || Boolean(explicitFlagReason) || strugglingCount > 0,
    flagReasons: Array.from(reasons),
    exitCheckVotes: existing?.exitCheckVotes ?? 0,
    quickCheckAnswered: Math.max(existing?.quickCheckAnswered ?? 0, qcAnswered),
    quickCheckCorrect: Math.max(existing?.quickCheckCorrect ?? 0, qcCorrect),
  });
}

export type CheckInResult =
  | { status: "requires_confirmation" | "paused_for_example" | "advanced" | "ready_for_exit_check"; teacherState: TeacherPublicState };

/**
 * Executes the smart Check In & Next Topic gate: pauses or flags when Group Alert
 * is active, silently flags topics with quiet votes, and unlocks student phones.
 */
export function checkInNextTopic(
  code: string,
  action: "auto" | "pause_example" | "advance_and_flag"
): CheckInResult | null {
  const store = getStore();
  const upper = code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return null;

  const currentTitle = session.topics[session.currentTopicIndex]?.title ?? "Current Topic";
  const shield = evaluatePrivacyShield({
    totalJoined: session.joinedDevices.size,
    strugglingCount: session.activeTopicStrugglingDevices.size,
    signals: session.activeTopicSignals,
    currentTopicTitle: currentTitle,
    smallRoomScaling: session.smallRoomScaling,
  });

  if (action === "auto" && shield.isGroupAlert) {
    const state = getTeacherPublicState(upper);
    return state ? { status: "requires_confirmation", teacherState: state } : null;
  }

  if (action === "pause_example") {
    session.pausedForExample = true;
    session.updatedAt = Date.now();
    appendPulsePoint(session, `Paused for quick example on ${currentTitle}`);
    broadcastSessionUpdate(upper);
    const state = getTeacherPublicState(upper);
    return state ? { status: "paused_for_example", teacherState: state } : null;
  }

  const flagReason =
    action === "advance_and_flag" || shield.isGroupAlert
      ? "Group Alert active at check-in — flagged to re-explain"
      : undefined;

  snapshotCurrentTopic(session, flagReason);
  session.pausedForExample = false;
  session.autoPushedStudyTopicIndex = null;
  session.activeQuickCheck = null;
  session.activeTopicSubmittedDevices.clear();
  session.activeTopicStrugglingDevices.clear();
  session.activeTopicSignals = { lost: 0, fast: 0, example: 0, got_it: 0 };
  session.updatedAt = Date.now();

  if (session.currentTopicIndex < session.topics.length - 1) {
    session.currentTopicIndex += 1;
    const nextTitle = session.topics[session.currentTopicIndex]?.title ?? "Next Topic";
    appendPulsePoint(session, `Advanced to Topic ${session.currentTopicIndex + 1}: ${nextTitle}`);
    broadcastSessionUpdate(upper);
    const state = getTeacherPublicState(upper);
    return state ? { status: "advanced", teacherState: state } : null;
  }

  session.phase = "exit_check";
  appendPulsePoint(session, "Final topic checked in — Exit Check launched");
  broadcastSessionUpdate(upper);
  const state = getTeacherPublicState(upper);
  return state ? { status: "ready_for_exit_check", teacherState: state } : null;
}

/**
 * Broadcasts a 30-Second 1-Question Quick Check over SSE for the active topic.
 */
export function setActiveQuickCheck(
  code: string,
  question: QuickCheckQuestion
): TeacherPublicState | null {
  const store = getStore();
  const upper = code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session || session.phase !== "live") return null;

  session.activeQuickCheck = question;
  if (!session.quickCheckVotesByTopic.has(question.topicIndex)) {
    session.quickCheckVotesByTopic.set(question.topicIndex, new Map());
  }
  session.updatedAt = Date.now();
  appendPulsePoint(session, `Launched 30s Quick Check on ${question.topicTitle}`);
  broadcastSessionUpdate(upper);
  return getTeacherPublicState(upper);
}

/**
 * Records a student's 1-tap answer for the active Quick Check (1 vote per device per topic).
 */
export function submitQuickCheckVote(params: {
  code: string;
  deviceId: string;
  topicIndex: number;
  selectedIndex: number;
}): { ok: true; studentState: StudentPublicState } | { ok: false; status: 404 | 409 | 400; error: string } {
  const store = getStore();
  const upper = params.code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return { ok: false, status: 404, error: "Class session not found" };

  const qc = session.activeQuickCheck;
  if (!qc || session.phase !== "live" || qc.topicIndex !== params.topicIndex) {
    return { ok: false, status: 409, error: "Quick Check is no longer active for this topic" };
  }
  if (params.selectedIndex < 0 || params.selectedIndex >= qc.options.length) {
    return { ok: false, status: 400, error: "Invalid option selected" };
  }

  session.joinedDevices.add(params.deviceId);
  let votes = session.quickCheckVotesByTopic.get(qc.topicIndex);
  if (!votes) {
    votes = new Map();
    session.quickCheckVotesByTopic.set(qc.topicIndex, votes);
  }
  if (votes.has(params.deviceId)) {
    return { ok: false, status: 409, error: "Quick Check already answered for this topic" };
  }

  votes.set(params.deviceId, params.selectedIndex);
  session.updatedAt = Date.now();
  broadcastSessionUpdate(upper);

  const studentState = getStudentPublicState(upper, params.deviceId);
  return studentState
    ? { ok: true, studentState }
    : { ok: false, status: 404, error: "Class session not found" };
}

/**
 * Transitions a live session into the 60-Second End-of-Class Exit Check poll.
 */
export function launchExitCheck(code: string): TeacherPublicState | null {
  const store = getStore();
  const upper = code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return null;
  if (session.phase === "ended") return getTeacherPublicState(upper);

  snapshotCurrentTopic(session);
  session.activeQuickCheck = null;
  session.phase = "exit_check";
  session.pausedForExample = false;
  session.updatedAt = Date.now();
  appendPulsePoint(session, "60s End-of-Class Exit Check launched");
  broadcastSessionUpdate(upper);
  return getTeacherPublicState(upper);
}

/**
 * Records a student's anonymous Exit Check response (1 vote per device).
 */
export function submitExitCheckVote(params: {
  code: string;
  deviceId: string;
  choice: "clear" | number;
}): { ok: true; studentState: StudentPublicState } | { ok: false; status: 404 | 409 | 400; error: string } {
  const store = getStore();
  const upper = params.code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return { ok: false, status: 404, error: "Class session not found" };
  if (session.phase !== "exit_check") {
    return { ok: false, status: 409, error: "Exit Check is not currently open" };
  }
  if (typeof params.choice === "number" && (params.choice < 0 || params.choice >= session.topics.length)) {
    return { ok: false, status: 400, error: "Invalid topic choice" };
  }

  session.joinedDevices.add(params.deviceId);
  if (session.exitCheckVotesByDevice.has(params.deviceId)) {
    return { ok: false, status: 409, error: "Exit check response already recorded for this device" };
  }

  session.exitCheckVotesByDevice.set(params.deviceId, params.choice);
  session.updatedAt = Date.now();
  broadcastSessionUpdate(upper);

  const studentState = getStudentPublicState(upper, params.deviceId);
  return studentState
    ? { ok: true, studentState }
    : { ok: false, status: 404, error: "Class session not found" };
}

/**
 * Closes a class session, clears active device locks, computes End-of-Class Analytics,
 * and saves Course Memory + Multi-Class Trend history.
 */
export function endClass(code: string): TeacherPublicState | null {
  const store = getStore();
  const upper = code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return null;

  if (session.phase !== "ended") {
    snapshotCurrentTopic(session);

    const exitVotesByTopic = buildExitVoteCounts(session);
    let clearVotes = 0;
    for (const choice of session.exitCheckVotesByDevice.values()) {
      if (choice === "clear") clearVotes += 1;
    }

    const rawTopics: RawTopicRecord[] = session.topics.map((config) => {
      const recorded = session.completedTopicRecords.get(config.index);
      const exitVotes = exitVotesByTopic.get(config.index) ?? 0;
      if (recorded) return { ...recorded, exitCheckVotes: exitVotes };

      return {
        config,
        totalJoinedAtEnd: session.joinedDevices.size,
        strugglingCount: 0,
        signals: { lost: 0, fast: 0, example: 0, got_it: 0 },
        flaggedForReview: exitVotes > 0,
        flagReasons: exitVotes > 0 ? [`${exitVotes} students selected this in Exit Check`] : [],
        exitCheckVotes: exitVotes,
      };
    });

    const analytics = buildEndOfClassAnalytics(rawTopics, clearVotes);
    const now = Date.now();

    session.phase = "ended";
    session.endedAt = now;
    session.updatedAt = now;
    session.pausedForExample = false;
    session.activeQuickCheck = null;
    session.endAnalytics = analytics;
    session.activeTopicSubmittedDevices.clear();
    session.activeTopicStrugglingDevices.clear();
    session.exitCheckVotesByDevice.clear();

    const trendEntry: MultiClassTrendEntry = {
      sessionId: session.sessionId,
      code: session.code,
      subject: session.subject,
      endedAt: now,
      totalJoined: session.joinedDevices.size,
      avgUnderstandingPct: analytics.overallUnderstandingPct,
      hardestTopic: analytics.hardestTopicTitle ?? "All Clear",
      flaggedCount: analytics.flaggedTopics.length,
    };

    store.trends = [
      trendEntry,
      ...store.trends.filter((t) => t.sessionId !== trendEntry.sessionId),
    ].slice(0, MAX_TRENDS);

    const subjectKey = normalizeSubjectKey(session.subject);
    const courseRecord: CourseClassRecord = {
      sessionId: session.sessionId,
      code: session.code,
      subject: session.subject,
      endedAt: now,
      totalJoined: session.joinedDevices.size,
      overallUnderstandingPct: analytics.overallUnderstandingPct,
      verifiedUnderstandingPct: analytics.verifiedUnderstandingPct,
      hardestTopic: analytics.hardestTopicTitle,
      flaggedTopicTitles: analytics.flaggedTopics.map((f) => f.title),
      confusedTopics: analytics.topics
        .filter((t) => t.strugglingCount > 0 || t.flaggedForReview)
        .map((t) => ({
          title: t.title,
          strugglePct: t.strugglePct,
          strugglingCount: t.strugglingCount,
        })),
    };
    const existingList = store.courseRecordsBySubject.get(subjectKey) ?? [];
    store.courseRecordsBySubject.set(
      subjectKey,
      [courseRecord, ...existingList.filter((r) => r.sessionId !== courseRecord.sessionId)].slice(
        0,
        MAX_COURSE_RECORDS_PER_SUBJECT
      )
    );

    saveStoreToDisk(store);
    appendPulsePoint(session, "Class ended — Final report generated");
    broadcastSessionUpdate(upper);
  }

  return getTeacherPublicState(upper);
}

/**
 * Returns aggregated Course Memory and Trap-Topic Warnings for a returning subject.
 */
export function getSubjectCourseMemory(subject: string): SubjectCourseMemory | null {
  const store = getStore();
  const key = normalizeSubjectKey(subject);
  if (!key) return null;
  return buildSubjectCourseMemory(subject, store.courseRecordsBySubject.get(key) ?? []);
}

/**
 * Executes an authorized Demo Admin action and broadcasts updated live state over SSE.
 */
export function executeDemoAction(code: string, action: DemoActionKind): TeacherPublicState | null {
  const store = getStore();
  const upper = code.toUpperCase();
  const session = store.sessionsByCode.get(upper);
  if (!session) return null;

  runSessionDemoAction(session, action, {
    applySignal: applyDeviceSignal,
    appendPulse: appendPulsePoint,
    evaluateAutoRules,
    snapshotCurrentTopic: (s) => snapshotCurrentTopic(s),
  });

  broadcastSessionUpdate(upper);
  return getTeacherPublicState(upper);
}
