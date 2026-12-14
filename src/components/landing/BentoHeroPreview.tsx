import { Activity, BookOpen, Clock, ShieldCheck, Users } from "lucide-react";
import { BentoGlowCard } from "../ui/BentoGlowCard";

const PREVIEW_DOT_COLORS = [
  "bg-cyan-400",
  "bg-indigo-400",
  "bg-emerald-400",
  "bg-violet-400",
  "bg-sky-400",
  "bg-teal-400",
  "bg-indigo-400",
  "bg-cyan-400",
];

/**
 * Multi-tile Bento Grid showcase preview on the landing page displaying simulated
 * live SSE pulse telemetry, Privacy Shield protection, presence dots, and 7s Undo state.
 */
export function BentoHeroPreview() {
  return (
    <div className="grid grid-cols-6 gap-3" aria-label="Live PulseClass+ Bento Preview">
      <BentoGlowCard
        spotlight
        glowTone="cyan"
        className="col-span-6 p-4 sm:col-span-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="pill-cyan flex h-8 w-8 items-center justify-center rounded-xl">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-xs font-extrabold text-[var(--text-primary)]">
                Live Pulse Bento Preview
              </div>
              <div className="text-xs text-[var(--text-muted)]">Real-time SSE waveform</div>
            </div>
          </div>
          <span className="pill-emerald inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-soft" />
            On Track
          </span>
        </div>

        <div className="elevated-card mt-3 rounded-2xl p-2.5">
          <svg
            viewBox="0 0 220 52"
            className="h-12 w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="heroWaveArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(6, 182, 212, 0.34)" />
                <stop offset="100%" stopColor="rgba(6, 182, 212, 0.02)" />
              </linearGradient>
            </defs>
            <path
              d="M2 38 C 28 36, 42 26, 68 29 C 94 32, 108 18, 136 22 C 164 26, 182 14, 214 19 L 214 50 L 2 50 Z"
              fill="url(#heroWaveArea)"
            />
            <path
              d="M2 38 C 28 36, 42 26, 68 29 C 94 32, 108 18, 136 22 C 164 26, 182 14, 214 19"
              fill="none"
              stroke="#06b6d4"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="214" cy="19" r="3.5" fill="#10b981" className="animate-pulse-soft" />
          </svg>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-semibold">
              #SSE
            </span>
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-semibold">
              #ZeroLogin
            </span>
          </div>
          <span className="font-semibold accent-emerald">Class Status: On Track</span>
        </div>
      </BentoGlowCard>

      <BentoGlowCard glowTone="emerald" className="col-span-3 p-4 sm:col-span-2">
        <div className="flex items-center justify-between">
          <span className="pill-emerald flex h-8 w-8 items-center justify-center rounded-xl">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="pill-emerald rounded-full px-2 py-0.5 text-xs font-bold">Active</span>
        </div>
        <div className="mt-3">
          <div className="tabular-nums text-2xl font-extrabold accent-emerald">&lt;15%</div>
          <div className="mt-0.5 text-xs font-bold text-[var(--text-primary)]">No-Shaming Shield</div>
          <p className="mt-1 text-xs leading-snug text-[var(--text-muted)]">
            Hides small counts cleanly
          </p>
        </div>
      </BentoGlowCard>

      <BentoGlowCard glowTone="indigo" className="col-span-3 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="pill-indigo flex h-8 w-8 items-center justify-center rounded-xl">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-xs font-bold text-[var(--text-muted)]">Joined Live</span>
          </div>
          <span className="tabular-nums text-xl font-extrabold accent-cyan">42</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2">
          {PREVIEW_DOT_COLORS.map((dotClass, idx) => (
            <span key={idx} className={`h-2.5 w-2.5 rounded-full ${dotClass} animate-pulse-soft`} />
          ))}
          <span className="ml-auto text-xs font-bold text-[var(--text-muted)]">+34</span>
        </div>
      </BentoGlowCard>

      <BentoGlowCard glowTone="violet" className="col-span-6 p-4 sm:col-span-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="pill-violet flex h-8 w-8 items-center justify-center rounded-xl">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="tabular-nums text-sm font-extrabold accent-violet">7s Undo Ring</div>
              <div className="text-xs text-[var(--text-muted)]">Cancel accidental taps</div>
            </div>
          </div>
          <span className="pill-amber inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold">
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            Gemini AI
          </span>
        </div>
      </BentoGlowCard>
    </div>
  );
}
