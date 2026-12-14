"use client";

import { X } from "lucide-react";
import { BentoGlowCard } from "../ui/BentoGlowCard";

interface CountdownRingProps {
  secondsLeft: number;
  totalSeconds?: number;
  onCancel: () => void;
}

/**
 * Animated circular SVG 7-second Cancel/Undo countdown ring displayed before
 * submitting a student pulse signal to the server.
 */
export function CountdownRing({
  secondsLeft,
  totalSeconds = 7,
  onCancel,
}: CountdownRingProps) {
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - secondsLeft / totalSeconds);

  return (
    <BentoGlowCard spotlight interactive={false} glowTone="cyan" className="p-6 text-center">
      <section role="timer" aria-live="polite" className="flex flex-col items-center">
        <div className="relative flex h-28 w-28 items-center justify-center">
          <div
            className="pointer-events-none absolute inset-1 rounded-full bg-cyan-500/15 blur-md"
            aria-hidden="true"
          />
        <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={ringRadius}
            fill="none"
            stroke="rgba(148,163,184,0.28)"
            strokeWidth="8"
          />
          <circle
            cx="50"
            cy="50"
            r={ringRadius}
            fill="none"
            stroke="#0891b2"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringOffset}
            className="transition-[stroke-dashoffset] duration-300 ease-linear"
          />
        </svg>
        <span className="font-mono-code tabular-nums absolute text-2xl font-extrabold accent-cyan">
          {secondsLeft}s
        </span>
      </div>

      <h2 className="tabular-nums mt-3 text-lg font-extrabold text-[var(--text-primary)]">
        Sending in {secondsLeft}s...
      </h2>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        Changed your mind or tapped by mistake? Cancel now and your vote stays unused.
      </p>

      <button
        type="button"
        onClick={onCancel}
        className="pill-rose mt-5 inline-flex min-h-[48px] min-w-[180px] items-center justify-center gap-2 rounded-2xl px-6 text-sm font-extrabold transition hover:brightness-95"
      >
        <X className="h-4 w-4" aria-hidden="true" />
        <span>Cancel</span>
      </button>
      </section>
    </BentoGlowCard>
  );
}
