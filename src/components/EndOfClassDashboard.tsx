"use client";

import {
  AlertTriangle,
  BarChart3,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  Crown,
  Flame,
  Flag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { saveLocalCourseRecord } from "@/lib/client-course-memory";
import type { DifficultyBand, RecapPlanPayload, TeacherPublicState, TopicSnapshot } from "@/lib/types";

interface EndOfClassDashboardProps {
  state: TeacherPublicState;
}

function getBandMeta(band: DifficultyBand) {
  switch (band) {
    case "Hardest":
      return {
        barClass: "from-rose-500 via-pink-500 to-amber-400",
        badgeClass: "pill-rose",
        Icon: Crown,
        label: "Hardest",
      };
    case "Medium":
      return {
        barClass: "from-amber-500 via-orange-400 to-yellow-300",
        badgeClass: "pill-amber",
        Icon: AlertTriangle,
        label: "Medium",
      };
    default:
      return {
        barClass: "from-emerald-500 via-teal-400 to-cyan-400",
        badgeClass: "pill-emerald",
        Icon: CheckCircle2,
        label: "Easy",
      };
  }
}

function formatJoinedStudentCount(count: number): string {
  return `${count} joined ${count === 1 ? "student" : "students"}`;
}

export function EndOfClassDashboard({ state }: EndOfClassDashboardProps) {
  const analytics = state.endAnalytics;
  const [hoveredTopic, setHoveredTopic] = useState<TopicSnapshot | null>(null);
  const [recapPlan, setRecapPlan] = useState<RecapPlanPayload | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [summaryCopied, setSummaryCopied] = useState(false);

  // Persist completed class record into client Course Memory for returning subjects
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
        if (active && data?.plan) {
          setRecapPlan(data.plan);
        }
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

  if (!analytics) {
    return null;
  }

  const activeInspection =
    hoveredTopic ??
    analytics.topics.find((t) => t.difficultyBand === "Hardest") ??
    analytics.topics[0] ??
    null;

  const buildMarkdownSummary = (): string => {
    const lines = [
      `# ${state.subject} — PulseClass+ Comprehension Report (Room ${state.code})`,
      `- **Joined:** ${formatJoinedStudentCount(state.totalJoined)}`,
      `- **Perceived Clarity:** ${analytics.perceivedClarityPct}%`,
      analytics.verifiedUnderstandingPct !== null
        ? `- **Verified Understanding (Quick Check):** ${analytics.verifiedUnderstandingPct}% (${analytics.quickCheckTotalResponses} responses)`
        : `- **Verified Understanding (Quick Check):** Not launched`,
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
    return lines.join("\n");
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownSummary());
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 2200);
    } catch {
      setSummaryCopied(false);
    }
  };

  return (
    <section className="space-y-6" aria-label="End of class analytics and recap plan">
      {/* Top Summary Hero Banner */}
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
            <div className="elevated-card rounded-2xl px-4 py-2.5 text-center">
              <div className="text-xs font-medium text-[var(--text-muted)]">Perceived Clarity</div>
              <div className="text-2xl font-extrabold accent-emerald">
                {analytics.perceivedClarityPct}%
              </div>
            </div>
            <div className="elevated-card rounded-2xl px-4 py-2.5 text-center">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                Verified Understanding
              </div>
              <div className="text-2xl font-extrabold accent-violet">
                {analytics.verifiedUnderstandingPct !== null
                  ? `${analytics.verifiedUnderstandingPct}%`
                  : "—"}
              </div>
            </div>
            <div className="elevated-card rounded-2xl px-4 py-2.5 text-center">
              <div className="text-xs font-medium text-[var(--text-muted)]">Exit Check Votes</div>
              <div className="text-2xl font-extrabold accent-cyan">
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

      {/* Two-Column Core Results */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Interactive Graph */}
        <div className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 accent-cyan" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                Topic Difficulty Breakdown
              </h3>
            </div>
            {analytics.hardestTopicTitle && (
              <span className="pill-rose inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Hardest: {analytics.hardestTopicTitle}
              </span>
            )}
          </div>

          <div
            className="grid gap-4 pt-4"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, analytics.topics.length)}, minmax(0, 1fr))`,
            }}
            role="list"
            aria-label="Topic difficulty column chart"
          >
            {analytics.topics.map((topic) => {
              const meta = getBandMeta(topic.difficultyBand);
              const BandIcon = meta.Icon;
              const barHeightPct = Math.max(12, Math.min(100, Math.round(topic.difficultyScore)));
              const isSelected = activeInspection?.index === topic.index;

              return (
                <button
                  key={topic.index}
                  type="button"
                  onMouseEnter={() => setHoveredTopic(topic)}
                  onFocus={() => setHoveredTopic(topic)}
                  onClick={() => setHoveredTopic(topic)}
                  className={`group flex flex-col items-center rounded-2xl p-2 text-center transition ${
                    isSelected
                      ? "bg-indigo-500/15 ring-2 ring-cyan-500/70"
                      : "hover:bg-indigo-500/10"
                  }`}
                  aria-label={`Topic ${topic.index + 1}: ${topic.title}, difficulty ${topic.difficultyScore} out of 100, rated ${meta.label}`}
                >
                  <span className="mb-1 text-xs font-extrabold text-[var(--text-primary)]">
                    {topic.difficultyScore}
                  </span>

                  <div className="flex h-44 w-full max-w-[68px] items-end justify-center rounded-2xl bg-slate-900/20 p-1.5 ring-1 ring-slate-400/25">
                    <div
                      className={`w-full rounded-xl bg-gradient-to-t ${meta.barClass} shadow-lg transition-all duration-500`}
                      style={{ height: `${barHeightPct}%` }}
                    />
                  </div>

                  <span
                    className={`mt-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                  >
                    <BandIcon className="h-3 w-3" aria-hidden="true" />
                    {meta.label}
                  </span>

                  <span className="mt-1.5 line-clamp-2 text-xs font-semibold text-[var(--text-secondary)]">
                    {topic.index + 1}. {topic.title}
                  </span>
                </button>
              );
            })}
          </div>

          {activeInspection && (
            <div className="elevated-card mt-5 rounded-2xl p-4" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  Topic {activeInspection.index + 1}: {activeInspection.title}
                </div>
                <div className="text-xs font-bold accent-cyan">
                  Understanding: {activeInspection.understandingCount}/
                  {activeInspection.totalJoinedAtEnd} • Exit Votes:{" "}
                  {activeInspection.exitCheckVotes}
                  {activeInspection.verifiedAccuracyPct !== null
                    ? ` • Quick Check: ${activeInspection.verifiedAccuracyPct}%`
                    : ""}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="pill-rose rounded-lg px-2.5 py-1 font-bold">
                  Lost: {activeInspection.signals.lost}
                </span>
                <span className="pill-amber rounded-lg px-2.5 py-1 font-bold">
                  Too Fast: {activeInspection.signals.fast}
                </span>
                <span className="pill-indigo rounded-lg px-2.5 py-1 font-bold">
                  Need Example: {activeInspection.signals.example}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Side Panel: Flagged Topics to Re-Explain */}
        <aside
          className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-5"
          aria-label="Flagged topics to re-explain"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flag className="h-5 w-5 accent-rose" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                Flagged Topics to Re-Explain
              </h3>
            </div>
            <span className="pill-rose rounded-full px-2.5 py-0.5 text-xs font-bold">
              {analytics.flaggedTopics.length} flagged
            </span>
          </div>

          {analytics.flaggedTopics.length === 0 ? (
            <div className="elevated-card rounded-2xl p-5 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 accent-emerald" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">
                Zero Topics Flagged!
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                No quiet confusion signals or exit-check difficulty votes were recorded.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {analytics.flaggedTopics.map((item) => {
                const priorityStyle =
                  item.priority === "Critical"
                    ? "pill-rose"
                    : item.priority === "High"
                      ? "pill-amber"
                      : "pill-indigo";

                return (
                  <div
                    key={item.index}
                    className="elevated-card rounded-2xl p-4 transition hover:border-cyan-500/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-[var(--text-muted)]">
                          Topic {item.index + 1}
                        </span>
                        <h4 className="text-sm font-bold text-[var(--text-primary)]">{item.title}</h4>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${priorityStyle}`}
                      >
                        <Flame className="h-3 w-3" aria-hidden="true" />
                        {item.priority}
                      </span>
                    </div>

                    <ul className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
                      {item.reasons.map((reason, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Row: 4-Minute Recap + Copy Summary + Multi-Class Trend */}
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
                <div key={idx} className="elevated-card rounded-2xl p-4">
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

        {/* Multi-Class Trend */}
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
                  className="elevated-card flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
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
