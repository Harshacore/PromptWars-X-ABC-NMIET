"use client";

import {
  AlertOctagon,
  ArrowRightCircle,
  CheckCircle2,
  ExternalLink,
  Flag,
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
import type { TeacherPublicState, TeachingMode } from "@/lib/types";
import { EndOfClassDashboard } from "./EndOfClassDashboard";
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
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    // Ignore audio context restrictions if user has not interacted yet.
  }
}

export function TeacherDashboardClient({ initialState }: TeacherDashboardClientProps) {
  const [state, setState] = useState<TeacherPublicState>(initialState);
  const [sseConnected, setSseConnected] = useState(false);
  const [expandHudAnalytics, setExpandHudAnalytics] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [confirmCheckInOpen, setConfirmCheckInOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [floatingActive, setFloatingActive] = useState(false);

  const prevAlertRef = useRef<boolean>(initialState.privacyShield.isGroupAlert);
  const floatingWinRef = useRef<Window | null>(null);

  // Sync Teacher UI in real time via Server-Sent Events (SSE)
  useEffect(() => {
    const es = new EventSource(`/api/sessions/${state.code}/stream`);
    es.onopen = () => setSseConnected(true);
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as {
          type?: string;
          teacherState?: TeacherPublicState;
        };
        if (parsed.type === "session_update" && parsed.teacherState) {
          setState(parsed.teacherState);
          setSseConnected(true);
        }
      } catch {
        // Ignore malformed SSE frames.
      }
    };
    es.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      es.close();
    };
  }, [state.code]);

  // Subtle sound chime when Group Alert transitions from calm -> active
  useEffect(() => {
    const nowAlert = state.privacyShield.isGroupAlert;
    if (soundEnabled && nowAlert && !prevAlertRef.current) {
      playAlertTone();
    }
    prevAlertRef.current = nowAlert;
  }, [state.privacyShield.isGroupAlert, soundEnabled]);

  // Close confirmation modal on Escape key
  useEffect(() => {
    if (!confirmCheckInOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmCheckInOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmCheckInOpen]);

  // Render live updates into any open Pop-Out Mini Floating HUD window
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
      statusBox.textContent = shield.headline;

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

  const handleModeSwitch = async (mode: TeachingMode) => {
    setBusyAction("mode");
    try {
      const res = await fetch(`/api/sessions/${state.code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teachingMode: mode }),
      });
      if (res.ok) {
        const data = (await res.json()) as { teacherState: TeacherPublicState };
        setState(data.teacherState);
        setExpandHudAnalytics(false);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleSmallRoom = async () => {
    setBusyAction("smallRoom");
    try {
      const res = await fetch(`/api/sessions/${state.code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ smallRoomScaling: !state.smallRoomScaling }),
      });
      if (res.ok) {
        const data = (await res.json()) as { teacherState: TeacherPublicState };
        setState(data.teacherState);
      }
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
      ? "from-rose-600/25 via-pink-600/10 to-transparent"
      : shield.statusLevel === "watch"
        ? "from-amber-500/20 via-orange-500/10 to-transparent"
        : "from-emerald-500/20 via-cyan-500/10 to-transparent";

  const statusPillStyle =
    shield.statusLevel === "group_alert"
      ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
      : shield.statusLevel === "watch"
        ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
        : "border-emerald-400/60 bg-emerald-500/20 text-emerald-200";

  // Presence dots (cap visual DOM dots at 48 + overflow count)
  const visibleDotsCount = Math.min(48, state.totalJoined);
  const dotColors = [
    "bg-cyan-400",
    "bg-indigo-400",
    "bg-emerald-400",
    "bg-violet-400",
    "bg-sky-400",
  ];

  const showCompactHud =
    state.phase !== "ended" && state.teachingMode === "projector" && !expandHudAnalytics;

  return (
    <div className="relative min-h-screen overflow-hidden pb-16">
      {/* Dynamic Ambient Status Aura */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b ${ambientAura} transition-colors duration-700`}
        aria-hidden="true"
      />

      {/* Top Navigation & Mode Toolbar */}
      <header className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 text-white shadow-md"
            aria-label="Back to PulseClass+ Home"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                {state.subject}
              </h1>
              <span className="font-mono-code rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2 py-0.5 text-xs font-bold text-indigo-300">
                {state.code}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  sseConnected
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                <Radio className="h-3 w-3" aria-hidden="true" />
                {sseConnected ? "Live SSE Sync" : "Syncing..."}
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
                  onClick={() => handleModeSwitch("board")}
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
                  onClick={() => handleModeSwitch("projector")}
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

              <button
                type="button"
                onClick={handleToggleSmallRoom}
                disabled={busyAction !== null}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                  state.smallRoomScaling
                    ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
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
                  <Volume2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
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
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/50 bg-rose-500/20 px-4 py-3 text-xs font-bold text-rose-200"
          >
            {errorBanner}
          </div>
        )}

        {state.phase === "ended" ? (
          <EndOfClassDashboard state={state} />
        ) : showCompactHud ? (
          /* COMPACT ON-SCREEN PRESENTER HUD (Laptop / Projector Mode) */
          <section className="space-y-5" aria-label="Compact Laptop Presenter HUD">
            <div className="glass-card rounded-3xl border-2 border-violet-400/40 p-4 shadow-2xl sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    role="status"
                    aria-live={shield.isGroupAlert ? "assertive" : "polite"}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${statusPillStyle}`}
                  >
                    {shield.isGroupAlert ? (
                      <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{shield.headline}</span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-extrabold text-cyan-200">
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
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/30"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>{floatingActive ? "HUD Floating Active" : "Pop-Out Mini Floating Window"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandHudAnalytics(true)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:border-indigo-400/50"
                  >
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                    <span>Expand Full Analytics</span>
                  </button>
                </div>
              </div>

              {/* Compact HUD Action Strip */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                <div className="text-xs text-[var(--text-muted)]">
                  Join Code: <strong className="font-mono-code text-cyan-300">{state.code}</strong> •
                  Keep slides or IDE open while monitoring live classroom comprehension.
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {state.phase === "live" && (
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
                  )}

                  {state.phase === "live" && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleLaunchExitCheck}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3.5 text-xs font-bold text-amber-200"
                    >
                      <span>Launch Exit Check</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleEndClass}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/20 px-3.5 text-xs font-bold text-rose-200"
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
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-violet-400/50 bg-violet-500/20 px-4 text-xs font-bold text-violet-200"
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
                    className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      isActive
                        ? "border-cyan-400 bg-gradient-to-r from-indigo-600/35 to-cyan-500/25 text-white shadow-md"
                        : isDone
                          ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-black/25 text-[11px] font-extrabold">
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span>{topic.title}</span>
                    {completed?.flaggedForReview && (
                      <Flag
                        className="h-3.5 w-3.5 text-amber-300"
                        aria-label="Quietly flagged for end-of-class review"
                      />
                    )}
                  </div>
                );
              })}

              {state.phase === "exit_check" && (
                <div className="flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/20 px-3.5 py-2 text-xs font-extrabold text-amber-200">
                  <span>60s Exit Check Active ({state.exitCheckTotalVotes} votes)</span>
                </div>
              )}
            </nav>

            {/* Primary Bento Grid */}
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left 8 Columns: Shield Status + Strength + Pulse Wave */}
              <div className="space-y-6 lg:col-span-8">
                {/* No-Shaming Shield & Status Hero Card */}
                <div
                  role="status"
                  aria-live={shield.isGroupAlert ? "assertive" : "polite"}
                  className={`glass-card rounded-3xl border-2 p-6 shadow-2xl transition-colors duration-500 ${
                    shield.isGroupAlert
                      ? "border-rose-400/70 bg-rose-950/30"
                      : shield.statusLevel === "watch"
                        ? "border-amber-400/60 bg-amber-950/20"
                        : "border-emerald-400/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-extrabold ${statusPillStyle}`}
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
                        <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200">
                          <PauseCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Paused on Topic {state.currentTopicIndex + 1} for quick example</span>
                        </div>
                      )}
                    </div>

                    <div className="elevated-card rounded-2xl px-4 py-3 text-right">
                      <div className="text-xs font-semibold text-[var(--text-muted)]">
                        Active Topic ({state.currentTopicIndex + 1} of {state.topics.length})
                      </div>
                      <div className="text-lg font-extrabold text-cyan-300">
                        {currentTopic?.title ?? "Completed"}
                      </div>
                    </div>
                  </div>

                  {/* Comprehension vs Shielded Breakdown */}
                  <div className="mt-5">
                    {shield.hideExactNumbers ? (
                      <div className="elevated-card flex items-center justify-between rounded-2xl px-4 py-3 text-xs">
                        <span className="font-semibold text-emerald-300">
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
                          <span className="text-emerald-300">
                            Understanding (Silent): {shield.visibleUnderstandingCount ?? 0} students
                          </span>
                          <span className="text-rose-300">
                            Requesting Clarity: {shield.visibleStrugglingCount ?? 0} students (
                            {shield.strugglePctExact}%)
                          </span>
                        </div>
                        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-900/70">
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
                            <span className="rounded-lg bg-rose-500/20 px-2.5 py-1 font-semibold text-rose-200">
                              I&apos;m Lost: {shield.visibleSignals.lost}
                            </span>
                            <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-200">
                              Too Fast: {shield.visibleSignals.fast}
                            </span>
                            <span className="rounded-lg bg-indigo-500/20 px-2.5 py-1 font-semibold text-indigo-200">
                              Need Example: {shield.visibleSignals.example}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Class Pulse Seismograph Wave */}
                <PulseWaveSvg
                  points={state.pulseHistory}
                  statusLevel={shield.statusLevel}
                  hideExactNumbers={shield.hideExactNumbers}
                />
              </div>

              {/* Right 4 Columns: Live Strength Presence + QR Card */}
              <div className="space-y-6 lg:col-span-4">
                {/* Live Class Joining Strength Card */}
                <div className="glass-card rounded-3xl p-5 shadow-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Live Class Joining Strength
                    </span>
                    <Users className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  </div>

                  <div className="mt-2 flex items-baseline gap-2" aria-live="polite">
                    <span className="bg-gradient-to-r from-cyan-300 via-indigo-300 to-violet-300 bg-clip-text text-4xl font-extrabold text-transparent">
                      {state.totalJoined}
                    </span>
                    <span className="text-sm font-bold text-[var(--text-secondary)]">
                      Joined Live
                    </span>
                  </div>

                  {/* Animated Glowing Presence Dots */}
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
                          <span className="ml-1 rounded-full bg-indigo-500/25 px-2 py-0.5 text-[11px] font-bold text-indigo-200">
                            +{state.totalJoined - visibleDotsCount}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Scannable QR Code Card */}
                <QrCodeCard code={state.code} />
              </div>
            </div>

            {/* Bottom Teacher Action Bar */}
            <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:p-5">
              <div className="text-xs text-[var(--text-secondary)]">
                {state.phase === "live"
                  ? "Review live pulse, then click Check In & Next Topic to snapshot stats & unlock student phones."
                  : "60-second Exit Check is live on student phones! End Class when ready to view the Difficulty Report."}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {state.phase === "live" && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleCheckIn("auto")}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 px-5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
                  >
                    <ArrowRightCircle className="h-5 w-5" aria-hidden="true" />
                    <span>
                      {state.currentTopicIndex < state.topics.length - 1
                        ? "Check In & Next Topic"
                        : "Check In & Launch Exit Check"}
                    </span>
                  </button>
                )}

                {state.phase === "live" && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleLaunchExitCheck}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/20 px-4 text-xs font-extrabold text-amber-200 transition hover:bg-amber-500/30 disabled:opacity-50"
                  >
                    <span>Launch Exit Check</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleEndClass}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-rose-400/60 bg-rose-500/20 px-5 text-xs font-extrabold text-rose-100 transition hover:bg-rose-500/35 disabled:opacity-50"
                >
                  <span>End Class</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Accessible Group-Alert Check-In Gate Confirmation Dialog */}
      {confirmCheckInOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkin-gate-title"
        >
          <div className="glass-card w-full max-w-lg rounded-3xl border-2 border-rose-400/60 p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/25 text-rose-300">
                <AlertOctagon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 id="checkin-gate-title" className="text-lg font-extrabold text-[var(--text-primary)]">
                  Group Alert Active on {currentTopic?.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {shield.strugglingCountExact} of {shield.totalJoined} students ({shield.strugglePctExact}
                  %) signaled they need clarity before moving on.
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
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/60 bg-amber-500/20 px-4 text-sm font-extrabold text-amber-100 transition hover:bg-amber-500/30"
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
