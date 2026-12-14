"use client";

import { AlertTriangle, BarChart3, CheckCircle2, Crown } from "lucide-react";
import { useState } from "react";
import type { DifficultyBand, EndOfClassAnalytics, TopicSnapshot } from "@/lib/types";
import { BentoGlowCard } from "../ui/BentoGlowCard";

interface DifficultyChartPanelProps {
  analytics: EndOfClassAnalytics;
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

/**
 * Interactive gradient column chart breaking down Topic Difficulty across live
 * pulse signals, exit-check votes, and Quick Check accuracy.
 */
export function DifficultyChartPanel({ analytics }: DifficultyChartPanelProps) {
  const [hoveredTopic, setHoveredTopic] = useState<TopicSnapshot | null>(null);

  const activeInspection =
    hoveredTopic ??
    analytics.topics.find((t) => t.difficultyBand === "Hardest") ??
    analytics.topics[0] ??
    null;

  return (
    <BentoGlowCard spotlight interactive={false} glowTone="indigo" className="p-5 sm:p-6 lg:col-span-7">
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

      <div className="overflow-x-auto pb-2">
        <ul
          className="grid gap-3 pt-4"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, analytics.topics.length)}, minmax(78px, 1fr))`,
          }}
          aria-label="Topic difficulty column chart"
        >
        {analytics.topics.map((topic) => {
          const meta = getBandMeta(topic.difficultyBand);
          const BandIcon = meta.Icon;
          const barHeightPct = Math.max(12, Math.min(100, Math.round(topic.difficultyScore)));
          const isSelected = activeInspection?.index === topic.index;

          return (
            <li key={topic.index} className="list-none">
              <button
                type="button"
                onMouseEnter={() => setHoveredTopic(topic)}
                onFocus={() => setHoveredTopic(topic)}
                onClick={() => setHoveredTopic(topic)}
                className={`group flex w-full flex-col items-center rounded-2xl p-2 text-center transition ${
                  isSelected
                    ? "bg-indigo-500/15 ring-2 ring-cyan-500/70"
                    : "hover:bg-indigo-500/10"
                }`}
                aria-label={`Topic ${topic.index + 1}: ${topic.title}, difficulty ${topic.difficultyScore} out of 100, rated ${meta.label}`}
              >
                <span className="tabular-nums mb-1 text-xs font-extrabold text-[var(--text-primary)]">
                  {topic.difficultyScore}
                </span>

                <div className="flex h-44 w-full max-w-[68px] items-end justify-center rounded-2xl bg-slate-900/20 p-1.5 ring-1 ring-slate-400/25">
                  <div
                    className={`w-full rounded-xl bg-gradient-to-t ${meta.barClass} shadow-lg transition-[height] duration-300`}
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
            </li>
          );
        })}
        </ul>
      </div>

      {activeInspection && (
        <div className="elevated-card mt-5 rounded-2xl p-4" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-[var(--text-primary)]">
              Topic {activeInspection.index + 1}: {activeInspection.title}
            </div>
            <div className="text-xs font-bold accent-cyan">
              Understanding: {activeInspection.understandingCount}/{activeInspection.totalJoinedAtEnd}{" "}
              • Exit Votes: {activeInspection.exitCheckVotes}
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
    </BentoGlowCard>
  );
}
