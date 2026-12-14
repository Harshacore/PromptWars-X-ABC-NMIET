"use client";

import { Activity } from "lucide-react";
import type { ClassStatusLevel, PulsePoint } from "@/lib/types";
import { BentoGlowCard } from "./ui/BentoGlowCard";

interface PulseWaveSvgProps {
  points: PulsePoint[];
  statusLevel: ClassStatusLevel;
  hideExactNumbers: boolean;
}

export function PulseWaveSvg({ points, statusLevel, hideExactNumbers }: PulseWaveSvgProps) {
  const width = 680;
  const height = 160;
  const padX = 16;
  const padY = 20;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const series =
    points.length >= 2
      ? points
      : [
          { timestamp: 1, intensity: 6, totalSignals: 0, label: "Baseline" },
          { timestamp: 2, intensity: 9, totalSignals: 0, label: "Listening" },
          ...(points.length === 1 ? points : []),
        ];

  const coords = series.map((pt, idx) => {
    const x = padX + (idx / Math.max(1, series.length - 1)) * usableW;
    // When Privacy Shield hides small counts, keep the wave gently calm (<18% height)
    const rawIntensity = hideExactNumbers ? Math.min(18, Math.max(6, pt.intensity)) : pt.intensity;
    const clamped = Math.max(4, Math.min(100, rawIntensity));
    const y = padY + usableH - (clamped / 100) * usableH;
    return { x, y, pt };
  });

  const linePath = coords.reduce((acc, curr, idx) => {
    if (idx === 0) return `M ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    const prev = coords[idx - 1]!;
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    return `${acc} C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }, "");

  const last = coords[coords.length - 1]!;
  const first = coords[0]!;
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${(height - 8).toFixed(1)} L ${first.x.toFixed(1)} ${(height - 8).toFixed(1)} Z`;

  const palette =
    statusLevel === "group_alert"
      ? { stroke: "#e11d48", stopA: "rgba(244,63,94,0.38)", stopB: "rgba(244,63,94,0.02)", badge: "accent-rose" }
      : statusLevel === "watch"
        ? { stroke: "#d97706", stopA: "rgba(245,158,11,0.34)", stopB: "rgba(245,158,11,0.02)", badge: "accent-amber" }
        : { stroke: "#0d9488", stopA: "rgba(20,184,166,0.32)", stopB: "rgba(6,182,212,0.02)", badge: "accent-emerald" };

  // Never leak small individual event labels (e.g. "+1 lost") while Privacy Shield is active
  const latestLabelDisplay = hideExactNumbers
    ? "Shielded — class status calm"
    : last.pt.label;

  const glowTone =
    statusLevel === "group_alert" ? "rose" : statusLevel === "watch" ? "amber" : "emerald";

  return (
    <BentoGlowCard spotlight interactive={false} glowTone={glowTone} className="p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className={`h-4 w-4 ${palette.badge}`} aria-hidden="true" />
          <h3 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
            Live Class Pulse Seismograph
          </h3>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
          {hideExactNumbers ? "Shielded calm wave" : "Elevated signal wave"}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full overflow-visible"
        role="img"
        aria-label={`Live class comprehension pulse wave. Current status is ${statusLevel.replace("_", " ")}.`}
      >
        <defs>
          <linearGradient id={`pulseGrad-${statusLevel}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.stopA} />
            <stop offset="100%" stopColor={palette.stopB} />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((ratio) => {
          const gy = (padY + usableH * ratio).toFixed(1);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={gy}
              y2={gy}
              stroke="rgba(148,163,184,0.22)"
              strokeDasharray="4 6"
            />
          );
        })}

        <path d={areaPath} fill={`url(#pulseGrad-${statusLevel})`} />
        <path
          d={linePath}
          fill="none"
          stroke={palette.stroke}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {coords.map((item, idx) => (
          <circle
            key={`${item.pt.timestamp}-${idx}`}
            cx={item.x}
            cy={item.y}
            r={idx === coords.length - 1 ? 5.5 : 2.8}
            fill={palette.stroke}
            opacity={idx === coords.length - 1 ? 1 : 0.75}
          >
            <title>{hideExactNumbers ? "Shielded class pulse" : item.pt.label}</title>
          </circle>
        ))}

        <circle
          cx={last.x}
          cy={last.y}
          r="10"
          fill="none"
          stroke={palette.stroke}
          strokeWidth="2"
          opacity="0.45"
          className="animate-pulse-soft"
        />
      </svg>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span>Session start</span>
        <span>Latest event: {latestLabelDisplay}</span>
      </div>
    </BentoGlowCard>
  );
}
