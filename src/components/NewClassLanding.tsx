"use client";

import {
  ArrowRight,
  Laptop,
  Monitor,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { TeachingMode } from "@/lib/types";
import { ThemeToggle } from "./ThemeToggle";

interface TopicDraft {
  title: string;
  hint: string;
}

const SAMPLE_TOPICS: TopicDraft[] = [
  { title: "Arrays", hint: "Contiguous O(1) index lookup vs O(n) middle shift" },
  { title: "Nested Loops", hint: "Inner loop completes fully for every outer step" },
  { title: "Time Complexity", hint: "Drop constants & keep dominant Big-O growth term" },
];

export function NewClassLanding() {
  const router = useRouter();
  const [teachingMode, setTeachingMode] = useState<TeachingMode>("board");
  const [subject, setSubject] = useState("");
  const [topics, setTopics] = useState<TopicDraft[]>([
    { title: "", hint: "" },
    { title: "", hint: "" },
    { title: "", hint: "" },
  ]);
  const [smallRoomScaling, setSmallRoomScaling] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleTopicCountChange = (count: number) => {
    const safeCount = Math.max(1, Math.min(10, count));
    setTopics((prev) => {
      if (safeCount === prev.length) return prev;
      if (safeCount < prev.length) return prev.slice(0, safeCount);
      const next = [...prev];
      while (next.length < safeCount) {
        next.push({ title: "", hint: "" });
      }
      return next;
    });
  };

  const handleFillSample = () => {
    setSubject("Data Structures");
    setTopics(SAMPLE_TOPICS.map((t) => ({ ...t })));
    setError(null);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedTopics = topics
      .map((t) => ({
        title: t.title.trim(),
        hint: t.hint.trim() || undefined,
      }))
      .filter((t) => t.title.length > 0);

    if (subject.trim().length < 2) {
      setError("Please enter a subject name (at least 2 characters).");
      return;
    }
    if (cleanedTopics.length === 0) {
      setError("Please add at least 1 topic name (or click Fill Sample Class).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          teachingMode,
          smallRoomScaling,
          topics: cleanedTopics,
        }),
      });
      const data = (await res.json()) as {
        teacherState?: { code: string };
        error?: string;
      };
      if (!res.ok || !data.teacherState?.code) {
        setError(data.error ?? "Unable to create class session.");
        return;
      }
      router.push(`/class/${data.teacherState.code}`);
    } catch {
      setError("Network error while creating class. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length >= 4) {
      router.push(`/join/${cleaned}`);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient Background Orbs */}
      <div
        className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 top-40 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl"
        aria-hidden="true"
      />

      <header className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 pt-6 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 text-white shadow-lg shadow-indigo-500/30">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                PulseClass<span className="text-cyan-400">+</span>
              </h1>
              <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                Campus Edition
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Silent Doubt Radar &amp; Adaptive Lecture HUD
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form onSubmit={handleStudentJoinSubmit} className="flex items-center gap-2">
            <label htmlFor="quick-join-code" className="sr-only">
              Student Room Code
            </label>
            <input
              id="quick-join-code"
              type="text"
              maxLength={8}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Room code..."
              className="font-mono-code min-h-[44px] w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-bold tracking-wider text-[var(--text-primary)] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--text-muted)]"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3.5 text-xs font-bold text-indigo-200 transition hover:bg-indigo-500/30"
            >
              <span>Student Join</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        {/* Compact Hero Strip */}
        <section className="mb-8 grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="mb-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                No-Shaming Privacy Shield
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Zero Student Login
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                7s Undo Ring + Gemini Study Cards
              </span>
            </div>

            <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Hear the quietest doubts in the room{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-violet-400 bg-clip-text text-transparent">
                without shaming anyone.
              </span>
            </h2>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Launch a live room in 10 seconds. Students scan one QR code anonymously; small doubts
              unlock private Gemini AI textbook cards, while real group confusion alerts your
              blackboard dashboard or floating projector HUD.
            </p>
          </div>

          {/* Sleek Visual Live Preview Widget */}
          <div className="glass-card rounded-3xl p-4 shadow-xl lg:col-span-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
              <span>Live Pulse Preview</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse-soft" />
                Class Status: On Track
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="elevated-card rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Joined Live</div>
                <div className="text-lg font-extrabold text-cyan-400">42</div>
              </div>
              <div className="elevated-card rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Undo Shield</div>
                <div className="text-lg font-extrabold text-violet-300">7 sec</div>
              </div>
              <div className="elevated-card rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Sync</div>
                <div className="text-lg font-extrabold text-emerald-300">SSE</div>
              </div>
            </div>
          </div>
        </section>

        {/* New Class Setup Form */}
        <form
          onSubmit={handleCreateClass}
          className="glass-card rounded-3xl p-5 shadow-2xl sm:p-8"
          aria-label="New class setup wizard"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
            <div>
              <h3 className="text-xl font-extrabold text-[var(--text-primary)]">
                New Class Setup
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Choose your classroom style, add topics, and generate your live QR room.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFillSample}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Wand2 className="h-4 w-4" aria-hidden="true" />
              <span>Fill Sample Class (Data Structures)</span>
            </button>
          </div>

          {/* Step 1: Teaching Mode Selector Cards */}
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-[var(--text-primary)]">
                1. How are you teaching today?
              </span>
              <span className="text-xs text-[var(--text-muted)]">Switchable anytime mid-class</span>
            </div>

            <div className="grid gap-4 md:grid-cols-2" role="radiogroup" aria-label="Teaching Mode">
              <button
                type="button"
                role="radio"
                aria-checked={teachingMode === "board"}
                onClick={() => setTeachingMode("board")}
                className={`flex items-start gap-4 rounded-2xl border p-4 text-left transition ${
                  teachingMode === "board"
                    ? "border-cyan-400 bg-gradient-to-br from-indigo-500/25 via-cyan-500/15 to-transparent ring-2 ring-cyan-400/50"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-indigo-400/50"
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/25 text-cyan-300">
                  <Monitor className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-extrabold text-[var(--text-primary)]">
                      Board (Whiteboard / Blackboard)
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Turns your main display into the Full Live Analytics Command Center with live
                    pulse wave, class strength dots, topic stepper, and alerts.
                  </p>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={teachingMode === "projector"}
                onClick={() => setTeachingMode("projector")}
                className={`flex items-start gap-4 rounded-2xl border p-4 text-left transition ${
                  teachingMode === "projector"
                    ? "border-violet-400 bg-gradient-to-br from-violet-500/25 via-fuchsia-500/15 to-transparent ring-2 ring-violet-400/50"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-violet-400/50"
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-500/25 text-violet-300">
                  <Laptop className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-extrabold text-[var(--text-primary)]">
                      Laptop / Projector
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Launches a sleek, compact On-Screen Presenter HUD bar + Pop-Out Mini Floating
                    Window so slides or your code IDE stay completely uncluttered.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Step 2: Subject & Topics */}
          <div className="mt-7 grid gap-5 md:grid-cols-12">
            <div className="md:col-span-7">
              <label
                htmlFor="subject-input"
                className="mb-1.5 block text-sm font-bold text-[var(--text-primary)]"
              >
                2. Subject Name
              </label>
              <input
                id="subject-input"
                type="text"
                required
                maxLength={80}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Data Structures, Operating Systems, Calculus II"
                className="min-h-[48px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="md:col-span-5">
              <label
                htmlFor="topic-count-select"
                className="mb-1.5 block text-sm font-bold text-[var(--text-primary)]"
              >
                Number of Topics (1–10)
              </label>
              <select
                id="topic-count-select"
                value={topics.length}
                onChange={(e) => handleTopicCountChange(Number(e.target.value))}
                className="min-h-[48px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--text-primary)]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? "Topic" : "Topics"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dynamic Topic List */}
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Lecture Topic Sequence
              </span>
              {topics.length < 10 && (
                <button
                  type="button"
                  onClick={() => handleTopicCountChange(topics.length + 1)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400/50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Topic
                </button>
              )}
            </div>

            {topics.map((topic, index) => (
              <div
                key={index}
                className="elevated-card grid items-center gap-3 rounded-2xl p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-5">
                  <label htmlFor={`topic-title-${index}`} className="sr-only">
                    Topic {index + 1} Name
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/25 text-xs font-extrabold text-indigo-300">
                      {index + 1}
                    </span>
                    <input
                      id={`topic-title-${index}`}
                      type="text"
                      required
                      maxLength={80}
                      value={topic.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTopics((prev) =>
                          prev.map((item, idx) => (idx === index ? { ...item, title: val } : item))
                        );
                      }}
                      placeholder={`Topic ${index + 1} title`}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 text-sm font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-6">
                  <label htmlFor={`topic-hint-${index}`} className="sr-only">
                    Topic {index + 1} Optional Hint
                  </label>
                  <input
                    id={`topic-hint-${index}`}
                    type="text"
                    maxLength={160}
                    value={topic.hint}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTopics((prev) =>
                        prev.map((item, idx) => (idx === index ? { ...item, hint: val } : item))
                      );
                    }}
                    placeholder="Optional quick hint/example for private AI study cards"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 text-xs text-[var(--text-secondary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>

                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={topics.length <= 1}
                    onClick={() =>
                      setTopics((prev) =>
                        prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
                      )
                    }
                    aria-label={`Remove topic ${index + 1}`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Optional Small-Room Scaling Switch */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3">
            <label htmlFor="small-room-toggle" className="flex cursor-pointer items-center gap-3">
              <input
                id="small-room-toggle"
                type="checkbox"
                checked={smallRoomScaling}
                onChange={(e) => setSmallRoomScaling(e.target.checked)}
                className="h-5 w-5 rounded accent-cyan-400"
              />
              <div>
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  Enable Small-Room Scaling (when class size &lt; 10)
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Protects 1 lone student while letting labs/seminars under 10 trigger Group Alerts.
                </div>
              </div>
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 px-7 py-3 text-sm font-extrabold text-white shadow-xl shadow-indigo-500/30 transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
            >
              <QrCode className="h-5 w-5" aria-hidden="true" />
              <span>{submitting ? "Creating Live Room..." : "Start Class & Generate QR"}</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
