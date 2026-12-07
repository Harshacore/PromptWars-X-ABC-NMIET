import type { ClassStatusLevel, PrivacyShieldView, TopicSignals } from "./types";

export interface PrivacyShieldInput {
  totalJoined: number;
  strugglingCount: number;
  signals: TopicSignals;
  currentTopicTitle: string;
  smallRoomScaling: boolean;
}

/**
 * Exact Silence = Understanding computation:
 * Every connected unique device that has not submitted a struggle signal
 * on the active topic is counted as understanding.
 */
export function computeUnderstandingCount(totalJoined: number, strugglingCount: number): number {
  if (totalJoined <= 0) return 0;
  return Math.max(0, totalJoined - Math.max(0, strugglingCount));
}

/**
 * Computes percentage of joined devices signaling struggle (rounded to 1 decimal place).
 */
export function computeStrugglePct(totalJoined: number, strugglingCount: number): number {
  if (totalJoined <= 0 || strugglingCount <= 0) return 0;
  return Math.min(100, Math.round((strugglingCount / totalJoined) * 1000) / 10);
}

/**
 * Applies the No-Shaming Shield & Group Alert threshold rules:
 * - Privacy Shield (standard): while struggling is < 5 students OR < 15% of active students,
 *   hide exact small counts from the live teacher screen and keep status calm ("On Track").
 * - Group Alert (standard): triggers when struggling >= 20% AND >= 5 students.
 * - Optional Small-Room Scaling (when totalJoined > 0 && totalJoined < 10 and enabled):
 *   protects a lone student (<= 1 stays hidden), triggers Group Alert at >= max(2, ceil(30%)).
 */
export function evaluatePrivacyShield(input: PrivacyShieldInput): PrivacyShieldView {
  const totalJoined = Math.max(0, input.totalJoined);
  const strugglingCountExact = Math.max(0, Math.min(totalJoined, input.strugglingCount));
  const understandingCountExact = computeUnderstandingCount(totalJoined, strugglingCountExact);
  const strugglePctExact = computeStrugglePct(totalJoined, strugglingCountExact);

  const isSmallRoomMode = input.smallRoomScaling && totalJoined > 0 && totalJoined < 10;

  let hideExactNumbers: boolean;
  let isGroupAlert: boolean;

  if (totalJoined === 0) {
    hideExactNumbers = true;
    isGroupAlert = false;
  } else if (isSmallRoomMode) {
    const alertThreshold = Math.max(2, Math.ceil(totalJoined * 0.3));
    hideExactNumbers = strugglingCountExact <= 1;
    isGroupAlert = strugglingCountExact >= alertThreshold;
  } else {
    hideExactNumbers = strugglingCountExact < 5 || strugglePctExact < 15;
    isGroupAlert = strugglingCountExact >= 5 && strugglePctExact >= 20;
  }

  let statusLevel: ClassStatusLevel;
  let headline: string;
  let subtext: string;

  if (isGroupAlert) {
    statusLevel = "group_alert";
    headline = `Group Alert: Many students need a quick example on ${input.currentTopicTitle}`;
    subtext = `${strugglingCountExact} of ${totalJoined} students (${strugglePctExact}%) requested clarity. Pause for a quick example or flag for review.`;
  } else if (!hideExactNumbers) {
    statusLevel = "watch";
    headline = `Class Status: Watch — Early pacing dip on ${input.currentTopicTitle}`;
    subtext = `${strugglingCountExact} students (${strugglePctExact}%) signaled friction. Keep pacing steady or invite a quick check-in.`;
  } else {
    statusLevel = "on_track";
    headline = "Class Status: On Track";
    subtext =
      totalJoined === 0
        ? "Waiting for students to scan the QR code and join anonymously."
        : "No-Shaming Shield active — individual & small counts stay private while students get AI study cards.";
  }

  return {
    statusLevel,
    headline,
    subtext,
    hideExactNumbers,
    isGroupAlert,
    totalJoined,
    strugglingCountExact,
    understandingCountExact,
    strugglePctExact,
    // Strictly conceal small numbers (both struggling & exact understanding subtraction) when shielded.
    visibleStrugglingCount: hideExactNumbers ? null : strugglingCountExact,
    visibleUnderstandingCount: hideExactNumbers ? null : understandingCountExact,
    visibleSignals: hideExactNumbers ? null : { ...input.signals },
  };
}
