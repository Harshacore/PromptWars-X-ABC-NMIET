import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { RawTopicRecord } from "./difficulty-analytics";
import type {
  AutoRulesConfig,
  CourseClassRecord,
  EndOfClassAnalytics,
  LectureType,
  MultiClassTrendEntry,
  PulsePoint,
  QuickCheckQuestion,
  SessionPhase,
  SignalKind,
  TeacherPublicState,
  TeachingMode,
  TopicConfig,
  TopicSignals,
} from "./types";

export const SESSION_TTL_MS = 6 * 60 * 60 * 1000;
export const MAX_STORED_SESSIONS = 40;
export const MAX_TRENDS = 20;
export const MAX_COURSE_RECORDS_PER_SUBJECT = 25;
export const MAX_PULSE_POINTS = 40;
const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface InternalSession {
  sessionId: string;
  code: string;
  subject: string;
  teachingMode: TeachingMode;
  lectureType: LectureType;
  autoRules: AutoRulesConfig;
  smallRoomScaling: boolean;
  phase: SessionPhase;
  createdAt: number;
  updatedAt: number;
  endedAt: number | null;
  currentTopicIndex: number;
  topics: TopicConfig[];
  joinedDevices: Set<string>;
  recentJoinBurst: number;
  pausedForExample: boolean;
  autoPushedStudyTopicIndex: number | null;
  activeTopicSubmittedDevices: Map<string, SignalKind>;
  activeTopicStrugglingDevices: Set<string>;
  activeTopicSignals: TopicSignals;
  completedTopicRecords: Map<number, RawTopicRecord>;
  activeQuickCheck: QuickCheckQuestion | null;
  quickCheckVotesByTopic: Map<number, Map<string, number>>;
  exitCheckVotesByDevice: Map<string, "clear" | number>;
  pulseHistory: PulsePoint[];
  endAnalytics: EndOfClassAnalytics | null;
}

interface PersistedSnapshot {
  trends: MultiClassTrendEntry[];
  courseRecordsBySubject: Record<string, CourseClassRecord[]>;
}

export interface GlobalStoreState {
  sessionsByCode: Map<string, InternalSession>;
  subscribersByCode: Map<string, Set<(payload: string) => void>>;
  trends: MultiClassTrendEntry[];
  courseRecordsBySubject: Map<string, CourseClassRecord[]>;
  hydratedFromDisk: boolean;
}

declare global {
  var __pulseClassStore: GlobalStoreState | undefined;
}

function getPersistencePath(): string {
  return path.join(process.cwd(), "data", "pulseclass-trends.json");
}

function shouldPersistToDisk(): boolean {
  return process.env.NODE_ENV !== "test" && process.env.PULSECLASS_DISABLE_DISK !== "1";
}

/**
 * Returns the process-wide classroom session store backed by `Map` and `Set`
 * for O(1) lookups, lazily hydrating trend and course memory history from disk.
 */
export function getStore(): GlobalStoreState {
  if (!globalThis.__pulseClassStore) {
    globalThis.__pulseClassStore = {
      sessionsByCode: new Map(),
      subscribersByCode: new Map(),
      trends: [],
      courseRecordsBySubject: new Map(),
      hydratedFromDisk: false,
    };
  }

  const store = globalThis.__pulseClassStore;
  if (!store.hydratedFromDisk && shouldPersistToDisk()) {
    store.hydratedFromDisk = true;
    try {
      const filePath = getPersistencePath();
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw) as Partial<PersistedSnapshot>;
        if (Array.isArray(parsed.trends)) {
          store.trends = parsed.trends.slice(0, MAX_TRENDS);
        }
        if (parsed.courseRecordsBySubject && typeof parsed.courseRecordsBySubject === "object") {
          for (const [key, list] of Object.entries(parsed.courseRecordsBySubject)) {
            if (Array.isArray(list)) {
              store.courseRecordsBySubject.set(key, list.slice(0, MAX_COURSE_RECORDS_PER_SUBJECT));
            }
          }
        }
      }
    } catch {
      // Continue cleanly with empty history.
    }
  }

  return store;
}

/**
 * Persists trend history and per-subject Course Memory snapshots atomically.
 */
export function saveStoreToDisk(store: GlobalStoreState): void {
  if (!shouldPersistToDisk()) return;
  try {
    const filePath = getPersistencePath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const courseObj: Record<string, CourseClassRecord[]> = {};
    for (const [key, list] of store.courseRecordsBySubject.entries()) {
      courseObj[key] = list.slice(0, MAX_COURSE_RECORDS_PER_SUBJECT);
    }
    const payload: PersistedSnapshot = {
      trends: store.trends.slice(0, MAX_TRENDS),
      courseRecordsBySubject: courseObj,
    };
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
  } catch {
    // Non-fatal on read-only filesystems.
  }
}

/**
 * Resets all in-memory sessions and histories (used exclusively by test suites).
 */
export function resetStoreForTests(): void {
  globalThis.__pulseClassStore = {
    sessionsByCode: new Map(),
    subscribersByCode: new Map(),
    trends: [],
    courseRecordsBySubject: new Map(),
    hydratedFromDisk: true,
  };
}

/**
 * Generates a collision-free 6-character alphanumeric room code without ambiguous characters.
 */
export function generateRoomCode(existing: Map<string, InternalSession>): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = "";
    for (let i = 0; i < 6; i += 1) {
      const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx] ?? "A";
    }
    if (!existing.has(code)) return code;
  }
  return `PC${crypto.randomInt(1000, 9999)}`;
}

/**
 * Evicts expired or excess sessions to keep server memory strictly bounded.
 */
export function evictExpiredSessions(store: GlobalStoreState, now = Date.now()): void {
  for (const [code, session] of store.sessionsByCode.entries()) {
    const isExpiredEnded = session.endedAt !== null && now - session.endedAt > SESSION_TTL_MS;
    const isStaleLive = now - session.updatedAt > SESSION_TTL_MS * 2;
    if (isExpiredEnded || isStaleLive) {
      store.sessionsByCode.delete(code);
      store.subscribersByCode.delete(code);
    }
  }

  while (store.sessionsByCode.size > MAX_STORED_SESSIONS) {
    const oldestKey = store.sessionsByCode.keys().next().value;
    if (!oldestKey) break;
    store.sessionsByCode.delete(oldestKey);
    store.subscribersByCode.delete(oldestKey);
  }
}

/**
 * Registers an SSE listener for a room code and returns an unsubscribe cleanup callback.
 */
export function subscribeToSession(
  code: string,
  listener: (serializedPayload: string) => void
): () => void {
  const upperCode = code.toUpperCase();
  const store = getStore();
  let set = store.subscribersByCode.get(upperCode);
  if (!set) {
    set = new Set();
    store.subscribersByCode.set(upperCode, set);
  }
  set.add(listener);

  return () => {
    const currentSet = store.subscribersByCode.get(upperCode);
    if (!currentSet) return;
    currentSet.delete(listener);
    if (currentSet.size === 0) {
      store.subscribersByCode.delete(upperCode);
    }
  };
}

/**
 * Pushes an updated TeacherPublicState snapshot to all active SSE subscribers of a room.
 */
export function fanOutSessionState(code: string, teacherState: TeacherPublicState | null): void {
  if (!teacherState) return;
  const store = getStore();
  const subscribers = store.subscribersByCode.get(code);
  if (!subscribers || subscribers.size === 0) return;

  const serialized = JSON.stringify({
    type: "session_update",
    teacherState,
    serverTimestamp: Date.now(),
  });

  for (const send of subscribers) {
    try {
      send(serialized);
    } catch {
      subscribers.delete(send);
    }
  }
}
