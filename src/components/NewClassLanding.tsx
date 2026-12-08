"use client";

import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  History,
  Laptop,
  Monitor,
  Play,
  Plus,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getMergedSubjectCourseMemory } from "@/lib/client-course-memory";
import { normalizeTopicKey } from "@/lib/course-memory";
import type { AutoRulesConfig, LectureType, SubjectCourseMemory, TeachingMode } from "@/lib/types";
import { AppFooter } from "./PrivacyShieldModal";
import { SplitScreenDemoModal } from "./SplitScreenDemoModal";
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
  const [lectureType, setLectureType] = useState<LectureType>("normal");
  const [autoRules, setAutoRules] = useState<AutoRulesConfig>({
    autoPauseNudge: true,
    autoPushStudyCard: true,
  });
  const [smartSettingsOpen, setSmartSettingsOpen] = useState(false);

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
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [courseMemory, setCourseMemory] = useState<SubjectCourseMemory | null>(null);

  // Course Memory + Trap-Topic Instincts lookup when subject changes
  useEffect(() => {
    const trimmed = subject.trim();
    if (trimmed.length < 2) {
      setCourseMemory(null);
      return;
    }

    let cancelled = false;
    const localOnly = getMergedSubjectCourseMemory(trimmed, null);
    setCourseMemory(localOnly);

    const timer = window.setTimeout(() => {
      fetch(`/api/course-memory?subject=${encodeURIComponent(trimmed)}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { memory?: SubjectCourseMemory | null } | null) => {
          if (!cancelled) {
            setCourseMemory(getMergedSubjectCourseMemory(trimmed, data?.memory ?? null));
          }
        })
        .catch(() => {
          // Local memory remains active.
        });
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [subject]);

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

  const handleSeedRecapTopic = () => {
    if (!courseMemory) return;
    const focusList =
      courseMemory.lastFlaggedTopics.length > 0
        ? courseMemory.lastFlaggedTopics.slice(0, 2)
        : courseMemory.lastHardestTopic
          ? [courseMemory.lastHardestTopic]
          : [];
    if (focusList.length === 0) return;

    const recapTitle = `4-Min Recap: ${focusList.join(" & ")}`.slice(0, 80);
    const recapHint = "Seeded from last session's flagged topics".slice(0, 160);

    setTopics((prev) => {
      const cleaned = prev.filter((t) => t.title.trim().length > 0);
      const merged = [{ title: recapTitle, hint: recapHint }, ...cleaned].slice(0, 10);
      return merged.length > 0 ? merged : [{ title: recapTitle, hint: recapHint }];
    });
  };

  const handleExportCourseMarkdown = () => {
    if (!courseMemory) return;
    const blob = new Blob([courseMemory.markdownSummary], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${courseMemory.subjectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-course-memory.md`;
    link.click();
    URL.revokeObjectURL(url);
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
          lectureType,
          autoRules,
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

  const trapMap = new Map(
    (courseMemory?.trapTopics ?? []).map((t) => [normalizeTopicKey(t.title), t])
  );

  return (
    <div className="relative min-h-screen overflow-hidden">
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
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-lg shadow-indigo-500/30">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                PulseClass<span className="accent-cyan">+</span>
              </h1>
              <span className="pill-cyan rounded-full px-2.5 py-0.5 text-[11px] font-bold">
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
              className="pill-indigo inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition hover:brightness-95"
            >
              <span>Student Join</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6">
        {/* Compact Hero Strip */}
        <section className="mb-8 grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="mb-3 flex flex-wrap gap-2">
              <span className="pill-emerald inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                No-Shaming Privacy Shield
              </span>
              <span className="pill-violet inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Zero Student Login
              </span>
              <span className="pill-amber inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                7s Undo Ring + Gemini Study Cards
              </span>
            </div>

            <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Hear the quietest doubts in the room{" "}
              <span className="bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-500 bg-clip-text text-transparent">
                without shaming anyone.
              </span>
            </h2>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Launch a live room in under 30 seconds. Students scan one QR code anonymously; small
              doubts unlock private Gemini AI textbook cards, while real group confusion alerts
              your blackboard dashboard or floating projector HUD.
            </p>
          </div>

          <div className="glass-card rounded-3xl p-4 shadow-xl lg:col-span-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
              <span>Live Pulse Preview</span>
              <span className="inline-flex items-center gap-1.5 font-bold accent-emerald">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-soft" />
                Class Status: On Track
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="elevated-card rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Joined Live</div>
                <div className="text-lg font-extrabold accent-cyan">42</div>
              </div>
              <div className="elevated-card rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Undo Shield</div>
                <div className="text-lg font-extrabold accent-violet">7 sec</div>
              </div>
              <div className="elevated-card rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Sync</div>
                <div className="text-lg font-extrabold accent-emerald">SSE</div>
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
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDemoModalOpen(true)}
                className="pill-violet inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:brightness-95"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Try Live Demo</span>
              </button>
              <button
                type="button"
                onClick={handleFillSample}
                className="pill-cyan inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:brightness-95"
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>Fill Sample Class (Data Structures)</span>
              </button>
            </div>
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
                    ? "border-cyan-500 bg-gradient-to-br from-indigo-500/20 via-cyan-500/10 to-transparent ring-2 ring-cyan-500/40"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-indigo-400/50"
                }`}
              >
                <div className="pill-indigo flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                  <Monitor className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-base font-extrabold text-[var(--text-primary)]">
                    Board (Whiteboard / Blackboard)
                  </span>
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
                    ? "border-violet-500 bg-gradient-to-br from-violet-500/20 via-fuchsia-500/10 to-transparent ring-2 ring-violet-500/40"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-violet-400/50"
                }`}
              >
                <div className="pill-violet flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                  <Laptop className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-base font-extrabold text-[var(--text-primary)]">
                    Laptop / Projector
                  </span>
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

          {/* Course Memory Returning Subject Banner */}
          {courseMemory && (
            <div className="pill-indigo mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
              <div className="flex items-start gap-2.5">
                <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="text-xs">
                  <div className="font-extrabold">
                    Course Memory: {courseMemory.sessionCount} prior{" "}
                    {courseMemory.sessionCount === 1 ? "class" : "classes"} saved for{" "}
                    {courseMemory.subjectName}
                  </div>
                  <div className="opacity-90">
                    Last hardest topic:{" "}
                    <strong>{courseMemory.lastHardestTopic ?? "All Clear"}</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(courseMemory.lastFlaggedTopics.length > 0 || courseMemory.lastHardestTopic) && (
                  <button
                    type="button"
                    onClick={handleSeedRecapTopic}
                    className="min-h-[40px] rounded-xl bg-indigo-600 px-3 text-xs font-extrabold text-white transition hover:brightness-110"
                  >
                    Seed Topic 1 with 4-Min Recap
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportCourseMarkdown}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 text-xs font-bold text-[var(--text-primary)]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export Course Markdown</span>
                </button>
              </div>
            </div>
          )}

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
                  className="pill-cyan inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Topic
                </button>
              )}
            </div>

            {topics.map((topic, index) => {
              const trapMatch = trapMap.get(normalizeTopicKey(topic.title));
              return (
                <div
                  key={index}
                  className="elevated-card space-y-2 rounded-2xl p-3"
                >
                  <div className="grid items-center gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label htmlFor={`topic-title-${index}`} className="sr-only">
                        Topic {index + 1} Name
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="pill-indigo flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold">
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
                              prev.map((item, idx) =>
                                idx === index ? { ...item, title: val } : item
                              )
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
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-rose-500/20 hover:text-rose-500 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {trapMatch && (
                    <div className="pill-amber flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Trap-Topic Warning ({trapMatch.occurrences} past classes stalled here, avg{" "}
                        {trapMatch.avgStrugglePct}% friction) — consider adding a worked example.
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Optional Collapsed Smart Class Settings Drawer */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
            <button
              type="button"
              onClick={() => setSmartSettingsOpen((prev) => !prev)}
              aria-expanded={smartSettingsOpen}
              className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left"
            >
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 accent-cyan" aria-hidden="true" />
                <span className="text-xs font-extrabold text-[var(--text-primary)]">
                  Smart Class Settings (Optional — Lecture Presets, Auto-Rules &amp; Small Room)
                </span>
              </div>
              {smartSettingsOpen ? (
                <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              )}
            </button>

            {smartSettingsOpen && (
              <div className="space-y-4 border-t border-[var(--border-subtle)] p-4">
                <div>
                  <label
                    htmlFor="lecture-type-select"
                    className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]"
                  >
                    Lecture Type (Context-Aware Student Buttons)
                  </label>
                  <select
                    id="lecture-type-select"
                    value={lectureType}
                    onChange={(e) => setLectureType(e.target.value as LectureType)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <option value="normal">
                      Normal Lecture (I&apos;m Lost • Too Fast • Need Example)
                    </option>
                    <option value="coding">
                      Live Coding / Demo (Text Too Small • Scroll Back Up • Explain That Line)
                    </option>
                    <option value="revision">
                      Exam Revision (Need Another Example • Explain Formula • Got It)
                    </option>
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label
                    htmlFor="auto-pause-toggle"
                    className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] p-3"
                  >
                    <input
                      id="auto-pause-toggle"
                      type="checkbox"
                      checked={autoRules.autoPauseNudge}
                      onChange={(e) =>
                        setAutoRules((prev) => ({ ...prev, autoPauseNudge: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 rounded accent-cyan-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-[var(--text-primary)]">Auto Pause Nudge</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Shows a gentle 30s pause nudge when &ge;25% signal Too Fast.
                      </div>
                    </div>
                  </label>

                  <label
                    htmlFor="auto-push-card-toggle"
                    className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] p-3"
                  >
                    <input
                      id="auto-push-card-toggle"
                      type="checkbox"
                      checked={autoRules.autoPushStudyCard}
                      onChange={(e) =>
                        setAutoRules((prev) => ({ ...prev, autoPushStudyCard: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 rounded accent-cyan-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-[var(--text-primary)]">
                        Auto-Push Study Card
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Automatically opens Private Mastery Cards when Need Example spikes.
                      </div>
                    </div>
                  </label>
                </div>

                <label htmlFor="small-room-toggle" className="flex cursor-pointer items-center gap-3">
                  <input
                    id="small-room-toggle"
                    type="checkbox"
                    checked={smallRoomScaling}
                    onChange={(e) => setSmallRoomScaling(e.target.checked)}
                    className="h-5 w-5 rounded accent-cyan-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      Enable Small-Room Scaling (when class size &lt; 10)
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Protects 1 lone student while letting labs/seminars under 10 trigger Group
                      Alerts.
                    </div>
                  </div>
                </label>
              </div>
            )}
          </div>

          {error && (
            <div role="alert" className="pill-rose mt-4 rounded-xl px-4 py-3 text-xs font-bold">
              {error}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 px-7 py-3 text-sm font-extrabold text-white shadow-xl shadow-indigo-500/30 transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
            >
              <QrCode className="h-5 w-5" aria-hidden="true" />
              <span>{submitting ? "Creating Live Room..." : "Start Class & Generate QR"}</span>
            </button>
          </div>
        </form>
      </main>

      <AppFooter />
      <SplitScreenDemoModal open={demoModalOpen} onClose={() => setDemoModalOpen(false)} />
    </div>
  );
}
