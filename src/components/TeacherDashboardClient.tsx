"use client";

import {
  AlertOctagon,
  ArrowRightCircle,
  CheckCircle2,
  ExternalLink,
  Flag,
  HelpCircle,
  Laptop,
  Maximize2,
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
import { useFocusTrap } from "@/lib/use-focus-trap";
import { EndOfClassDashboard } from "./EndOfClassDashboard";
import { AppFooter } from "./PrivacyShieldModal";
import { PulseWaveSvg } from "./PulseWaveSvg";
import { QrCodeCard } from "./QrCodeCard";
import { ThemeToggle } from "./ThemeToggle";

interface TeacherDashboardClientProps {
  initialState: TeacherPublicState;
}

interface DocumentPiPWindow extends Window {
  documentPictureInPicture?: {
    requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  };
}

function playAlertTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio restrictions.
  }
}

export function TeacherDashboardClient({ initialState }: TeacherDashboardClientProps) {
  const [state, setState] = useState<TeacherPublicState>(initialState);
  const [sseConnected, setSseConnected] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);
  const [expandHudAnalytics, setExpandHudAnalytics] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [confirmCheckInOpen, setConfirmCheckInOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [floatingActive, setFloatingActive] = useState(false);

  const prevAlertRef = useRef<boolean>(initialState.privacyShield.isGroupAlert);
  const floatingWinRef = useRef<Window | null>(null);
  const confirmDialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(confirmCheckInOpen, confirmDialogRef, () => setConfirmCheckInOpen(false));

  // Sync Teacher UI via Server-Sent Events (SSE) + /api/health cold-start indicator
  useEffect(() => {
    let active = true;
    const wakeTimer = window.setTimeout(() => {
      if (active) setWakingServer(true);
    }, 900);

    const es = new EventSource(`/api/sessions/${state.code}/stream`);
    es.onopen = () => {
      window.clearTimeout(wakeTimer);
      setSseConnected(true);
      setWakingServer(false);
    };
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as {
          type?: string;
          teacherState?: TeacherPublicState;
        };
        if (parsed.type === "session_update" && parsed.teacherState) {
          window.clearTimeout(wakeTimer);
          setState(parsed.teacherState);
          setSseConnected(true);
          setWakingServer(false);
        }
      } catch {
        // Ignore malformed SSE frames.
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
          // Server still waking.
        });
    };

    return () => {
      active = false;
      window.clearTimeout(wakeTimer);
      es.close();
    };
  }, [state.code]);

  useEffect(() => {
    const nowAlert = state.privacyShield.isGroupAlert;
    if (soundEnabled && nowAlert && !prevAlertRef.current) {
      playAlertTone();
    }
    prevAlertRef.current = nowAlert;
  }, [state.privacyShield.isGroupAlert, soundEnabled]);

  const syncFloatingWindowDom = useCallback((win: Window, nextState: TeacherPublicState) => {
    try {
      if (win.closed) {
        floatingWinRef.current = null;
        setFloatingActive(false);
        return;
      }
      const doc = win.document;
      const topic = nextState.topics[nextState.currentTopicIndex];
      const shield = nextState.privacyShield;
      const bg =
        shield.statusLevel === "group_alert"
          ? "#3b0a1a"
          : shield.statusLevel === "watch"
            ? "#362306"
            : "#081b26";
      const badgeColor =
        shield.statusLevel === "group_alert"
          ? "#fb7185"
          : shield.statusLevel === "watch"
            ? "#fbbf24"
            : "#2dd4bf";

      doc.body.style.margin = "0";
      doc.body.style.padding = "14px";
      doc.body.style.fontFamily = "system-ui, -apple-system, sans-serif";
      doc.body.style.background = bg;
      doc.body.style.color = "#f8fafc";

      doc.body.innerHTML = "";
      const wrapper = doc.createElement("div");
      wrapper.style.display = "flex";
      wrapper.style.flexDirection = "column";
      wrapper.style.gap = "10px";

      const topRow = doc.createElement("div");
      topRow.style.display = "flex";
      topRow.style.justifyContent = "space-between";
      topRow.style.alignItems = "center";

      const title = doc.createElement("strong");
      title.style.fontSize = "13px";
      title.textContent = `PulseClass+ • ${nextState.subject} (${nextState.code})`;

      const strength = doc.createElement("span");
      strength.style.fontSize = "12px";
      strength.style.fontWeight = "700";
      strength.style.color = "#38bdf8";
      strength.textContent = `${nextState.totalJoined} Joined Live`;

      topRow.append(title, strength);

      const topicEl = doc.createElement("div");
      topicEl.style.fontSize = "12px";
      topicEl.style.color = "#cbd5e1";
      topicEl.textContent = `Topic ${nextState.currentTopicIndex + 1} of ${nextState.topics.length}: ${topic?.title ?? ""}`;

      const statusBox = doc.createElement("div");
      statusBox.style.padding = "10px 12px";
      statusBox.style.borderRadius = "12px";
      statusBox.style.border = `1px solid ${badgeColor}`;
      statusBox.style.background = "rgba(15, 23, 42, 0.7)";
      statusBox.style.fontSize = "13px";
      statusBox.style.fontWeight = "700";
      statusBox.style.color = badgeColor;
      statusBox.textContent = nextState.autoPauseNudgeActive
        ? `${shield.headline} • Consider a 30-second pause`
        : shield.headline;

      wrapper.append(topRow, topicEl, statusBox);
      doc.body.append(wrapper);
    } catch {
      floatingWinRef.current = null;
      setFloatingActive(false);
    }
  }, []);

  useEffect(() => {
    if (floatingWinRef.current) {
      syncFloatingWindowDom(floatingWinRef.current, state);
    }
  }, [state, syncFloatingWindowDom]);

  const openPopOutHud = async () => {
    try {
      const pipApi = (window as DocumentPiPWindow).documentPictureInPicture;
      let win: Window | null = null;
      if (pipApi && typeof pipApi.requestWindow === "function") {
        win = await pipApi.requestWindow({ width: 430, height: 190 });
      } else {
        win = window.open("", "pulseclass-mini-hud", "popup,width=430,height=200");
      }
      if (!win) {
        setErrorBanner("Popup was blocked by browser settings — allow popups for floating HUD.");
        return;
      }
      win.document.title = `PulseClass+ HUD (${state.code})`;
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

  const handleLaunchQuickCheck = async () => {
    setBusyAction("quickcheck");
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/sessions/${state.code}/quick-check`, { method: "POST" });
      const data = (await res.json()) as { teacherState?: TeacherPublicState; error?: string };
      if (!res.ok) {
        setErrorBanner(data.error ?? "Unable to launch Quick Check.");
        return;
      }
      if (data.teacherState) setState(data.teacherState);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckIn = async (action: "auto" | "pause_example" | "advance_and_flag") => {
    setBusyAction("checkin");
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/sessions/${state.code}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        status?: string;
        teacherState?: TeacherPublicState;
        error?: string;
      };
      if (!res.ok) {
        setErrorBanner(data.error ?? "Unable to check in topic.");
        return;
      }
      if (data.teacherState) setState(data.teacherState);
      if (data.status === "requires_confirmation") {
        setConfirmCheckInOpen(true);
      } else {
        setConfirmCheckInOpen(false);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleLaunchExitCheck = async () => {
    setBusyAction("exit");
    try {
      const res = await fetch(`/api/sessions/${state.code}/exit-check`, { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { teacherState: TeacherPublicState };
        setState(data.teacherState);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleEndClass = async () => {
    setBusyAction("end");
    try {
      const res = await fetch(`/api/sessions/${state.code}/end`, { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { teacherState: TeacherPublicState };
        setState(data.teacherState);
      }
    } finally {
      setBusyAction(null);
    }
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
  const dotColors = [
    "bg-cyan-500",
    "bg-indigo-500",
    "bg-emerald-500",
    "bg-violet-500",
    "bg-sky-500",
  ];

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
                title="Adjust Group Alert threshold when total room size is under 10"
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

        {/* Auto-Pause Nudge Hook Banner */}
        {state.phase === "live" && state.autoPauseNudgeActive && (
          <div
            role="status"
            aria-live="polite"
            className="pill-amber flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-extrabold shadow"
          >
            <div className="flex items-center gap-2">
              <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Auto-Rule Nudge: Pacing signals spiked — Consider a 30-second pause before moving on.
              </span>
            </div>
          </div>
        )}

        {state.phase === "ended" ? (
          <EndOfClassDashboard state={state} />
        ) : showCompactHud ? (
          /* COMPACT ON-SCREEN PRESENTER HUD */
          <section className="space-y-5" aria-label="Compact Laptop Presenter HUD">
            <div className="glass-card rounded-3xl border-2 border-violet-500/40 p-4 shadow-2xl sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    role="status"
                    aria-live={shield.isGroupAlert ? "assertive" : "polite"}
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${statusPillStyle}`}
                  >
                    {shield.isGroupAlert ? (
                      <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{shield.headline}</span>
                  </span>

                  <span className="pill-cyan inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Class Strength: {state.totalJoined} Joined Live
                  </span>

                  <span className="text-xs font-bold text-[var(--text-secondary)]">
                    Topic {state.currentTopicIndex + 1}/{state.topics.length}:{" "}
                    <strong className="text-[var(--text-primary)]">{currentTopic?.title}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openPopOutHud}
                    className="pill-cyan inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition hover:brightness-95"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {floatingActive ? "HUD Floating Active" : "Pop-Out Mini Floating Window"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandHudAnalytics(true)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:border-indigo-500"
                  >
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                    <span>Expand Full Analytics</span>
                  </button>
                </div>
              </div>

              {state.activeQuickCheck && state.quickCheckAggregate && (
                <div className="pill-violet mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold">
                  <span>
                    Quick Check Live: {state.activeQuickCheck.question}
                  </span>
                  <span>
                    {state.quickCheckAggregate.totalAnswered} answered •{" "}
                    {state.quickCheckAggregate.accuracyPct}% accurate
                  </span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                <div className="text-xs text-[var(--text-muted)]">
                  Join Code: <strong className="font-mono-code accent-cyan">{state.code}</strong> •
                  Keep slides or IDE open while monitoring live classroom comprehension.
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {state.phase === "live" && (
                    <>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleLaunchQuickCheck}
                        className="pill-violet inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
                      >
                        <HelpCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Quick 1-Question Check</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleCheckIn("auto")}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-4 text-xs font-extrabold text-white shadow transition hover:brightness-110"
                      >
                        <ArrowRightCircle className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {state.currentTopicIndex < state.topics.length - 1
                            ? "Check In & Next Topic"
                            : "Check In Final Topic"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleLaunchExitCheck}
                        className="pill-amber inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
                      >
                        <span>Launch Exit Check</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleEndClass}
                    className="pill-rose inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
                  >
                    <span>End Class</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <QrCodeCard code={state.code} compact />
              <div className="glass-card flex flex-col justify-center rounded-2xl p-5">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Uncluttered Slide &amp; Code Projection Mode
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Click <strong>Pop-Out Mini Floating Window</strong> above to float a slim always-on
                  HUD over PowerPoint, Google Slides, or VS Code. Expand full analytics anytime.
                </p>
              </div>
            </div>
          </section>
        ) : (
          /* FULL BOARD ANALYTICS COMMAND CENTER */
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

            {/* Interactive Topic Stepper Timeline */}
            <nav
              aria-label="Lecture topics timeline"
              className="glass-card flex items-center gap-2 overflow-x-auto rounded-2xl p-3"
            >
              {state.topics.map((topic, idx) => {
                const isActive = state.phase === "live" && idx === state.currentTopicIndex;
                const completed = state.completedTopics.find((c) => c.index === idx);
                const isDone = Boolean(completed) || idx < state.currentTopicIndex;

                return (
                  <div
                    key={topic.index}
                    aria-current={isActive ? "step" : undefined}
                    className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      isActive
                        ? "border-cyan-500 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-md"
                        : isDone
                          ? "pill-emerald"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/20 text-[11px] font-extrabold">
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span>{topic.title}</span>
                    {completed?.flaggedForReview && (
                      <Flag
                        className="h-3.5 w-3.5 accent-amber"
                        aria-label="Quietly flagged for end-of-class review"
                      />
                    )}
                  </div>
                );
              })}

              {state.phase === "exit_check" && (
                <div className="pill-amber flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold">
                  <span>60s Exit Check Active ({state.exitCheckTotalVotes} votes)</span>
                </div>
              )}
            </nav>

            {/* Live Quick 1-Question Check Aggregate Card */}
            {state.phase === "live" && state.activeQuickCheck && state.quickCheckAggregate && (
              <div
                aria-live="polite"
                className="pill-violet flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5"
              >
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider">
                    30-Second Quick Check Active ({state.activeQuickCheck.source === "gemini" ? "Gemini AI" : "Curated"})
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

            {/* Primary Bento Grid */}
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
                            style={{
                              width: `${Math.max(0, 100 - shield.strugglePctExact)}%`,
                            }}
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
                              dotColors[idx % dotColors.length]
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

            {/* Bottom Teacher Action Bar */}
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
                      onClick={handleLaunchQuickCheck}
                      className="pill-violet inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 text-xs font-extrabold transition hover:brightness-95 disabled:opacity-50"
                    >
                      <HelpCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Quick 1-Question Check</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleCheckIn("auto")}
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
                      onClick={handleLaunchExitCheck}
                      className="pill-amber inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 text-xs font-extrabold transition hover:brightness-95 disabled:opacity-50"
                    >
                      <span>Launch Exit Check</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleEndClass}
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

      {/* Accessible Group-Alert Check-In Gate Confirmation Dialog */}
      {confirmCheckInOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkin-gate-title"
        >
          <div
            ref={confirmDialogRef}
            className="glass-card w-full max-w-lg rounded-3xl border-2 border-rose-500/60 p-6 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="pill-rose flex h-11 w-11 items-center justify-center rounded-2xl">
                <AlertOctagon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="checkin-gate-title"
                  className="text-lg font-extrabold text-[var(--text-primary)]"
                >
                  Group Alert Active on {currentTopic?.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {shield.strugglingCountExact} of {shield.totalJoined} students (
                  {shield.strugglePctExact}%) signaled they need clarity before moving on.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleCheckIn("pause_example")}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 text-sm font-extrabold text-white shadow transition hover:brightness-110"
              >
                <PauseCircle className="h-5 w-5" aria-hidden="true" />
                <span>Pause &amp; Give Quick Example First</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleCheckIn("advance_and_flag")}
                className="pill-amber inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold transition hover:brightness-95"
              >
                <Flag className="h-5 w-5" aria-hidden="true" />
                <span>Move to Next Topic &amp; Flag for Review</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmCheckInOpen(false)}
                className="mt-1 min-h-[44px] rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
