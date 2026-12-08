"use client";

import {
  AlertOctagon,
  ArrowRightCircle,
  HelpCircle,
  Laptop,
  Minimize2,
  Monitor,
  PauseCircle,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LectureType, TeacherPublicState, TeachingMode } from "@/lib/types";
import { useSessionStream } from "@/lib/use-session-stream";
import { EndOfClassDashboard } from "./EndOfClassDashboard";
import { AppFooter } from "./PrivacyShieldModal";
import { PulseWaveSvg } from "./PulseWaveSvg";
import { QrCodeCard } from "./QrCodeCard";
import { ThemeToggle } from "./ThemeToggle";
import { CheckInConfirmDialog } from "./teacher/CheckInConfirmDialog";
import { openPopOutFloatingHud, playAlertTone, syncFloatingWindowDom } from "./teacher/floating-hud";
import { ProjectorHudBar } from "./teacher/ProjectorHudBar";
import { TopicStepperNav } from "./teacher/TopicStepperNav";

interface TeacherDashboardClientProps {
  initialState: TeacherPublicState;
}

const PRESENCE_DOT_COLORS = [
  "bg-cyan-500",
  "bg-indigo-500",
  "bg-emerald-500",
  "bg-violet-500",
  "bg-sky-500",
];

/**
 * Adaptive Teacher Live Command Center supporting Board Analytics and Compact Projector HUD
 * synchronized in real time via Server-Sent Events (SSE).
 */
export function TeacherDashboardClient({ initialState }: TeacherDashboardClientProps) {
  const [state, setState] = useState<TeacherPublicState>(initialState);
  const [expandHudAnalytics, setExpandHudAnalytics] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [confirmCheckInOpen, setConfirmCheckInOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [floatingActive, setFloatingActive] = useState(false);

  const prevAlertRef = useRef<boolean>(initialState.privacyShield.isGroupAlert);
  const floatingWinRef = useRef<Window | null>(null);

  const handleStreamMessage = useCallback((rawData: string) => {
    try {
      const parsed = JSON.parse(rawData) as {
        type?: string;
        teacherState?: TeacherPublicState;
      };
      if (parsed.type === "session_update" && parsed.teacherState) {
        setState(parsed.teacherState);
      }
    } catch {
      // Ignore malformed SSE frames.
    }
  }, []);

  const { sseConnected, wakingServer } = useSessionStream({
    code: state.code,
    onMessage: handleStreamMessage,
  });

  useEffect(() => {
    const nowAlert = state.privacyShield.isGroupAlert;
    if (soundEnabled && nowAlert && !prevAlertRef.current) {
      playAlertTone();
    }
    prevAlertRef.current = nowAlert;
  }, [state.privacyShield.isGroupAlert, soundEnabled]);

  useEffect(() => {
    if (!floatingWinRef.current) return;
    if (!syncFloatingWindowDom(floatingWinRef.current, state)) {
      floatingWinRef.current = null;
      setFloatingActive(false);
    }
  }, [state]);

  const handleOpenPopOut = async () => {
    try {
      const win = await openPopOutFloatingHud(state.code);
      if (!win) {
        setErrorBanner("Popup was blocked by browser settings — allow popups for floating HUD.");
        return;
      }
      floatingWinRef.current = win;
      setFloatingActive(true);
      syncFloatingWindowDom(win, state);
      win.addEventListener("pagehide", () => {
        floatingWinRef.current = null;
        setFloatingActive(false);
      });
    } catch {
      setErrorBanner("Unable to launch floating HUD window in this browser context.");
    }
  };

  const patchSettings = async (updates: {
    teachingMode?: TeachingMode;
    lectureType?: LectureType;
    smallRoomScaling?: boolean;
  }) => {
    setBusyAction("settings");
    try {
      const res = await fetch(`/api/sessions/${state.code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const data = (await res.json()) as { teacherState: TeacherPublicState };
        setState(data.teacherState);
        if (updates.teachingMode) setExpandHudAnalytics(false);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const postSessionAction = async (
    actionKey: string,
    endpoint: string,
    body?: Record<string, unknown>
  ): Promise<{ status?: string; teacherState?: TeacherPublicState; error?: string } | null> => {
    setBusyAction(actionKey);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/sessions/${state.code}/${endpoint}`, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await res.json()) as {
        status?: string;
        teacherState?: TeacherPublicState;
        error?: string;
      };
      if (!res.ok) {
        setErrorBanner(data.error ?? "Action failed.");
        return null;
      }
      if (data.teacherState) setState(data.teacherState);
      return data;
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckIn = async (action: "auto" | "pause_example" | "advance_and_flag") => {
    const data = await postSessionAction("checkin", "checkin", { action });
    if (!data) return;
    setConfirmCheckInOpen(data.status === "requires_confirmation");
  };

  const shield = state.privacyShield;
  const currentTopic = state.topics[state.currentTopicIndex];

  const ambientAura =
    shield.statusLevel === "group_alert"
      ? "from-rose-600/20 via-pink-600/10 to-transparent"
      : shield.statusLevel === "watch"
        ? "from-amber-500/20 via-orange-500/10 to-transparent"
        : "from-emerald-500/15 via-cyan-500/10 to-transparent";

  const statusPillStyle =
    shield.statusLevel === "group_alert"
      ? "pill-rose"
      : shield.statusLevel === "watch"
        ? "pill-amber"
        : "pill-emerald";

  const visibleDotsCount = Math.min(48, state.totalJoined);
  const showCompactHud =
    state.phase !== "ended" && state.teachingMode === "projector" && !expandHudAnalytics;

  return (
    <div className="relative min-h-screen overflow-hidden pb-6">
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b ${ambientAura} transition-colors duration-700`}
        aria-hidden="true"
      />

      <header className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-md"
            aria-label="Back to PulseClass+ Home"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                {state.subject}
              </h1>
              <span className="font-mono-code pill-indigo rounded-lg px-2 py-0.5 text-xs font-bold">
                {state.code}
              </span>
              <span
                aria-live="polite"
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  sseConnected ? "pill-emerald" : "pill-amber"
                }`}
              >
                <Radio className="h-3 w-3" aria-hidden="true" />
                {sseConnected
                  ? "Live SSE Sync"
                  : wakingServer
                    ? "Waking up classroom server..."
                    : "Syncing..."}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Teacher Command Center •{" "}
              {state.teachingMode === "board" ? "Board Analytics Mode" : "Laptop / Projector HUD"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.phase !== "ended" && (
            <>
              <div
                className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
                role="group"
                aria-label="Switch Teaching Mode"
              >
                <button
                  type="button"
                  onClick={() => patchSettings({ teachingMode: "board" })}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                    state.teachingMode === "board"
                      ? "bg-indigo-600 text-white shadow"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Board</span>
                </button>
                <button
                  type="button"
                  onClick={() => patchSettings({ teachingMode: "projector" })}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                    state.teachingMode === "projector"
                      ? "bg-violet-600 text-white shadow"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Laptop className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Projector HUD</span>
                </button>
              </div>

              <div>
                <label htmlFor="live-lecture-type" className="sr-only">
                  Lecture Type Preset
                </label>
                <select
                  id="live-lecture-type"
                  value={state.lectureType}
                  onChange={(e) => patchSettings({ lectureType: e.target.value as LectureType })}
                  className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold text-[var(--text-primary)]"
                >
                  <option value="normal">Normal Lecture</option>
                  <option value="coding">Live Coding / Demo</option>
                  <option value="revision">Exam Revision</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => patchSettings({ smallRoomScaling: !state.smallRoomScaling })}
                disabled={busyAction !== null}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  state.smallRoomScaling
                    ? "pill-cyan"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Small Room (&lt;10): {state.smallRoomScaling ? "ON" : "OFF"}</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                aria-label={soundEnabled ? "Mute Group Alert chime" : "Enable Group Alert chime"}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4 accent-cyan" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className="relative mx-auto mt-6 max-w-7xl space-y-6 px-4 sm:px-6">
        {errorBanner && (
          <div role="alert" className="pill-rose rounded-2xl px-4 py-3 text-xs font-bold">
            {errorBanner}
          </div>
        )}

        {state.phase === "live" && state.autoPauseNudgeActive && (
          <div
            role="status"
            aria-live="polite"
            className="pill-amber flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-extrabold shadow"
          >
            <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Auto-Rule Nudge: Pacing signals spiked — Consider a 30-second pause before moving on.
            </span>
          </div>
        )}

        {state.phase === "ended" ? (
          <EndOfClassDashboard state={state} />
        ) : showCompactHud ? (
          <ProjectorHudBar
            state={state}
            statusPillStyle={statusPillStyle}
            floatingActive={floatingActive}
            busyAction={busyAction}
            onOpenPopOut={handleOpenPopOut}
            onExpandAnalytics={() => setExpandHudAnalytics(true)}
            onLaunchQuickCheck={() => void postSessionAction("quickcheck", "quick-check")}
            onCheckIn={() => void handleCheckIn("auto")}
            onLaunchExitCheck={() => void postSessionAction("exit", "exit-check")}
            onEndClass={() => void postSessionAction("end", "end")}
          />
        ) : (
          <section className="space-y-6" aria-label="Full Live Analytics Command Center">
            {state.teachingMode === "projector" && expandHudAnalytics && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setExpandHudAnalytics(false)}
                  className="pill-violet inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-extrabold"
                >
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  <span>Collapse Back to Presenter HUD Bar</span>
                </button>
              </div>
            )}

            <TopicStepperNav
              topics={state.topics}
              currentTopicIndex={state.currentTopicIndex}
              phase={state.phase}
              completedTopics={state.completedTopics}
              exitCheckTotalVotes={state.exitCheckTotalVotes}
            />

            {state.phase === "live" && state.activeQuickCheck && state.quickCheckAggregate && (
              <div
                aria-live="polite"
                className="pill-violet flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5"
              >
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider">
                    30-Second Quick Check Active (
                    {state.activeQuickCheck.source === "gemini" ? "Gemini AI" : "Curated"})
                  </div>
                  <div className="text-sm font-extrabold">{state.activeQuickCheck.question}</div>
                </div>
                <div className="flex items-center gap-3 text-xs font-extrabold">
                  <span>{state.quickCheckAggregate.totalAnswered} answered</span>
                  <span className="rounded-xl bg-black/15 px-3 py-1">
                    {state.quickCheckAggregate.accuracyPct}% accurate
                  </span>
                </div>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-8">
                <div
                  role="status"
                  aria-live={shield.isGroupAlert ? "assertive" : "polite"}
                  className={`glass-card rounded-3xl border-2 p-6 shadow-2xl transition-colors duration-500 ${
                    shield.isGroupAlert
                      ? "border-rose-500/70"
                      : shield.statusLevel === "watch"
                        ? "border-amber-500/60"
                        : "border-emerald-500/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold ${statusPillStyle}`}
                      >
                        {shield.isGroupAlert ? (
                          <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>
                          {shield.isGroupAlert
                            ? "GROUP ALERT TRIGGERED"
                            : shield.statusLevel === "watch"
                              ? "WATCH THRESHOLD"
                              : "NO-SHAMING SHIELD ACTIVE"}
                        </span>
                      </span>

                      <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                        {shield.headline}
                      </h2>
                      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{shield.subtext}</p>

                      {state.pausedForExample && (
                        <div className="pill-amber mt-3 inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold">
                          <PauseCircle className="h-4 w-4" aria-hidden="true" />
                          <span>
                            Paused on Topic {state.currentTopicIndex + 1} for quick example
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="elevated-card rounded-2xl px-4 py-3 text-right">
                      <div className="text-xs font-semibold text-[var(--text-muted)]">
                        Active Topic ({state.currentTopicIndex + 1} of {state.topics.length})
                      </div>
                      <div className="text-lg font-extrabold accent-cyan">
                        {currentTopic?.title ?? "Completed"}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5">
                    {shield.hideExactNumbers ? (
                      <div className="elevated-card flex items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
                        <span className="font-bold accent-emerald">
                          Silence = Understanding active — individual &amp; small-group signals are
                          privately protected with AI textbook cards.
                        </span>
                        <span className="shrink-0 font-bold text-[var(--text-muted)]">
                          Small counts hidden
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between text-xs font-bold">
                          <span className="accent-emerald">
                            Understanding (Silent): {shield.visibleUnderstandingCount ?? 0} students
                          </span>
                          <span className="accent-rose">
                            Requesting Clarity: {shield.visibleStrugglingCount ?? 0} students (
                            {shield.strugglePctExact}%)
                          </span>
                        </div>
                        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-900/30">
                          <div
                            className="bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                            style={{ width: `${Math.max(0, 100 - shield.strugglePctExact)}%` }}
                          />
                          <div
                            className="bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-500"
                            style={{ width: `${shield.strugglePctExact}%` }}
                          />
                        </div>
                        {shield.visibleSignals && (
                          <div className="flex flex-wrap gap-2 text-xs">
                            <span className="pill-rose rounded-lg px-2.5 py-1 font-bold">
                              Lost / Clarity: {shield.visibleSignals.lost}
                            </span>
                            <span className="pill-amber rounded-lg px-2.5 py-1 font-bold">
                              Too Fast: {shield.visibleSignals.fast}
                            </span>
                            <span className="pill-indigo rounded-lg px-2.5 py-1 font-bold">
                              Need Example: {shield.visibleSignals.example}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <PulseWaveSvg
                  points={state.pulseHistory}
                  statusLevel={shield.statusLevel}
                  hideExactNumbers={shield.hideExactNumbers}
                />
              </div>

              <div className="space-y-6 lg:col-span-4">
                <div className="glass-card rounded-3xl p-5 shadow-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Live Class Joining Strength
                    </span>
                    <Users className="h-4 w-4 accent-cyan" aria-hidden="true" />
                  </div>

                  <div className="mt-2 flex items-baseline gap-2" aria-live="polite">
                    <span className="bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-500 bg-clip-text text-4xl font-extrabold text-transparent">
                      {state.totalJoined}
                    </span>
                    <span className="text-sm font-bold text-[var(--text-secondary)]">
                      Joined Live
                    </span>
                  </div>

                  <div
                    className="mt-4 flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                    aria-label={`${state.totalJoined} connected student devices`}
                  >
                    {state.totalJoined === 0 ? (
                      <span className="text-xs text-[var(--text-muted)]">
                        Presence dots appear here as students scan the QR code...
                      </span>
                    ) : (
                      <>
                        {Array.from({ length: visibleDotsCount }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-2.5 w-2.5 rounded-full ${
                              PRESENCE_DOT_COLORS[idx % PRESENCE_DOT_COLORS.length]
                            } shadow-sm animate-pulse-soft`}
                          />
                        ))}
                        {state.totalJoined > visibleDotsCount && (
                          <span className="pill-indigo ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold">
                            +{state.totalJoined - visibleDotsCount}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <QrCodeCard code={state.code} />
              </div>
            </div>

            <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:p-5">
              <div className="text-xs text-[var(--text-secondary)]">
                {state.phase === "live"
                  ? "Review live pulse, launch an optional Quick Check, or click Check In & Next Topic."
                  : "60-second Exit Check is live on student phones! End Class when ready to view the Difficulty Report."}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {state.phase === "live" && (
                  <>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void postSessionAction("quickcheck", "quick-check")}
                      className="pill-violet inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 text-xs font-extrabold transition hover:brightness-95 disabled:opacity-50"
                    >
                      <HelpCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Quick 1-Question Check</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleCheckIn("auto")}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 px-5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
                    >
                      <ArrowRightCircle className="h-5 w-5" aria-hidden="true" />
                      <span>
                        {state.currentTopicIndex < state.topics.length - 1
                          ? "Check In & Next Topic"
                          : "Check In & Launch Exit Check"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void postSessionAction("exit", "exit-check")}
                      className="pill-amber inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 text-xs font-extrabold transition hover:brightness-95 disabled:opacity-50"
                    >
                      <span>Launch Exit Check</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void postSessionAction("end", "end")}
                  className="pill-rose inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-5 text-xs font-extrabold transition hover:brightness-95 disabled:opacity-50"
                >
                  <span>End Class</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      <AppFooter />

      <CheckInConfirmDialog
        open={confirmCheckInOpen}
        topicTitle={currentTopic?.title ?? "Current Topic"}
        strugglingCount={shield.strugglingCountExact}
        totalJoined={shield.totalJoined}
        strugglePct={shield.strugglePctExact}
        busy={busyAction !== null}
        onPauseForExample={() => void handleCheckIn("pause_example")}
        onAdvanceAndFlag={() => void handleCheckIn("advance_and_flag")}
        onClose={() => setConfirmCheckInOpen(false)}
      />
    </div>
  );
}
