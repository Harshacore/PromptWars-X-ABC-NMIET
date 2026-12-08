"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Lock,
  Radio,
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
  LectureButtonPreset,
  SignalKind,
  StudentPublicState,
  StudyGuidePayload,
} from "@/lib/types";
import { useFocusTrap } from "@/lib/use-focus-trap";
import { LECTURE_PRESETS } from "@/lib/validators";
import { AppFooter } from "./PrivacyShieldModal";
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

export function StudentRoomClient({ initialState }: StudentRoomClientProps) {
  const [state, setState] = useState<StudentPublicState>(initialState);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);

  const [pendingSignal, setPendingSignal] = useState<SignalKind | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(COUNTDOWN_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [studyGuide, setStudyGuide] = useState<StudyGuidePayload | null>(null);
  const [studyGuideLoading, setStudyGuideLoading] = useState(false);
  const [studyGuideOpen, setStudyGuideOpen] = useState(true);

  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoPassword, setDemoPassword] = useState("");
  const [demoAuthError, setDemoAuthError] = useState<string | null>(null);
  const [demoAuthenticated, setDemoAuthenticated] = useState(false);
  const [demoDrawerOpen, setDemoDrawerOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoStatusNote, setDemoStatusNote] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  const demoDialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(demoModalOpen, demoDialogRef, () => setDemoModalOpen(false));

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
      // Next SSE event will resync.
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

  // Register unique Device ID once and check demo admin cookie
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
            data.studentState.submittedSignalKind &&
            data.studentState.submittedSignalKind !== "got_it"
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
        if (data?.authenticated) setDemoAuthenticated(true);
      })
      .catch(() => {
        // Ignore.
      });
  }, [initialState.code, loadStudyGuide]);

  // Real-time SSE sync + /api/health wake detector
  useEffect(() => {
    let active = true;
    const wakeTimer = window.setTimeout(() => {
      if (active) setWakingServer(true);
    }, 900);

    const es = new EventSource(`/api/sessions/${initialState.code}/stream`);
    es.onopen = () => {
      window.clearTimeout(wakeTimer);
      setSseConnected(true);
      setWakingServer(false);
    };
    es.onmessage = () => {
      window.clearTimeout(wakeTimer);
      setSseConnected(true);
      setWakingServer(false);
      if (deviceIdRef.current) {
        void refreshStudentState(initialState.code, deviceIdRef.current);
      }
    };
    es.onerror = () => {
      setSseConnected(false);
      setWakingServer(true);
      fetch("/api/health", { cache: "no-store" })
        .then((res) => {
          if (active && res.ok) setWakingServer(false);
        })
        .catch(() => {
          // Server waking.
        });
    };

    return () => {
      active = false;
      window.clearTimeout(wakeTimer);
      es.close();
    };
  }, [initialState.code, refreshStudentState]);

  // Auto-Push Study Card hook when Need Example spikes
  useEffect(() => {
    if (
      state.autoPushedStudyTopicIndex === state.currentTopicIndex &&
      state.currentTopic &&
      !studyGuide &&
      !studyGuideLoading
    ) {
      void loadStudyGuide(
        state.subject,
        state.currentTopic.title,
        state.currentTopic.hint,
        "example"
      );
    }
  }, [
    loadStudyGuide,
    state.autoPushedStudyTopicIndex,
    state.currentTopic,
    state.currentTopicIndex,
    state.subject,
    studyGuide,
    studyGuideLoading,
  ]);

  // Reset pending timer when topic changes
  useEffect(() => {
    if (!state.hasSubmittedCurrentTopic && state.autoPushedStudyTopicIndex !== state.currentTopicIndex) {
      setStudyGuide(null);
    }
    if (pendingSignal !== null) {
      if (timerRef.current) clearInterval(timerRef.current);
      setPendingSignal(null);
      setSecondsLeft(COUNTDOWN_SECONDS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.currentTopicIndex, state.phase]);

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
          if (topic && kind !== "got_it") {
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

  const handleQuickCheckAnswer = async (selectedIndex: number) => {
    if (!deviceId || !state.activeQuickCheck || state.hasSubmittedQuickCheck) return;
    setFeedbackError(null);
    const res = await fetch(`/api/sessions/${state.code}/quick-check/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId,
        topicIndex: state.activeQuickCheck.topicIndex,
        selectedIndex,
      }),
    });
    const data = (await res.json()) as { studentState?: StudentPublicState; error?: string };
    if (res.ok && data.studentState) {
      setState(data.studentState);
    } else if (data.error) {
      setFeedbackError(data.error);
    }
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

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - secondsLeft / COUNTDOWN_SECONDS);
  const activePresets = LECTURE_PRESETS[state.lectureType] ?? LECTURE_PRESETS.normal;
  const showStudyCard =
    (state.hasSubmittedCurrentTopic && state.submittedSignalKind !== "got_it") ||
    state.autoPushedStudyTopicIndex === state.currentTopicIndex;

  return (
    <div className="relative min-h-screen overflow-hidden pb-6">
      <div
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-indigo-500/20 blur-3xl"
        aria-hidden="true"
      />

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
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] transition hover:border-indigo-500 hover:text-[var(--text-primary)]"
          >
            <Wrench className="h-4 w-4" aria-hidden="true" />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[var(--text-primary)]">PulseClass+</span>
              <span className="font-mono-code pill-indigo rounded-md px-2 py-0.5 text-[11px] font-bold">
                {state.code}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">Anonymous Student Room</p>
          </div>
        </div>

        <ThemeToggle />
      </header>

      <main className="relative mx-auto mt-5 max-w-xl space-y-5 px-4">
        {!sseConnected && (
          <div
            role="status"
            aria-live="polite"
            className="pill-amber flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold"
          >
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {wakingServer ? "Waking up classroom server..." : "Reconnecting live classroom sync..."}
            </span>
          </div>
        )}

        {/* Protected Demo Admin Control Drawer */}
        {demoAuthenticated && demoDrawerOpen && (
          <section
            className="glass-card rounded-3xl border-2 border-cyan-500/60 p-4 shadow-xl"
            aria-label="Demo Admin Control Drawer"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 accent-cyan" aria-hidden="true" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider accent-cyan">
                  Demo Admin Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDemoDrawerOpen(false)}
                aria-label="Close Demo Drawer"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("join_25", "+25 Virtual Students Join")}
                className="pill-cyan min-h-[44px] rounded-xl px-3 text-xs font-extrabold"
              >
                +25 Virtual Students Join
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("confused_1", "+1 Confused")}
                className="pill-rose min-h-[44px] rounded-xl px-3 text-xs font-extrabold"
              >
                +1 Confused
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("confused_5", "+5 Confused")}
                className="pill-rose min-h-[44px] rounded-xl px-3 text-xs font-extrabold"
              >
                +5 Confused
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("fast_5", "+5 Too Fast")}
                className="pill-amber min-h-[44px] rounded-xl px-3 text-xs font-extrabold"
              >
                +5 Too Fast
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("example_5", "+5 Need Example")}
                className="pill-indigo min-h-[44px] rounded-xl px-3 text-xs font-extrabold"
              >
                +5 Need Example
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("simulate_exit_check", "Simulate Exit Check")}
                className="pill-violet min-h-[44px] rounded-xl px-3 text-xs font-extrabold"
              >
                Simulate Exit Check
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={() => triggerDemoAction("reset_current_topic", "Reset Current Topic")}
                className="col-span-2 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold text-[var(--text-primary)]"
              >
                Reset Current Topic
              </button>
            </div>

            {demoStatusNote && (
              <p className="mt-2 text-xs font-bold accent-emerald" aria-live="polite">
                {demoStatusNote}
              </p>
            )}
          </section>
        )}

        {/* Active Class & Topic Banner */}
        <section className="glass-card rounded-3xl p-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pill-emerald inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              100% Anonymous • Zero Login
            </span>
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              {state.totalJoined} in room
            </span>
          </div>

          <h1 className="mt-3 text-xl font-extrabold text-[var(--text-primary)]">{state.subject}</h1>

          {state.phase === "live" && state.currentTopic && (
            <div className="pill-indigo mt-2 rounded-2xl px-4 py-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider">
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
          <div role="alert" className="pill-rose rounded-2xl px-4 py-3 text-xs font-bold">
            {feedbackError}
          </div>
        )}

        {/* 30-Second 1-Question Quick Check Card when active */}
        {state.phase === "live" && state.activeQuickCheck && (
          <section
            aria-label="30-Second Quick Check"
            className="glass-card rounded-3xl border-2 border-violet-500/50 p-5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="pill-violet rounded-full px-3 py-0.5 text-[11px] font-extrabold">
                Quick 1-Question Check
              </span>
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                {state.activeQuickCheck.source === "gemini" ? "Gemini AI" : "Curated"}
              </span>
            </div>

            <h2 className="mt-2.5 text-base font-extrabold text-[var(--text-primary)]">
              {state.activeQuickCheck.question}
            </h2>

            {state.hasSubmittedQuickCheck && state.quickCheckResult ? (
              <div className="mt-3 space-y-2">
                <div
                  className={`rounded-2xl px-4 py-3 text-xs font-bold ${
                    state.quickCheckResult.isCorrect ? "pill-emerald" : "pill-amber"
                  }`}
                >
                  {state.quickCheckResult.isCorrect
                    ? "Spot on! You got it right."
                    : `Good try — correct option: "${state.activeQuickCheck.options[state.quickCheckResult.correctIndex] ?? ""}"`}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {state.quickCheckResult.explanation}
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {state.activeQuickCheck.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleQuickCheckAnswer(idx)}
                    className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-left text-xs font-bold text-[var(--text-primary)] transition hover:border-violet-500"
                  >
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* MAIN INTERACTION AREA BY PHASE */}
        {state.phase === "ended" ? (
          <section className="glass-card rounded-3xl p-6 text-center shadow-xl">
            <CheckCircle2 className="mx-auto h-10 w-10 accent-emerald" aria-hidden="true" />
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
              <div className="pill-emerald mt-4 rounded-2xl p-4 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7" aria-hidden="true" />
                <p className="mt-2 text-sm font-bold">Exit Check recorded! You&apos;re all set.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {state.topics.map((topic) => (
                  <button
                    key={topic.index}
                    type="button"
                    onClick={() => handleExitCheckChoice(topic.index)}
                    className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-left text-sm font-bold text-[var(--text-primary)] transition hover:border-cyan-500"
                  >
                    <span>
                      {topic.index + 1}. {topic.title}
                    </span>
                    <span className="text-xs font-bold accent-cyan">Tap to vote</span>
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
            role="timer"
            aria-live="polite"
            className="glass-card flex flex-col items-center rounded-3xl p-6 text-center shadow-2xl"
          >
            <div className="relative flex h-28 w-28 items-center justify-center">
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
                  className="transition-all duration-700 ease-linear"
                />
              </svg>
              <span className="font-mono-code absolute text-2xl font-extrabold accent-cyan">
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
              className="pill-rose mt-5 inline-flex min-h-[48px] min-w-[180px] items-center justify-center gap-2 rounded-2xl px-6 text-sm font-extrabold transition hover:brightness-95"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </section>
        ) : (
          <div className="space-y-4">
            {state.hasSubmittedCurrentTopic && (
              <section className="glass-card rounded-3xl border border-emerald-500/50 p-5 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="pill-emerald flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                      Recorded for Topic {state.currentTopicIndex + 1} — unlocks on next topic
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {state.submittedSignalKind === "got_it"
                        ? "Glad you're clear on this topic! Your confirmation is recorded anonymously."
                        : "Your response is private. If this is just a small doubt, your name and count stay hidden from the room."}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {!state.hasSubmittedCurrentTopic && (
              <section aria-label="Anonymous lecture pulse buttons" className="space-y-3.5">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Tap once — you get a <strong>7-second Cancel shield</strong> before anything is
                  sent.
                </p>

                {activePresets.map((preset) => (
                  <button
                    key={`${preset.kind}-${preset.label}`}
                    type="button"
                    onClick={() => startSevenSecondTimer(preset.kind)}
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
            )}

            {/* Expandable Private AI Topic Mastery Card (either from signal OR Auto-Pushed by Class Pulse) */}
            {showStudyCard && (
              <section className="glass-card overflow-hidden rounded-3xl border border-violet-500/50 shadow-2xl">
                <button
                  type="button"
                  onClick={() => setStudyGuideOpen((prev) => !prev)}
                  aria-expanded={studyGuideOpen}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 bg-gradient-to-r from-indigo-600/25 via-violet-600/20 to-cyan-500/15 px-5 py-4 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-5 w-5 accent-cyan" aria-hidden="true" />
                    <div>
                      <div className="text-sm font-extrabold text-[var(--text-primary)]">
                        {state.autoPushedStudyTopicIndex === state.currentTopicIndex &&
                        !state.hasSubmittedCurrentTopic
                          ? "Worked Example Pushed by Class Pulse"
                          : "Private AI Topic Mastery Card"}
                      </div>
                      <div className="text-xs font-semibold accent-cyan">
                        {state.subject} — {state.currentTopic?.title}
                      </div>
                    </div>
                  </div>
                  {studyGuideOpen ? (
                    <ChevronUp className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
                  ) : (
                    <ChevronDown
                      className="h-5 w-5 text-[var(--text-secondary)]"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {studyGuideOpen && (
                  <div className="space-y-4 p-5">
                    {studyGuideLoading ? (
                      <p className="text-xs font-bold accent-cyan">
                        Building your plain-English summary &amp; textbook guide...
                      </p>
                    ) : studyGuide ? (
                      <>
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <h3 className="text-xs font-extrabold uppercase tracking-wider accent-cyan">
                              Plain-English Summary
                            </h3>
                            <span className="pill-violet rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {studyGuide.source === "gemini" ? "Gemini AI" : "Curated Guide"}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                            {studyGuide.summary}
                          </p>
                        </div>

                        <div className="elevated-card rounded-2xl p-3.5">
                          <div className="text-xs font-bold accent-amber">Worked Intuition</div>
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
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider accent-indigo">
                            <BookOpen className="h-4 w-4" aria-hidden="true" />
                            <span>Standard Reference Textbooks</span>
                          </div>
                          <div className="space-y-2">
                            {studyGuide.textbooks.map((book, idx) => (
                              <div key={idx} className="elevated-card rounded-2xl p-3">
                                <div className="text-xs font-extrabold text-[var(--text-primary)]">
                                  {book.title}
                                </div>
                                <div className="text-[11px] font-bold accent-cyan">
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
              </section>
            )}
          </div>
        )}
      </main>

      <AppFooter />

      {/* Password-Protected Demo Admin Modal */}
      {demoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-auth-title"
        >
          <div
            ref={demoDialogRef}
            className="glass-card w-full max-w-sm rounded-3xl border border-indigo-500/50 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 accent-cyan" aria-hidden="true" />
                <h2
                  id="demo-auth-title"
                  className="text-base font-extrabold text-[var(--text-primary)]"
                >
                  Authorized Demo Access
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close modal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
                  value={demoPassword}
                  onChange={(e) => setDemoPassword(e.target.value)}
                  placeholder="Enter demo admin password"
                  className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>

              {demoAuthError && (
                <div role="alert" className="pill-rose rounded-xl px-3 py-2 text-xs font-bold">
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
