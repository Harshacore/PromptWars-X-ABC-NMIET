"use client";

import { AlertOctagon, PauseCircle, ShieldCheck } from "lucide-react";
import type { PrivacyShieldView } from "@/lib/types";
import { BentoGlowCard } from "../ui/BentoGlowCard";

interface BoardStatusCardProps {
  shield: PrivacyShieldView;
  statusPillStyle: string;
  currentTopicIndex: number;
  totalTopics: number;
  currentTopicTitle: string;
  pausedForExample: boolean;
}

/**
 * Displays the No-Shaming Privacy Shield headline, active topic, and concealed or
 * aggregate comprehension meter on the Board Command Center.
 */
export function BoardStatusCard({
  shield,
  statusPillStyle,
  currentTopicIndex,
  totalTopics,
  currentTopicTitle,
  pausedForExample,
}: BoardStatusCardProps) {
  const glowTone = shield.isGroupAlert
    ? "rose"
    : shield.statusLevel === "watch"
      ? "amber"
      : "emerald";

  return (
    <BentoGlowCard
      spotlight
      interactive={false}
      glowTone={glowTone}
      className={`border-2 p-6 transition-colors duration-500 ${
        shield.isGroupAlert
          ? "border-rose-500/70"
          : shield.statusLevel === "watch"
            ? "border-amber-500/60"
            : "border-emerald-500/40"
      }`}
    >
      <div role="status" aria-live={shield.isGroupAlert ? "assertive" : "polite"}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold ${statusPillStyle}`}
          >
            {shield.isGroupAlert ? (
              <AlertOctagon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {shield.isGroupAlert
                ? "GROUP ALERT TRIGGERED"
                : shield.statusLevel === "watch"
                  ? "WATCH THRESHOLD"
                  : "NO-SHAMING SHIELD ACTIVE"}
            </span>
          </span>

          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {shield.headline}
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{shield.subtext}</p>

          {pausedForExample && (
            <div className="pill-amber mt-3 inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold">
              <PauseCircle className="h-4 w-4" aria-hidden="true" />
              <span>Paused on Topic {currentTopicIndex + 1} for quick example</span>
            </div>
          )}
        </div>

        <div className="elevated-card rounded-2xl px-4 py-3 text-right">
          <div className="text-xs font-semibold text-[var(--text-muted)]">
            Active Topic ({currentTopicIndex + 1} of {totalTopics})
          </div>
          <div className="text-lg font-extrabold accent-cyan">{currentTopicTitle}</div>
        </div>
      </div>

      <div className="mt-5">
        {shield.hideExactNumbers ? (
          <div className="elevated-card flex items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
            <span className="font-bold accent-emerald">
              Silence = Understanding active — individual &amp; small-group signals are privately
              protected with AI textbook cards.
            </span>
            <span className="shrink-0 font-bold text-[var(--text-muted)]">Small counts hidden</span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="tabular-nums flex flex-wrap items-center justify-between text-xs font-bold">
              <span className="accent-emerald">
                Understanding (Silent): {shield.visibleUnderstandingCount ?? 0} students
              </span>
              <span className="accent-rose">
                Requesting Clarity: {shield.visibleStrugglingCount ?? 0} students (
                {shield.strugglePctExact}%)
              </span>
            </div>
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-900/30">
              <div
                className="bg-gradient-to-r from-emerald-500 to-teal-400 transition-[width] duration-300"
                style={{ width: `${Math.max(0, 100 - shield.strugglePctExact)}%` }}
              />
              <div
                className="bg-gradient-to-r from-amber-500 to-rose-500 transition-[width] duration-300"
                style={{ width: `${shield.strugglePctExact}%` }}
              />
            </div>
            {shield.visibleSignals && (
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="pill-rose rounded-lg px-2.5 py-1 font-bold">
                  Lost / Clarity: {shield.visibleSignals.lost}
                </span>
                <span className="pill-amber rounded-lg px-2.5 py-1 font-bold">
                  Too Fast: {shield.visibleSignals.fast}
                </span>
                <span className="pill-indigo rounded-lg px-2.5 py-1 font-bold">
                  Need Example: {shield.visibleSignals.example}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </BentoGlowCard>
  );
}
