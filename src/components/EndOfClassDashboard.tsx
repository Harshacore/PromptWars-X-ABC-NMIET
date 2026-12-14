"use client";

import {
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { saveLocalCourseRecord } from "@/lib/client-course-memory";
import type { RecapPlanPayload, TeacherPublicState } from "@/lib/types";
import { DifficultyChartPanel } from "./analytics/DifficultyChartPanel";
import { FlaggedTopicsPanel } from "./analytics/FlaggedTopicsPanel";

interface EndOfClassDashboardProps {
  state: TeacherPublicState;
}

function formatJoinedStudentCount(count: number): string {
  return `${count} joined ${count === 1 ? "student" : "students"}`;
}

/**
 * Post-class Comprehension Report featuring Perceived vs. Verified Understanding,
 * interactive Difficulty Breakdown, Flagged Topics panel, 4-Min Recap, and Multi-Class Trend.
 */
export function EndOfClassDashboard({ state }: EndOfClassDashboardProps) {
  const analytics = state.endAnalytics;
  const [recapPlan, setRecapPlan] = useState<RecapPlanPayload | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [summaryCopied, setSummaryCopied] = useState(false);

  useEffect(() => {
    if (!analytics) return;
    saveLocalCourseRecord({
      sessionId: state.sessionId,
      code: state.code,
      subject: state.subject,
      endedAt: state.endedAt ?? Date.now(),
      totalJoined: state.totalJoined,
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
    });
  }, [analytics, state.code, state.endedAt, state.sessionId, state.subject, state.totalJoined]);

  useEffect(() => {
    let active = true;
    setLoadingPlan(true);
    fetch("/api/ai/recap-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: state.code }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plan?: RecapPlanPayload } | null) => {
        if (active && data?.plan) setRecapPlan(data.plan);
      })
      .catch(() => {
        // Fallback handled gracefully.
      })
      .finally(() => {
        if (active) setLoadingPlan(false);
      });

    return () => {
      active = false;
    };
  }, [state.code]);

  if (!analytics) return null;

  const handleCopySummary = async () => {
    const lines = [
      `# ${state.subject} — PulseClass+ Comprehension Report (Room ${state.code})`,
      `- **Joined:** ${formatJoinedStudentCount(state.totalJoined)}`,
      `- **Perceived Clarity:** ${analytics.perceivedClarityPct}%`,
      analytics.verifiedUnderstandingPct !== null
        ? `- **Verified Understanding (Quick Check):** ${analytics.verifiedUnderstandingPct}% (${analytics.quickCheckTotalResponses} responses)`
        : "- **Verified Understanding (Quick Check):** Not launched",
      `- **Hardest Topic:** ${analytics.hardestTopicTitle ?? "All Clear"}`,
      "",
      "## Flagged Topics to Re-Explain",
      ...(analytics.flaggedTopics.length > 0
        ? analytics.flaggedTopics.map(
            (f) => `- **${f.title}** [${f.priority}] — ${f.reasons.join("; ")}`
          )
        : ["- None! All topics remained clear."]),
    ];
    if (recapPlan) {
      lines.push(
        "",
        "## 4-Minute Next-Class Recap Plan",
        ...recapPlan.steps.map((s) => `- **${s.minuteRange} (${s.focusTopic}):** ${s.action}`)
      );
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 2200);
    } catch {
      setSummaryCopied(false);
    }
  };

  return (
    <section className="space-y-6" aria-label="End of class analytics and recap plan">
      <div className="glass-card relative overflow-hidden rounded-3xl p-6 shadow-2xl">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="pill-emerald inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Class Completed • Locks Cleared
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {state.subject} — Comprehension Report
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Combining live lecture signals + 60-second exit check across{" "}
              <strong>{formatJoinedStudentCount(state.totalJoined)}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="elevated-card bento-interactive relative overflow-hidden rounded-2xl px-4 py-3 text-center">
              <div
                className="pointer-events-none absolute inset-x-3 top-0 h-0.5 rounded-full bg-emerald-500/70"
                aria-hidden="true"
              />
              <div className="text-xs font-medium text-[var(--text-muted)]">Perceived Clarity</div>
              <div className="tabular-nums mt-0.5 text-2xl font-extrabold accent-emerald">
                {analytics.perceivedClarityPct}%
              </div>
            </div>
            <div className="elevated-card bento-interactive relative overflow-hidden rounded-2xl px-4 py-3 text-center">
              <div
                className="pointer-events-none absolute inset-x-3 top-0 h-0.5 rounded-full bg-violet-500/70"
                aria-hidden="true"
              />
              <div className="text-xs font-medium text-[var(--text-muted)]">
                Verified Understanding
              </div>
              <div className="tabular-nums mt-0.5 text-2xl font-extrabold accent-violet">
                {analytics.verifiedUnderstandingPct !== null
                  ? `${analytics.verifiedUnderstandingPct}%`
                  : "—"}
              </div>
            </div>
            <div className="elevated-card bento-interactive relative overflow-hidden rounded-2xl px-4 py-3 text-center">
              <div
                className="pointer-events-none absolute inset-x-3 top-0 h-0.5 rounded-full bg-cyan-500/70"
                aria-hidden="true"
              />
              <div className="text-xs font-medium text-[var(--text-muted)]">Exit Check Votes</div>
              <div className="tabular-nums mt-0.5 text-2xl font-extrabold accent-cyan">
                {analytics.exitCheckTotalVotes}
              </div>
            </div>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              Start Another Class
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <DifficultyChartPanel analytics={analytics} />
        <FlaggedTopicsPanel flaggedTopics={analytics.flaggedTopics} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 accent-violet" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                4-Minute Next-Class Recap Plan
              </h3>
              {recapPlan && (
                <span className="pill-violet rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  {recapPlan.source === "gemini" ? "Gemini AI" : "Smart Blueprint"}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className="pill-indigo inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition hover:brightness-95"
              >
                {summaryCopied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Summary Copied!</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy Class Summary</span>
                  </>
                )}
              </button>

              {recapPlan && (
                <a
                  href={recapPlan.googleCalendarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 px-3.5 py-2 text-xs font-bold text-white shadow-md transition hover:brightness-110"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Add Recap Reminder to Google Calendar</span>
                </a>
              )}
            </div>
          </div>

          {loadingPlan ? (
            <p className="mt-4 text-sm text-[var(--text-secondary)]">
              Generating focused 4-minute opening plan...
            </p>
          ) : recapPlan ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {recapPlan.steps.map((step, idx) => (
                <div key={idx} className="elevated-card bento-interactive rounded-2xl p-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold accent-cyan">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {step.minuteRange}
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                    {step.focusTopic}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {step.action}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 accent-emerald" aria-hidden="true" />
            <h3 className="text-lg font-bold text-[var(--text-primary)]">Multi-Class Trend</h3>
          </div>

          {state.multiClassTrends.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Your class trend history will appear here across sessions.
            </p>
          ) : (
            <div className="space-y-2.5">
              {state.multiClassTrends.slice(0, 5).map((entry) => (
                <div
                  key={entry.sessionId}
                  className="elevated-card bento-interactive flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-[var(--text-primary)]">
                      {entry.subject}
                    </div>
                    <div className="truncate text-xs text-[var(--text-muted)]">
                      Room {entry.code} • {entry.totalJoined} joined • Hardest: {entry.hardestTopic}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-extrabold accent-emerald">
                      {entry.avgUnderstandingPct}%
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {entry.flaggedCount} flagged
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
