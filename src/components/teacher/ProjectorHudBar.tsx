"use client";

import {
  AlertOctagon,
  ArrowRightCircle,
  ExternalLink,
  HelpCircle,
  Maximize2,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { TeacherPublicState } from "@/lib/types";
import { QrCodeCard } from "../QrCodeCard";
import { BentoGlowCard } from "../ui/BentoGlowCard";

interface ProjectorHudBarProps {
  state: TeacherPublicState;
  statusPillStyle: string;
  floatingActive: boolean;
  busyAction: string | null;
  onOpenPopOut: () => void;
  onExpandAnalytics: () => void;
  onLaunchQuickCheck: () => void;
  onCheckIn: () => void;
  onLaunchExitCheck: () => void;
  onEndClass: () => void;
}

/**
 * Compact On-Screen Presenter HUD Bar for Laptop / Projector mode that keeps
 * slides and code IDEs uncluttered while surfacing live status and actions.
 */
export function ProjectorHudBar({
  state,
  statusPillStyle,
  floatingActive,
  busyAction,
  onOpenPopOut,
  onExpandAnalytics,
  onLaunchQuickCheck,
  onCheckIn,
  onLaunchExitCheck,
  onEndClass,
}: ProjectorHudBarProps) {
  const shield = state.privacyShield;
  const currentTopic = state.topics[state.currentTopicIndex];

  return (
    <section className="space-y-5" aria-label="Compact Laptop Presenter HUD">
      <BentoGlowCard
        spotlight
        interactive={false}
        glowTone={shield.isGroupAlert ? "rose" : "violet"}
        className="border-2 border-violet-500/45 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span
              role="status"
              aria-live={shield.isGroupAlert ? "assertive" : "polite"}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${statusPillStyle}`}
            >
              {shield.isGroupAlert ? (
                <AlertOctagon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{shield.headline}</span>
            </span>

            <span className="pill-cyan tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Class Strength: {state.totalJoined} Joined Live
            </span>

            <span className="text-xs font-bold text-[var(--text-secondary)]">
              Topic {state.currentTopicIndex + 1}/{state.topics.length}:{" "}
              <strong className="text-[var(--text-primary)]">{currentTopic?.title}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenPopOut}
              className="pill-cyan inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition hover:brightness-95"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>{floatingActive ? "HUD Floating Active" : "Pop-Out Mini Floating Window"}</span>
            </button>

            <button
              type="button"
              onClick={onExpandAnalytics}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:border-indigo-500"
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              <span>Expand Full Analytics</span>
            </button>
          </div>
        </div>

        {state.activeQuickCheck && state.quickCheckAggregate && (
          <div className="pill-violet mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold">
            <span>Quick Check Live: {state.activeQuickCheck.question}</span>
            <span>
              {state.quickCheckAggregate.totalAnswered} answered •{" "}
              {state.quickCheckAggregate.accuracyPct}% accurate
            </span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
          <div className="text-xs text-[var(--text-muted)]">
            Join Code: <strong className="font-mono-code accent-cyan">{state.code}</strong> • Keep
            slides or IDE open while monitoring live classroom comprehension.
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {state.phase === "live" && (
              <>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onLaunchQuickCheck}
                  className="pill-violet inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Quick 1-Question Check</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onCheckIn}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-4 text-xs font-extrabold text-white shadow transition hover:brightness-110"
                >
                  <ArrowRightCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {state.currentTopicIndex < state.topics.length - 1
                      ? "Check In & Next Topic"
                      : "Check In Final Topic"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onLaunchExitCheck}
                  className="pill-amber inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
                >
                  <span>Launch Exit Check</span>
                </button>
              </>
            )}

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={onEndClass}
              className="pill-rose inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
            >
              <span>End Class</span>
            </button>
          </div>
        </div>
      </BentoGlowCard>

      <div className="grid gap-5 md:grid-cols-2">
        <QrCodeCard code={state.code} compact />
        <BentoGlowCard glowTone="indigo" className="flex flex-col justify-center p-5">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            Uncluttered Slide &amp; Code Projection Mode
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            Click <strong>Pop-Out Mini Floating Window</strong> above to float a slim always-on HUD
            over PowerPoint, Google Slides, or VS Code. Expand full analytics anytime.
          </p>
        </BentoGlowCard>
      </div>
    </section>
  );
}
