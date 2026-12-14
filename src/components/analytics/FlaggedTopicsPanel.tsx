"use client";

import { CheckCircle2, Flag, Flame } from "lucide-react";
import type { FlaggedTopicItem } from "@/lib/types";
import { BentoGlowCard } from "../ui/BentoGlowCard";

interface FlaggedTopicsPanelProps {
  flaggedTopics: FlaggedTopicItem[];
}

/**
 * Side panel displaying priority-ranked Flagged Topics to Re-Explain, including
 * topics that received quiet signals below the live Group Alert threshold.
 */
export function FlaggedTopicsPanel({ flaggedTopics }: FlaggedTopicsPanelProps) {
  return (
    <BentoGlowCard glowTone="rose" interactive={false} className="p-5 sm:p-6 lg:col-span-5">
      <aside aria-label="Flagged topics to re-explain">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flag className="h-5 w-5 accent-rose" aria-hidden="true" />
          <h3 className="text-lg font-bold text-[var(--text-primary)]">
            Flagged Topics to Re-Explain
          </h3>
        </div>
        <span className="pill-rose rounded-full px-2.5 py-0.5 text-xs font-bold">
          {flaggedTopics.length} flagged
        </span>
      </div>

      {flaggedTopics.length === 0 ? (
        <div className="elevated-card rounded-2xl p-5 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 accent-emerald" aria-hidden="true" />
          <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">Zero Topics Flagged!</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            No quiet confusion signals or exit-check difficulty votes were recorded.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {flaggedTopics.map((item) => {
            const priorityStyle =
              item.priority === "Critical"
                ? "pill-rose"
                : item.priority === "High"
                  ? "pill-amber"
                  : "pill-indigo";

            return (
              <div
                key={item.index}
                className="elevated-card bento-interactive rounded-2xl p-4 hover:border-cyan-500/50"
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
    </BentoGlowCard>
  );
}
