"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Lock,
  Shield,
  Sparkles,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DemoActionKind,
  SignalKind,
  StudentPublicState,
  StudyGuidePayload,
} from "@/lib/types";
import { ThemeToggle } from "./ThemeToggle";

interface StudentRoomClientProps {
  initialState: StudentPublicState;
}

const COUNTDOWN_SECONDS = 7;

function getOrCreateDeviceId(): string {
  const storageKey = "pulseclass_device_id";
  try {
    const existing = localStorage.getItem(storageKey);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated = `pc_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    localStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return `pc_${Math.random().toString(36).slice(2, 18)}`;
  }
}

export function StudentRoomClient({ initialState }: StudentRoomClientProps) {
  const [state, setState] = useState<StudentPublicState>(initialState);
  const [deviceId, setDeviceId] = useState<string | null>(null);

  // 7-second cancel/undo ring state
  const [pendingSignal, setPendingSignal] = useState<SignalKind | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(COUNTDOWN_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Private AI Topic Mastery Card state
  const [studyGuide, setStudyGuide] = useState<StudyGuidePayload | null>(null);
  const [studyGuideLoading, setStudyGuideLoading] = useState(false);
  const [studyGuideOpen, setStudyGuideOpen] = useState(true);

  // Hidden Demo Admin state
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoPassword, setDemoPassword] = useState("");
  const [demoAuthError, setDemoAuthError] = useState<string | null>(null);
  const [demoAuthenticated, setDemoAuthenticated] = useState(false);
  const [demoDrawerOpen, setDemoDrawerOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoStatusNote, setDemoStatusNote] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deviceIdRef = useRef<string | null>(null);

  const refreshStudentState = useCallback(async (code: string, devId: string) => {
    try {
      const res = await fetch(
        `/api/sessions/${code}?view=student&deviceId=${encodeURIComponent(devId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as { studentState: StudentPublicState };
        setState(data.studentState);
      }
    } catch {
      // Ignore transient network glitches; next SSE event will resync.
    }
  }, []);

  const loadStudyGuide = useCallback(
    async (subject: string, topicTitle: string, topicHint?: string, signalKind?: SignalKind) => {
      setStudyGuideLoading(true);
      try {
        const res = await fetch("/api/ai/study-guide", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject,
            topic: topicTitle,
            topicHint,
            signalKind,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { guide: StudyGuidePayload };
          setStudyGuide(data.guide);
          setStudyGuideOpen(true);
        }
      } finally {
        setStudyGuideLoading(false);
      }
    },
    []
  );

  // Register unique Device ID once and check existing demo admin cookie
  useEffect(() => {
    const id = getOrCreateDeviceId();
    deviceIdRef.current = id;
    setDeviceId(id);

    fetch(`/api/sessions/${initialState.code}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: id }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { studentState?: StudentPublicState } | null) => {
        if (data?.studentState) {
          setState(data.studentState);
          if (
            data.studentState.hasSubmittedCurrentTopic &&
            data.studentState.currentTopic &&
            data.studentState.submittedSignalKind
          ) {
            void loadStudyGuide(
              data.studentState.subject,
              data.studentState.currentTopic.title,
              data.studentState.currentTopic.hint,
              data.studentState.submittedSignalKind
            );
          }
        }
      })
      .catch(() => {
        // Fallback to initial state.
      });

    fetch("/api/demo/auth", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean } | null) => {
        if (data?.authenticated) {
          setDemoAuthenticated(true);
        }
      })
      .catch(() => {
        // Ignore auth check errors.
      });
  }, [initialState.code, loadStudyGuide]);

  // Listen to SSE updates so topic advances, exit checks, and class end reflect live
  useEffect(() => {
    const es = new EventSource(`/api/sessions/${initialState.code}/stream`);
    es.onmessage = () => {
      if (deviceIdRef.current) {
        void refreshStudentState(initialState.code, deviceIdRef.current);
      }
    };
    return () => {
      es.close();
    };
  }, [initialState.code, refreshStudentState]);

  // Clear pending timer + stale study card when moving to a fresh topic
  useEffect(() => {
    if (!state.hasSubmittedCurrentTopic) {
      setStudyGuide(null);
    }
    if (pendingSignal !== null) {
      if (timerRef.current) clearInterval(timerRef.current);
      setPendingSignal(null);
      setSecondsLeft(COUNTDOWN_SECONDS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.currentTopicIndex, state.phase]);

  // Escape closes password modal
  useEffect(() => {
    if (!demoModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDemoModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [demoModalOpen]);

  // Commit signal once 7-second countdown hits zero
  const commitSignal = useCallback(
    async (kind: SignalKind) => {
      const devId = deviceIdRef.current;
      if (!devId || !state.currentTopic) return;

      setSubmitting(true);
      setFeedbackError(null);
      try {
        const res = await fetch(`/api/sessions/${state.code}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceId: devId,
            signal: kind,
            topicIndex: state.currentTopicIndex,
          }),
        });
        const data = (await res.json()) as {
          studentState?: StudentPublicState;
          error?: string;
        };
        if (!res.ok) {
          setFeedbackError(data.error ?? "Unable to record pulse.");
          return;
        }
        if (data.studentState) {
          setState(data.studentState);
          const topic = data.studentState.currentTopic;
          if (topic) {
            void loadStudyGuide(data.studentState.subject, topic.title, topic.hint, kind);
          }
        }
      } catch {
        setFeedbackError("Network error while sending pulse.");
      } finally {
        setSubmitting(false);
        setPendingSignal(null);
        setSecondsLeft(COUNTDOWN_SECONDS);
      }
    },
    [loadStudyGuide, state.code, state.currentTopic, state.currentTopicIndex]
  );

  const startSevenSecondTimer = (kind: SignalKind) => {
    if (state.hasSubmittedCurrentTopic || submitting || pendingSignal !== null) return;
    setFeedbackError(null);
    setPendingSignal(kind);
    setSecondsLeft(COUNTDOWN_SECONDS);

    if (timerRef.current) clearInterval(timerRef.current);
    let remaining = COUNTDOWN_SECONDS;

    timerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        setSecondsLeft(0);
        void commitSignal(kind);
      } else {
        setSecondsLeft(remaining);
      }
    }, 1000);
  };

  const cancelPendingTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPendingSignal(null);
    setSecondsLeft(COUNTDOWN_SECONDS);
  };

  const handleExitCheckChoice = async (choice: "clear" | number) => {
    if (!deviceId || state.hasSubmittedExitCheck) return;
    setFeedbackError(null);
    const res = await fetch(`/api/sessions/${state.code}/exit-check/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, choice }),
    });
    const data = (await res.json()) as { studentState?: StudentPublicState; error?: string };
    if (res.ok && data.studentState) {
      setState(data.studentState);
    } else if (data.error) {
      setFeedbackError(data.error);
    }
  };

  const handleDemoAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDemoAuthError(null);
    setDemoBusy(true);
    try {
      const res = await fetch("/api/demo/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: demoPassword }),
      });
      const data = (await res.json()) as { authenticated?: boolean; error?: string };
      if (!res.ok || !data.authenticated) {
        setDemoAuthError(data.error ?? "Unable to access — Only for authorized people.");
        return;
      }
      setDemoAuthenticated(true);
      setDemoModalOpen(false);
      setDemoDrawerOpen(true);
      setDemoPassword("");
    } catch {
      setDemoAuthError("Unable to access — Only for authorized people.");
    } finally {
      setDemoBusy(false);
    }
  };

  const triggerDemoAction = async (action: DemoActionKind, label: string) => {
    setDemoBusy(true);
    setDemoStatusNote(null);
    try {
      const res = await fetch("/api/demo/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: state.code, action }),
      });
      if (res.status === 401) {
        setDemoAuthenticated(false);
        setDemoDrawerOpen(false);
        setDemoModalOpen(true);
        setDemoAuthError("Unable to access — Only for authorized people.");
        return;
      }
      if (res.ok) {
        setDemoStatusNote(`Applied: ${label}`);
        if (deviceIdRef.current) {
          await refreshStudentState(state.code, deviceIdRef.current);
        }
      }
    } finally {
      setDemoBusy(false);
    }
  };

  // SVG countdown ring geometry
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - secondsLeft / COUNTDOWN_SECONDS);

  return (
    <div className="relative min-h-screen overflow-hidden pb-14">
      <div
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-indigo-500/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Top Mobile Header with Discreet Top-Left Demo Icon */}
      <header className="relative mx-auto flex max-w-xl items-center justify-between px-4 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (demoAuthenticated) {
                setDemoDrawerOpen((prev) => !prev);
              } else {
                setDemoAuthError(null);
                setDemoModalOpen(true);
              }
            }}
            aria-label="Demo mode controls"
            title="Demo"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-indigo-400/50 hover:text-[var(--text-primary)]"
          >
            <Wrench className="h-4 w-4" aria-hidden="true" />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[var(--text-primary)]">PulseClass+</span>
              <span className="font-mono-code rounded-md bg-indigo-500/20 px-2 py-0.5 text-[11px] font-bold text-indigo-300">
                {state.code}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">Anonymous Student Room</p>
          </div>
        </div>

        <ThemeToggle />
      </header>

      <main className="relative mx-auto mt-5 max-w-xl space-y-5 px-4">
        {/* Protected Demo Admin Control Drawer (unlocked only after server auth) */}
        {demoAuthenticated && demoDrawerOpen && (
          <section
            className="glass-card rounded-3xl border-2 border-cyan-400/60 p-4 shadow-xl"
            aria-label="Demo Admin Control Drawer"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                  Demo Admin Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDemoDrawerOpen(false)}
                aria-label="Close Demo Drawer"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("join_25", "+25 Virtual Students Join")}
                className="min-h-[44px] rounded-xl bg-cyan-500/20 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30"
              >
                +25 Virtual Students Join
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("confused_1", "+1 Confused")}
                className="min-h-[44px] rounded-xl bg-rose-500/20 px-3 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
              >
                +1 Confused
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("confused_5", "+5 Confused")}
                className="min-h-[44px] rounded-xl bg-rose-500/25 px-3 text-xs font-bold text-rose-100 hover:bg-rose-500/35"
              >
                +5 Confused
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("fast_5", "+5 Too Fast")}
                className="min-h-[44px] rounded-xl bg-amber-500/20 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
              >
                +5 Too Fast
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("example_5", "+5 Need Example")}
                className="min-h-[44px] rounded-xl bg-indigo-500/25 px-3 text-xs font-bold text-indigo-200 hover:bg-indigo-500/35"
              >
                +5 Need Example
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("simulate_exit_check", "Simulate Exit Check")}
                className="min-h-[44px] rounded-xl bg-violet-500/25 px-3 text-xs font-bold text-violet-200 hover:bg-violet-500/35"
              >
                Simulate Exit Check
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("reset_current_topic", "Reset Current Topic")}
                className="col-span-2 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:text-white"
              >
                Reset Current Topic
              </button>
            </div>

            {demoStatusNote && (
              <p className="mt-2 text-xs font-semibold text-emerald-300" aria-live="polite">
                {demoStatusNote}
              </p>
            )}
          </section>
        )}

        {/* Active Class & Topic Banner */}
        <section className="glass-card rounded-3xl p-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              100% Anonymous • Zero Login
            </span>
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              {state.totalJoined} in room
            </span>
          </div>

          <h1 className="mt-3 text-xl font-extrabold text-[var(--text-primary)]">{state.subject}</h1>

          {state.phase === "live" && state.currentTopic && (
            <div className="mt-2 rounded-2xl border border-indigo-400/30 bg-indigo-500/15 px-4 py-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                Topic {state.currentTopicIndex + 1} of {state.topics.length}
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-[var(--text-primary)]">
                {state.currentTopic.title}
              </div>
              {state.currentTopic.hint && (
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {state.currentTopic.hint}
                </p>
              )}
            </div>
          )}
        </section>

        {feedbackError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/50 bg-rose-500/20 px-4 py-3 text-xs font-bold text-rose-200"
          >
            {feedbackError}
          </div>
        )}

        {/* MAIN INTERACTION AREA BY PHASE */}
        {state.phase === "ended" ? (
          <section className="glass-card rounded-3xl p-6 text-center shadow-xl">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" aria-hidden="true" />
            <h2 className="mt-3 text-xl font-extrabold text-[var(--text-primary)]">
              Class Has Ended
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Device locks have been cleared. Thanks for keeping today&apos;s lecture honest and
              helpful!
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 text-xs font-bold text-[var(--text-primary)]"
            >
              Join Another Class
            </Link>
          </section>
        ) : state.phase === "exit_check" ? (
          <section className="glass-card rounded-3xl p-5 shadow-xl">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
              60-Second Exit Check
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Which topic felt hardest today? (1 tap — completely anonymous)
            </p>

            {state.hasSubmittedExitCheck ? (
              <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-bold text-emerald-200">
                  Exit Check recorded! You&apos;re all set.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {state.topics.map((topic) => (
                  <button
                    key={topic.index}
                    type="button"
                    onClick={() => handleExitCheckChoice(topic.index)}
                    className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-left text-sm font-bold text-[var(--text-primary)] transition hover:border-cyan-400/60"
                  >
                    <span>
                      {topic.index + 1}. {topic.title}
                    </span>
                    <span className="text-xs font-semibold text-cyan-300">Tap to vote</span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => handleExitCheckChoice("clear")}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 text-sm font-extrabold text-white shadow-md transition hover:brightness-110"
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Everything was clear</span>
                </button>
              </div>
            )}
          </section>
        ) : pendingSignal !== null ? (
          /* 7-SECOND ANIMATED SVG CIRCULAR COUNTDOWN RING */
          <section
            className="glass-card flex flex-col items-center rounded-3xl p-6 text-center shadow-2xl"
            aria-live="polite"
          >
            <div className="relative flex h-28 w-28 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(148,163,184,0.22)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700 ease-linear"
                />
              </svg>
              <span className="font-mono-code absolute text-2xl font-extrabold text-cyan-300">
                {secondsLeft}s
              </span>
            </div>

            <h2 className="mt-3 text-lg font-extrabold text-[var(--text-primary)]">
              Sending in {secondsLeft}s...
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Changed your mind or tapped by mistake? Cancel now and your vote stays unused.
            </p>

            <button
              type="button"
              onClick={cancelPendingTimer}
              className="mt-5 inline-flex min-h-[48px] min-w-[180px] items-center justify-center gap-2 rounded-2xl border border-rose-400/60 bg-rose-500/20 px-6 text-sm font-extrabold text-rose-100 transition hover:bg-rose-500/35"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </section>
        ) : state.hasSubmittedCurrentTopic ? (
          /* TOPIC LOCKED + PRIVATE AI TOPIC MASTERY CARD */
          <section className="space-y-4">
            <div className="glass-card rounded-3xl border border-emerald-400/50 p-5 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                    Recorded for Topic {state.currentTopicIndex + 1} — unlocks on next topic
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Your response is private. If this is just a small doubt, your name and count
                    stay hidden from the room.
                  </p>
                </div>
              </div>
            </div>

            {/* Expandable Private AI Topic Mastery Card */}
            <div className="glass-card overflow-hidden rounded-3xl border border-violet-400/50 shadow-2xl">
              <button
                type="button"
                onClick={() => setStudyGuideOpen((prev) => !prev)}
                aria-expanded={studyGuideOpen}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 bg-gradient-to-r from-indigo-600/30 via-violet-600/25 to-cyan-500/20 px-5 py-4 text-left"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-5 w-5 text-cyan-300" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-extrabold text-[var(--text-primary)]">
                      Private AI Topic Mastery Card
                    </div>
                    <div className="text-xs text-cyan-200">
                      {state.subject} — {state.currentTopic?.title}
                    </div>
                  </div>
                </div>
                {studyGuideOpen ? (
                  <ChevronUp className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
                )}
              </button>

              {studyGuideOpen && (
                <div className="space-y-4 p-5">
                  {studyGuideLoading ? (
                    <p className="text-xs font-semibold text-cyan-300">
                      Building your plain-English summary &amp; textbook guide...
                    </p>
                  ) : studyGuide ? (
                    <>
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                            Plain-English Summary
                          </h3>
                          <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                            {studyGuide.source === "gemini" ? "Gemini AI" : "Curated Guide"}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                          {studyGuide.summary}
                        </p>
                      </div>

                      <div className="elevated-card rounded-2xl p-3.5">
                        <div className="text-xs font-bold text-amber-300">Worked Intuition</div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {studyGuide.intuitionExample}
                        </p>
                      </div>

                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                          Key Takeaways
                        </h4>
                        <ul className="mt-1.5 space-y-1.5 text-xs text-[var(--text-secondary)]">
                          {studyGuide.keyTakeaways.map((tip, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                          <BookOpen className="h-4 w-4" aria-hidden="true" />
                          <span>Standard Reference Textbooks</span>
                        </div>
                        <div className="space-y-2">
                          {studyGuide.textbooks.map((book, idx) => (
                            <div key={idx} className="elevated-card rounded-2xl p-3">
                              <div className="text-xs font-extrabold text-[var(--text-primary)]">
                                {book.title}
                              </div>
                              <div className="text-[11px] font-medium text-cyan-300">
                                {book.authors}
                              </div>
                              <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                                <strong>Recommended section:</strong> {book.chapterHint}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                                {book.whyItHelps}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              )}
            </div>
          </section>
        ) : (
          /* 3 LARGE TACTILE STUDENT ACTION CARDS */
          <section aria-label="Anonymous lecture pulse buttons" className="space-y-3.5">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              Feeling stuck right now? Tap once — you get a <strong>7-second Cancel shield</strong>{" "}
              before anything is sent.
            </p>

            <button
              type="button"
              onClick={() => startSevenSecondTimer("lost")}
              className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl bg-gradient-to-r from-rose-600 via-pink-600 to-rose-500 px-5 py-4 text-left text-white shadow-xl shadow-rose-500/25 transition active:scale-[0.99] hover:brightness-110"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <HelpCircle className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <div className="text-lg font-extrabold">I&apos;m Lost</div>
                <div className="text-xs text-rose-100">
                  Wait — I need this step re-explained simply
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => startSevenSecondTimer("fast")}
              className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-5 py-4 text-left text-white shadow-xl shadow-amber-500/25 transition active:scale-[0.99] hover:brightness-110"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <Zap className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <div className="text-lg font-extrabold">Too Fast</div>
                <div className="text-xs text-amber-50">
                  Slow down the pace slightly before moving on
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => startSevenSecondTimer("example")}
              className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 px-5 py-4 text-left text-white shadow-xl shadow-indigo-500/25 transition active:scale-[0.99] hover:brightness-110"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                <Lightbulb className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <div className="text-lg font-extrabold">Need Example</div>
                <div className="text-xs text-indigo-100">
                  Show one concrete numerical or code walkthrough
                </div>
              </div>
            </button>
          </section>
        )}
      </main>

      {/* Password-Protected Demo Admin Modal */}
      {demoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-auth-title"
        >
          <div className="glass-card w-full max-w-sm rounded-3xl border border-indigo-400/50 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <h2 id="demo-auth-title" className="text-base font-extrabold text-[var(--text-primary)]">
                  Authorized Demo Access
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close modal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleDemoAuthSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="demo-admin-password"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Admin Password
                </label>
                <input
                  id="demo-admin-password"
                  type="password"
                  required
                  autoFocus
                  value={demoPassword}
                  onChange={(e) => setDemoPassword(e.target.value)}
                  placeholder="Enter demo admin password"
                  className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>

              {demoAuthError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-200"
                >
                  {demoAuthError}
                </div>
              )}

              <button
                type="submit"
                disabled={demoBusy}
                className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-sm font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-50"
              >
                {demoBusy ? "Verifying..." : "Unlock Demo Controls"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
