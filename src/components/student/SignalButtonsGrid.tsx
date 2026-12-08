"use client";

import { CheckCircle2, HelpCircle, Lightbulb, Zap } from "lucide-react";
import type { LectureButtonPreset, SignalKind } from "@/lib/types";

interface SignalButtonsGridProps {
  presets: LectureButtonPreset[];
  onSelectSignal: (kind: SignalKind) => void;
}

function getButtonGradient(tone: LectureButtonPreset["tone"]): string {
  switch (tone) {
    case "rose":
      return "from-rose-600 via-pink-600 to-rose-500 shadow-rose-500/25";
    case "amber":
      return "from-amber-500 via-orange-500 to-amber-600 shadow-amber-500/25";
    case "emerald":
      return "from-emerald-600 via-teal-600 to-emerald-500 shadow-emerald-500/25";
    default:
      return "from-indigo-600 via-violet-600 to-purple-600 shadow-indigo-500/25";
  }
}

function PresetIcon({ kind }: { kind: SignalKind }) {
  if (kind === "fast") return <Zap className="h-7 w-7" aria-hidden="true" />;
  if (kind === "example") return <Lightbulb className="h-7 w-7" aria-hidden="true" />;
  if (kind === "got_it") return <CheckCircle2 className="h-7 w-7" aria-hidden="true" />;
  return <HelpCircle className="h-7 w-7" aria-hidden="true" />;
}

/**
 * Tactile 3-button anonymous student pulse selector styled dynamically by lecture preset.
 */
export function SignalButtonsGrid({ presets, onSelectSignal }: SignalButtonsGridProps) {
  return (
    <section aria-label="Anonymous lecture pulse buttons" className="space-y-3.5">
      <p className="text-xs font-semibold text-[var(--text-secondary)]">
        Tap once — you get a <strong>7-second Cancel shield</strong> before anything is sent.
      </p>

      {presets.map((preset) => (
        <button
          key={`${preset.kind}-${preset.label}`}
          type="button"
          onClick={() => onSelectSignal(preset.kind)}
          className={`flex min-h-[76px] w-full items-center gap-4 rounded-3xl bg-gradient-to-r ${getButtonGradient(
            preset.tone
          )} px-5 py-4 text-left text-white shadow-xl transition active:scale-[0.99] hover:brightness-110`}
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <PresetIcon kind={preset.kind} />
          </div>
          <div>
            <div className="text-lg font-extrabold">{preset.label}</div>
            <div className="text-xs text-white/90">{preset.subtitle}</div>
          </div>
        </button>
      ))}
    </section>
  );
}
