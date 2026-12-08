import type {
  DifficultyBand,
  EndOfClassAnalytics,
  FlaggedTopicItem,
  TopicConfig,
  TopicSignals,
  TopicSnapshot,
} from "./types";
import { computeStrugglePct, computeUnderstandingCount } from "./privacy-shield";

export interface RawTopicRecord {
  config: TopicConfig;
  totalJoinedAtEnd: number;
  strugglingCount: number;
  signals: TopicSignals;
  flaggedForReview: boolean;
  flagReasons: string[];
  exitCheckVotes: number;
  quickCheckAnswered?: number;
  quickCheckCorrect?: number;
}

/**
 * Computes a normalized 0-100 difficulty score combining live lecture struggle
 * percentage (65% weight), exit-check votes share (25% weight), and explicit review flags (10% bonus).
 */
export function computeTopicDifficultyScore(params: {
  strugglePct: number;
  exitCheckVotes: number;
  exitCheckTotalVotes: number;
  flaggedForReview: boolean;
}): number {
  const exitSharePct =
    params.exitCheckTotalVotes > 0
      ? (params.exitCheckVotes / params.exitCheckTotalVotes) * 100
      : 0;
  const flagBonus = params.flaggedForReview ? 10 : 0;
  const raw = params.strugglePct * 0.65 + exitSharePct * 0.25 + flagBonus;
  return Math.min(100, Math.round(raw * 10) / 10);
}

/**
 * Maps a topic score relative to the class maximum into Easy / Medium / Hardest bands.
 */
export function assignDifficultyBand(score: number, maxScore: number): DifficultyBand {
  if (maxScore <= 0 || score <= 12) return "Easy";
  if (score >= maxScore * 0.85 && score >= 20) return "Hardest";
  if (score >= 20) return "Medium";
  return "Easy";
}

/**
 * Builds the End-of-Class difficulty dataset, ranked Flagged Topics side panel,
 * and Perceived vs. Verified Understanding comparison.
 */
export function buildEndOfClassAnalytics(
  rawTopics: RawTopicRecord[],
  exitCheckClearVotes: number
): EndOfClassAnalytics {
  const topicExitVotes = rawTopics.reduce((sum, item) => sum + item.exitCheckVotes, 0);
  const exitCheckTotalVotes = topicExitVotes + Math.max(0, exitCheckClearVotes);

  const prelim = rawTopics.map((item) => {
    const understandingCount = computeUnderstandingCount(item.totalJoinedAtEnd, item.strugglingCount);
    const strugglePct = computeStrugglePct(item.totalJoinedAtEnd, item.strugglingCount);
    const quickAnswered = item.quickCheckAnswered ?? 0;
    const quickCorrect = item.quickCheckCorrect ?? 0;
    const verifiedAccuracyPct =
      quickAnswered > 0 ? Math.round((quickCorrect / quickAnswered) * 1000) / 10 : null;

    const lowVerified = verifiedAccuracyPct !== null && verifiedAccuracyPct < 60;
    const flagged =
      item.flaggedForReview || item.strugglingCount > 0 || item.exitCheckVotes > 0 || lowVerified;
    const reasons = [...item.flagReasons];

    if (item.strugglingCount > 0 && reasons.length === 0) {
      reasons.push(
        `${item.strugglingCount} student${item.strugglingCount === 1 ? "" : "s"} quietly requested clarity during lecture`
      );
    }
    if (item.exitCheckVotes > 0) {
      reasons.push(
        `${item.exitCheckVotes} student${item.exitCheckVotes === 1 ? "" : "s"} picked this in the 60s Exit Check`
      );
    }
    if (lowVerified && verifiedAccuracyPct !== null) {
      reasons.push(`Quick Check verified accuracy was ${verifiedAccuracyPct}% (< 60%)`);
    }

    const difficultyScore = computeTopicDifficultyScore({
      strugglePct,
      exitCheckVotes: item.exitCheckVotes,
      exitCheckTotalVotes,
      flaggedForReview: flagged,
    });

    return {
      index: item.config.index,
      title: item.config.title,
      hint: item.config.hint,
      totalJoinedAtEnd: item.totalJoinedAtEnd,
      strugglingCount: item.strugglingCount,
      understandingCount,
      signals: { ...item.signals },
      strugglePct,
      flaggedForReview: flagged,
      flagReasons: Array.from(new Set(reasons)),
      exitCheckVotes: item.exitCheckVotes,
      quickCheckAnswered: quickAnswered,
      quickCheckCorrect: quickCorrect,
      verifiedAccuracyPct,
      difficultyScore,
    };
  });

  const maxScore = prelim.reduce((m, t) => Math.max(m, t.difficultyScore), 0);

  const topics: TopicSnapshot[] = prelim.map((item) => ({
    ...item,
    difficultyBand: assignDifficultyBand(item.difficultyScore, maxScore),
  }));

  const hardest = topics
    .filter((t) => t.difficultyBand === "Hardest")
    .sort((a, b) => b.difficultyScore - a.difficultyScore)[0];

  const flaggedTopics: FlaggedTopicItem[] = topics
    .filter((t) => t.flaggedForReview)
    .sort((a, b) => b.difficultyScore - a.difficultyScore || b.strugglingCount - a.strugglingCount)
    .map((t) => ({
      index: t.index,
      title: t.title,
      priority: t.difficultyScore >= 38 ? "Critical" : t.difficultyScore >= 20 ? "High" : "Moderate",
      difficultyScore: t.difficultyScore,
      strugglingCount: t.strugglingCount,
      strugglePct: t.strugglePct,
      exitCheckVotes: t.exitCheckVotes,
      reasons: t.flagReasons,
    }));

  const totalSlots = topics.reduce((sum, t) => sum + t.totalJoinedAtEnd, 0);
  const totalUnderstanding = topics.reduce((sum, t) => sum + t.understandingCount, 0);
  const overallUnderstandingPct =
    totalSlots > 0 ? Math.round((totalUnderstanding / totalSlots) * 1000) / 10 : 100;

  const quickTotal = topics.reduce((sum, t) => sum + t.quickCheckAnswered, 0);
  const quickCorrectTotal = topics.reduce((sum, t) => sum + t.quickCheckCorrect, 0);
  const verifiedUnderstandingPct =
    quickTotal > 0 ? Math.round((quickCorrectTotal / quickTotal) * 1000) / 10 : null;

  return {
    topics,
    flaggedTopics,
    hardestTopicTitle: hardest ? hardest.title : null,
    exitCheckTotalVotes,
    exitCheckClearVotes: Math.max(0, exitCheckClearVotes),
    overallUnderstandingPct,
    perceivedClarityPct: overallUnderstandingPct,
    verifiedUnderstandingPct,
    quickCheckTotalResponses: quickTotal,
  };
}

/**
 * Generates a Google Calendar event creation URL for scheduling the 4-Minute Next-Class Recap.
 */
export function buildGoogleCalendarRecapUrl(params: {
  subject: string;
  focusTopics: string[];
  summaryText: string;
  startAt?: Date;
}): string {
  const start = params.startAt ? new Date(params.startAt) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + 15 * 60 * 1000);

  const fmt = (d: Date): string =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const title = `PulseClass+ 4-Min Recap: ${params.subject}`;
  const details = [
    `Topics to re-explain: ${params.focusTopics.length > 0 ? params.focusTopics.join(", ") : "Quick review"}`,
    "",
    params.summaryText,
  ].join("\n");

  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", title);
  url.searchParams.set("dates", `${fmt(start)}/${fmt(end)}`);
  url.searchParams.set("details", details);
  return url.toString();
}
