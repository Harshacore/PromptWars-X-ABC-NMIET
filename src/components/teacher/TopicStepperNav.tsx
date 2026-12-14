"use client";

import { CheckCircle2, Flag } from "lucide-react";
import type { SessionPhase, TopicConfig, TopicSnapshot } from "@/lib/types";

interface TopicStepperNavProps {
  topics: TopicConfig[];
  currentTopicIndex: number;
  phase: SessionPhase;
  completedTopics: TopicSnapshot[];
  exitCheckTotalVotes: number;
}

/**
 * Interactive horizontal Topic Stepper Timeline showing active topic, completed checkmarks,
 * and silent-flagged review indicators.
 */
export function TopicStepperNav({
  topics,
  currentTopicIndex,
  phase,
  completedTopics,
  exitCheckTotalVotes,
}: TopicStepperNavProps) {
  return (
    <nav
      aria-label="Lecture topics timeline"
      className="glass-card bento-dot-bg flex items-center gap-2 overflow-x-auto rounded-2xl p-3"
    >
      {topics.map((topic, idx) => {
        const isActive = phase === "live" && idx === currentTopicIndex;
        const completed = completedTopics.find((c) => c.index === idx);
        const isDone = Boolean(completed) || idx < currentTopicIndex;

        return (
          <div
            key={topic.index}
            aria-current={isActive ? "step" : undefined}
            className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition duration-200 ${
              isActive
                ? "border-cyan-400 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-lg shadow-cyan-500/20"
                : isDone
                  ? "pill-emerald"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
            }`}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/20 text-[11px] font-extrabold">
              {isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                idx + 1
              )}
            </span>
            <span>{topic.title}</span>
            {completed?.flaggedForReview && (
              <Flag
                className="h-3.5 w-3.5 accent-amber"
                aria-label="Quietly flagged for end-of-class review"
              />
            )}
          </div>
        );
      })}

      {phase === "exit_check" && (
        <div className="pill-amber flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold">
          <span>60s Exit Check Active ({exitCheckTotalVotes} votes)</span>
        </div>
      )}
    </nav>
  );
}
