"use client";

import { Users } from "lucide-react";
import { BentoGlowCard } from "../ui/BentoGlowCard";

interface ClassStrengthCardProps {
  totalJoined: number;
}

const PRESENCE_DOT_COLORS = [
  "bg-cyan-500",
  "bg-indigo-500",
  "bg-emerald-500",
  "bg-violet-500",
  "bg-sky-500",
];

/**
 * Displays Live Class Joining Strength with animated glowing student presence dots.
 */
export function ClassStrengthCard({ totalJoined }: ClassStrengthCardProps) {
  const visibleDotsCount = Math.min(48, totalJoined);

  return (
    <BentoGlowCard glowTone="cyan" className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Live Class Joining Strength
        </span>
        <Users className="h-4 w-4 accent-cyan" aria-hidden="true" />
      </div>

      <div className="mt-2 flex items-baseline gap-2" aria-live="polite">
        <span className="tabular-nums bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-500 bg-clip-text text-4xl font-extrabold text-transparent">
          {totalJoined}
        </span>
        <span className="text-sm font-bold text-[var(--text-secondary)]">Joined Live</span>
      </div>

      <div
        className="mt-4 flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
        aria-label={`${totalJoined} connected student devices`}
      >
        {totalJoined === 0 ? (
          <span className="text-xs text-[var(--text-muted)]">
            Presence dots appear here as students scan the QR code...
          </span>
        ) : (
          <>
            {Array.from({ length: visibleDotsCount }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-2.5 rounded-full ${
                  PRESENCE_DOT_COLORS[idx % PRESENCE_DOT_COLORS.length]
                } shadow-sm animate-pulse-soft`}
              />
            ))}
            {totalJoined > visibleDotsCount && (
              <span className="pill-indigo ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold">
                +{totalJoined - visibleDotsCount}
              </span>
            )}
          </>
        )}
      </div>
    </BentoGlowCard>
  );
}
