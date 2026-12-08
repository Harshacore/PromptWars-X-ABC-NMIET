"use client";

import { CheckCircle2 } from "lucide-react";
import type { TopicConfig } from "@/lib/types";

interface ExitCheckCardProps {
  topics: TopicConfig[];
  hasSubmitted: boolean;
  onVote: (choice: "clear" | number) => void;
}

/**
 * 60-Second End-of-Class Exit Check poll rendered on the student's phone.
 */
export function ExitCheckCard({ topics, hasSubmitted, onVote }: ExitCheckCardProps) {
  return (
    <section className="glass-card rounded-3xl p-5 shadow-xl">
      <h2 className="text-lg font-extrabold text-[var(--text-primary)]">60-Second Exit Check</h2>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        Which topic felt hardest today? (1 tap — completely anonymous)
      </p>

      {hasSubmitted ? (
        <div className="pill-emerald mt-4 rounded-2xl p-4 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7" aria-hidden="true" />
          <p className="mt-2 text-sm font-bold">Exit Check recorded! You&apos;re all set.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {topics.map((topic) => (
            <button
              key={topic.index}
              type="button"
              onClick={() => onVote(topic.index)}
              className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-left text-sm font-bold text-[var(--text-primary)] transition hover:border-cyan-500"
            >
              <span>
                {topic.index + 1}. {topic.title}
              </span>
              <span className="text-xs font-bold accent-cyan">Tap to vote</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => onVote("clear")}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 text-sm font-extrabold text-white shadow-md transition hover:brightness-110"
          >
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span>Everything was clear</span>
          </button>
        </div>
      )}
    </section>
  );
}
