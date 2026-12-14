import type { ReactNode } from "react";

export type BentoGlowTone = "indigo" | "cyan" | "emerald" | "violet" | "amber" | "rose" | "none";

interface BentoGlowCardProps {
  children: ReactNode;
  className?: string;
  glowTone?: BentoGlowTone;
  interactive?: boolean;
  spotlight?: boolean;
}

const TOP_RIM_BY_TONE: Record<BentoGlowTone, string> = {
  indigo: "via-indigo-400/70",
  cyan: "via-cyan-400/70",
  emerald: "via-emerald-400/70",
  violet: "via-violet-400/70",
  amber: "via-amber-400/75",
  rose: "via-rose-400/75",
  none: "via-transparent",
};

const HOVER_GLOW_BY_TONE: Record<BentoGlowTone, string> = {
  indigo: "hover:border-indigo-400/50",
  cyan: "hover:border-cyan-400/50",
  emerald: "hover:border-emerald-400/50",
  violet: "hover:border-violet-400/50",
  amber: "hover:border-amber-400/50",
  rose: "hover:border-rose-400/50",
  none: "",
};

/**
 * Purely visual Bento Glassmorphism wrapper (adapted from 21st Bento Grid) adding
 * a subtle dot-matrix texture, luminous top specular rim, and GPU-only hover lift.
 */
export function BentoGlowCard({
  children,
  className = "",
  glowTone = "indigo",
  interactive = true,
  spotlight = false,
}: BentoGlowCardProps) {
  return (
    <div
      className={`glass-card group relative overflow-hidden rounded-3xl ${
        interactive ? `bento-interactive ${HOVER_GLOW_BY_TONE[glowTone]}` : ""
      } ${className}`}
    >
      <div
        className={`bento-dot-bg pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          spotlight ? "opacity-90" : "opacity-0 group-hover:opacity-85"
        }`}
        aria-hidden="true"
      />
      {glowTone !== "none" && (
        <div
          className={`pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent ${TOP_RIM_BY_TONE[glowTone]} to-transparent`}
          aria-hidden="true"
        />
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
