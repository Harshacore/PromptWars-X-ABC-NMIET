"use client";

import { CheckCircle2, Radio, Shield, Wrench } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DemoActionKind,
  SignalKind,
  StudentPublicState,
  StudyGuidePayload,
} from "@/lib/types";
import { useSessionStream } from "@/lib/use-session-stream";
import { LECTURE_PRESETS } from "@/lib/validators";
import { AppFooter } from "./PrivacyShieldModal";
import { ThemeToggle } from "./ThemeToggle";
import { BentoGlowCard } from "./ui/BentoGlowCard";
import { CountdownRing } from "./student/CountdownRing";
import { DemoAuthModal, DemoControlDrawer } from "./student/DemoAdminPanel";
import { ExitCheckCard } from "./student/ExitCheckCard";
import { QuickCheckCard } from "./student/QuickCheckCard";
import { SignalButtonsGrid } from "./student/SignalButtonsGrid";
import { StudyGuideCard } from "./student/StudyGuideCard";

interface StudentRoomClientProps {
  initialState: StudentPublicState;
}

const COUNTDOWN_SECONDS = 7;

function getOrCreateDeviceId(): string {
  const storageKey = "pulseclass_device_id";
  try {
    const existing = localStorage.getItem(storageKey);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated = `pc_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    localStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return `pc_${Math.random().toString(36).slice(2, 18)}`;
  }
}

/**
 * Mobile-first anonymous student classroom room with 7-second Cancel/Undo ring,
 * Private AI Topic Mastery Card, 30s Quick Check, 60s Exit Check, and gated Demo Drawer.
 */
export function StudentRoomClient({ initialState }: StudentRoomClientProps) {
  const [state, setState] = useState<StudentPublicState>(initialState);
  const [deviceId, setDeviceId] = useState<string | null>(null);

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
          body: JSON.stringify({ subject, topic: topicTitle, topicHint, signalKind }),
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
        if (!data?.studentState) return;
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

  const handleStreamSync = useCallback(() => {
    if (deviceIdRef.current) {
      void refreshStudentState(initialState.code, deviceIdRef.current);
    }
  }, [initialState.code, refreshStudentState]);

  const { sseConnected, wakingServer } = useSessionStream({
    code: initialState.code,
    onMessage: handleStreamSync,
  });

  useEffect(() => {
    if (
      state.autoPushedStudyTopicIndex === state.currentTopicIndex &&
      state.currentTopic &&
      !studyGuide &&
      !studyGuideLoading
    ) {
      void loadStudyGuide(state.subject, state.currentTopic.title, state.currentTopic.hint, "example");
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
        const data = (await res.json()) as { studentState?: StudentPublicState; error?: string };
        if (!res.ok) {
          setFeedbackError(data.error ?? "Unable to record pulse.");
          return;
        }
        if (data.studentState) {
          setState(data.studentState);
          if (data.studentState.currentTopic && kind !== "got_it") {
            void loadStudyGuide(
              data.studentState.subject,
              data.studentState.currentTopic.title,
              data.studentState.currentTopic.hint,
              kind
            );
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

  const postStudentVote = async (endpoint: string, payload: Record<string, unknown>) => {
    setFeedbackError(null);
    const res = await fetch(`/api/sessions/${state.code}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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

  const activePresets = LECTURE_PRESETS[state.lectureType] ?? LECTURE_PRESETS.normal;
  const showStudyCard =
    (state.hasSubmittedCurrentTopic && state.submittedSignalKind !== "got_it") ||
    state.autoPushedStudyTopicIndex === state.currentTopicIndex;

  return (
    <div className="relative min-h-screen overflow-hidden pb-6">
      <div
        className="bento-mesh-bg pointer-events-none absolute inset-0 opacity-70"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-indigo-500/25 blur-3xl"
        aria-hidden="true"
      />

      <header className="relative mx-auto max-w-xl px-4 pt-4">
        <div className="glass-card flex items-center justify-between rounded-2xl px-3.5 py-2.5">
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
        </div>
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

        <DemoControlDrawer
          open={demoAuthenticated && demoDrawerOpen}
          busy={demoBusy}
          statusNote={demoStatusNote}
          onAction={triggerDemoAction}
          onClose={() => setDemoDrawerOpen(false)}
        />

        <BentoGlowCard spotlight glowTone="indigo" className="p-5">
          <section aria-label="Current lecture topic">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="pill-emerald inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                100% Anonymous • Zero Login
              </span>
              <span className="tabular-nums text-xs font-semibold text-[var(--text-muted)]">
                {state.totalJoined} in room
              </span>
            </div>

            <h1 className="mt-3 text-xl font-extrabold text-[var(--text-primary)]">
              {state.subject}
            </h1>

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
        </BentoGlowCard>

        {feedbackError && (
          <div role="alert" className="pill-rose rounded-2xl px-4 py-3 text-xs font-bold">
            {feedbackError}
          </div>
        )}

        {state.phase === "live" && state.activeQuickCheck && (
          <QuickCheckCard
            quickCheck={state.activeQuickCheck}
            hasSubmitted={state.hasSubmittedQuickCheck}
            result={state.quickCheckResult}
            onSelectOption={(idx) => {
              if (!deviceId || !state.activeQuickCheck || state.hasSubmittedQuickCheck) return;
              void postStudentVote("quick-check/vote", {
                deviceId,
                topicIndex: state.activeQuickCheck.topicIndex,
                selectedIndex: idx,
              });
            }}
          />
        )}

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
          <ExitCheckCard
            topics={state.topics}
            hasSubmitted={state.hasSubmittedExitCheck}
            onVote={(choice) => {
              if (!deviceId || state.hasSubmittedExitCheck) return;
              void postStudentVote("exit-check/vote", { deviceId, choice });
            }}
          />
        ) : pendingSignal !== null ? (
          <CountdownRing secondsLeft={secondsLeft} onCancel={cancelPendingTimer} />
        ) : (
          <div className="space-y-4">
            {state.hasSubmittedCurrentTopic ? (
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
            ) : (
              <SignalButtonsGrid
                presets={activePresets}
                onSelectSignal={startSevenSecondTimer}
              />
            )}

            {showStudyCard && (
              <StudyGuideCard
                subject={state.subject}
                topicTitle={state.currentTopic?.title ?? ""}
                autoPushed={
                  state.autoPushedStudyTopicIndex === state.currentTopicIndex &&
                  !state.hasSubmittedCurrentTopic
                }
                open={studyGuideOpen}
                loading={studyGuideLoading}
                guide={studyGuide}
                onToggle={() => setStudyGuideOpen((prev) => !prev)}
              />
            )}
          </div>
        )}
      </main>

      <AppFooter />

      <DemoAuthModal
        open={demoModalOpen}
        password={demoPassword}
        error={demoAuthError}
        busy={demoBusy}
        onPasswordChange={setDemoPassword}
        onSubmit={handleDemoAuthSubmit}
        onClose={() => setDemoModalOpen(false)}
      />
    </div>
  );
}
