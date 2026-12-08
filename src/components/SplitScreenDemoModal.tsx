"use client";

import {
  AlertOctagon,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { evaluatePrivacyShield } from "@/lib/privacy-shield";
import type { PulsePoint, SignalKind } from "@/lib/types";
import { useFocusTrap } from "@/lib/use-focus-trap";
import { PulseWaveSvg } from "./PulseWaveSvg";

interface SplitScreenDemoModalProps {
  open: boolean;
  onClose: () => void;
}

export function SplitScreenDemoModal({ open, onClose }: SplitScreenDemoModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, dialogRef, onClose);

  const [totalJoined, setTotalJoined] = useState(25);
  const [struggling, setStruggling] = useState(1);
  const [signals, setSignals] = useState({ lost: 1, fast: 0, example: 0 });
  const [pulsePoints, setPulsePoints] = useState<PulsePoint[]>([
    { timestamp: 1, intensity: 4, totalSignals: 1, label: "Arrays: +1 lost" },
  ]);

  const [pendingSignal, setPendingSignal] = useState<SignalKind | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(7);
  const [studentSubmitted, setStudentSubmitted] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  if (!open) return null;

  const shield = evaluatePrivacyShield({
    totalJoined,
    strugglingCount: struggling,
    signals,
    currentTopicTitle: "Nested Loops",
    smallRoomScaling: false,
  });

  const commitDemoTap = (kind: SignalKind) => {
    setStudentSubmitted(true);
    setPendingSignal(null);
    setSecondsLeft(7);
    const nextStruggling = Math.min(totalJoined, struggling + 1);
    setStruggling(nextStruggling);
    setSignals((prev) => ({
      lost: prev.lost + (kind === "lost" ? 1 : 0),
      fast: prev.fast + (kind === "fast" ? 1 : 0),
      example: prev.example + (kind === "example" ? 1 : 0),
    }));
    setPulsePoints((prev) => [
      ...prev.slice(-14),
      {
        timestamp: Date.now(),
        intensity: Math.round((nextStruggling / Math.max(1, totalJoined)) * 100),
        totalSignals: nextStruggling,
        label: `Nested Loops: +1 ${kind}`,
      },
    ]);
  };

  const startCountdown = (kind: SignalKind) => {
    if (studentSubmitted || pendingSignal !== null) return;
    setPendingSignal(kind);
    setSecondsLeft(7);
    let rem = 7;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        commitDemoTap(kind);
      } else {
        setSecondsLeft(rem);
      }
    }, 1000);
  };

  const cancelCountdown = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPendingSignal(null);
    setSecondsLeft(7);
  };

  const injectGroupBurst = () => {
    const nextStruggling = Math.min(totalJoined, Math.max(struggling, 6));
    setStruggling(nextStruggling);
    setSignals({ lost: 4, fast: 1, example: 1 });
    setPulsePoints((prev) => [
      ...prev.slice(-14),
      {
        timestamp: Date.now(),
        intensity: Math.round((nextStruggling / Math.max(1, totalJoined)) * 100),
        totalSignals: nextStruggling,
        label: "Nested Loops: +5 group signals",
      },
    ]);
  };

  const resetSandbox = () => {
    cancelCountdown();
    setTotalJoined(25);
    setStruggling(1);
    setSignals({ lost: 1, fast: 0, example: 0 });
    setStudentSubmitted(false);
    setPulsePoints([{ timestamp: Date.now(), intensity: 4, totalSignals: 1, label: "Baseline" }]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="split-demo-title"
    >
      <div
        ref={dialogRef}
        className="glass-card my-auto w-full max-w-5xl rounded-3xl p-5 shadow-2xl sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-2.5">
            <Play className="h-5 w-5 accent-cyan" aria-hidden="true" />
            <div>
              <h2 id="split-demo-title" className="text-lg font-extrabold text-[var(--text-primary)]">
                10-Second Interactive Split-Screen Demo
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Test the 7s Undo Ring, No-Shaming Privacy Shield (1 vs 6 students), and Seismograph
                side by side.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetSandbox}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Demo</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close split-screen demo"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* LEFT: Simulated Teacher HUD */}
          <div className="space-y-4 lg:col-span-7">
            <div className="elevated-card rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                    shield.isGroupAlert ? "pill-rose" : "pill-emerald"
                  }`}
                >
                  {shield.isGroupAlert ? (
                    <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{shield.headline}</span>
                </span>
                <span className="pill-cyan inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {totalJoined} Joined
                </span>
              </div>

              <p className="mt-2 text-xs text-[var(--text-secondary)]">{shield.subtext}</p>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={injectGroupBurst}
                  className="min-h-[44px] rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 px-3.5 text-xs font-extrabold text-white"
                >
                  Simulate 5 More Confused (Crosses 20% Alert)
                </button>
              </div>
            </div>

            <PulseWaveSvg
              points={pulsePoints}
              statusLevel={shield.statusLevel}
              hideExactNumbers={shield.hideExactNumbers}
            />
          </div>

          {/* RIGHT: Simulated Student Phone */}
          <div className="elevated-card flex flex-col justify-between rounded-3xl p-4 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider accent-indigo">
                  Simulated Student Phone
                </span>
                <span className="pill-emerald rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  Anonymous
                </span>
              </div>
              <div className="mt-1 text-sm font-extrabold text-[var(--text-primary)]">
                Topic 2: Nested Loops
              </div>

              {pendingSignal !== null ? (
                <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] p-5 text-center">
                  <div className="font-mono-code text-3xl font-extrabold accent-cyan">
                    {secondsLeft}s
                  </div>
                  <div className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                    Sending in {secondsLeft}s...
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Tap Cancel to keep your vote unused.
                  </p>
                  <button
                    type="button"
                    onClick={cancelCountdown}
                    className="pill-rose mt-4 min-h-[44px] w-full rounded-xl text-xs font-extrabold"
                  >
                    Cancel ({secondsLeft}s)
                  </button>
                </div>
              ) : studentSubmitted ? (
                <div className="mt-5 rounded-2xl border border-emerald-500/40 bg-[var(--bg-surface-strong)] p-4">
                  <div className="text-sm font-extrabold accent-emerald">
                    Submitted! Private Mastery Card Unlocked
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Because only {struggling} of {totalJoined} signaled so far, the teacher still sees{" "}
                    <strong>{shield.hideExactNumbers ? "On Track (Shielded)" : "Group Alert"}</strong>.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => startCountdown("lost")}
                    className="flex min-h-[54px] w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-left text-sm font-extrabold text-white"
                  >
                    <HelpCircle className="h-5 w-5" aria-hidden="true" />
                    <span>I&apos;m Lost (7s Undo Ring)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startCountdown("fast")}
                    className="flex min-h-[54px] w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 text-left text-sm font-extrabold text-white"
                  >
                    <Zap className="h-5 w-5" aria-hidden="true" />
                    <span>Too Fast (7s Undo Ring)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startCountdown("example")}
                    className="flex min-h-[54px] w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-left text-sm font-extrabold text-white"
                  >
                    <Lightbulb className="h-5 w-5" aria-hidden="true" />
                    <span>Need Example (7s Undo Ring)</span>
                  </button>
                </div>
              )}
            </div>

            <p className="mt-4 text-[11px] text-[var(--text-muted)]">
              Tip: Let 1 tap finish—notice the teacher view stays calm (&lt; 5 &amp; &lt; 15%).
              Then click &ldquo;Simulate 5 More Confused&rdquo; to trigger Group Alert!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
