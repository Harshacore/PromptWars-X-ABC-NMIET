import type { CourseClassRecord, SubjectCourseMemory } from "./types";

export function normalizeSubjectKey(subject: string): string {
  return subject.trim().toLowerCase().replace(/\s+/g, " ");
}

export function normalizeTopicKey(topic: string): string {
  return topic
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Generates a portable Markdown course summary across recorded classes for a subject.
 */
export function buildCourseMarkdownSummary(
  subjectName: string,
  records: CourseClassRecord[],
  trapTopics: SubjectCourseMemory["trapTopics"]
): string {
  const lines: string[] = [
    `# ${subjectName} — PulseClass+ Course Memory`,
    "",
    `- **Recorded Sessions:** ${records.length}`,
  ];

  if (trapTopics.length > 0) {
    lines.push(
      `- **Recurring Trap Topics (2+ classes):** ${trapTopics
        .map((t) => `${t.title} (${t.occurrences}x, avg ${t.avgStrugglePct}% friction)`)
        .join(", ")}`
    );
  }

  lines.push("", "## Recent Sessions", "");

  for (const rec of records.slice(0, 6)) {
    const dateStr = new Date(rec.endedAt).toISOString().slice(0, 10);
    const verified =
      rec.verifiedUnderstandingPct !== null ? ` • Verified: ${rec.verifiedUnderstandingPct}%` : "";
    lines.push(
      `- **${dateStr} (Room ${rec.code})** — ${rec.totalJoined} students • Clarity: ${rec.overallUnderstandingPct}%${verified} • Hardest: ${rec.hardestTopic ?? "All Clear"}`
    );
    if (rec.flaggedTopicTitles.length > 0) {
      lines.push(`  - Flagged for recap: ${rec.flaggedTopicTitles.join(", ")}`);
    }
  }

  return lines.join("\n");
}

/**
 * Aggregates class records for a subject into Course Memory + Trap-Topic Warnings (2+ classes).
 */
export function buildSubjectCourseMemory(
  subjectName: string,
  records: CourseClassRecord[]
): SubjectCourseMemory | null {
  if (records.length === 0) return null;

  const sorted = [...records].sort((a, b) => b.endedAt - a.endedAt);
  const latest = sorted[0]!;

  // Track topic friction across distinct class sessions (Trap Topics = 2+ classes with >= 15% struggle or flagged)
  const topicStats = new Map<
    string,
    { displayTitle: string; sessions: Set<string>; totalPct: number; count: number }
  >();

  for (const rec of sorted) {
    for (const topic of rec.confusedTopics) {
      const key = normalizeTopicKey(topic.title);
      if (!key) continue;
      if (topic.strugglePct < 10 && topic.strugglingCount < 2) continue;

      const entry = topicStats.get(key) ?? {
        displayTitle: topic.title,
        sessions: new Set<string>(),
        totalPct: 0,
        count: 0,
      };
      if (!entry.sessions.has(rec.sessionId)) {
        entry.sessions.add(rec.sessionId);
        entry.totalPct += topic.strugglePct;
        entry.count += 1;
      }
      topicStats.set(key, entry);
    }
  }

  const trapTopics = Array.from(topicStats.values())
    .filter((t) => t.sessions.size >= 2)
    .map((t) => ({
      title: t.displayTitle,
      occurrences: t.sessions.size,
      avgStrugglePct: Math.round((t.totalPct / Math.max(1, t.count)) * 10) / 10,
    }))
    .sort((a, b) => b.occurrences - a.occurrences || b.avgStrugglePct - a.avgStrugglePct);

  return {
    subjectKey: normalizeSubjectKey(subjectName),
    subjectName: latest.subject,
    sessionCount: sorted.length,
    lastEndedAt: latest.endedAt,
    lastHardestTopic: latest.hardestTopic,
    lastFlaggedTopics: latest.flaggedTopicTitles,
    trapTopics,
    recentClasses: sorted.slice(0, 10),
    markdownSummary: buildCourseMarkdownSummary(latest.subject, sorted, trapTopics),
  };
}
