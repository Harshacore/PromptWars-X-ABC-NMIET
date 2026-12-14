"use client";

import {
  Activity,
  ArrowRight,
  Laptop,
  Monitor,
  Play,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getMergedSubjectCourseMemory } from "@/lib/client-course-memory";
import type { AutoRulesConfig, LectureType, SubjectCourseMemory, TeachingMode } from "@/lib/types";
import { AppFooter } from "./PrivacyShieldModal";
import { SplitScreenDemoModal } from "./SplitScreenDemoModal";
import { ThemeToggle } from "./ThemeToggle";
import { BentoGlowCard } from "./ui/BentoGlowCard";
import { CourseMemoryBanner } from "./landing/CourseMemoryBanner";
import { SmartSettingsDrawer } from "./landing/SmartSettingsDrawer";
import { type TopicDraft, TopicSequenceEditor } from "./landing/TopicSequenceEditor";

const SAMPLE_TOPICS: TopicDraft[] = [
  { title: "Arrays", hint: "Contiguous O(1) index lookup vs O(n) middle shift" },
  { title: "Nested Loops", hint: "Inner loop completes fully for every outer step" },
  { title: "Time Complexity", hint: "Drop constants & keep dominant Big-O growth term" },
];

/**
 * Landing page and 30-second New Class setup wizard with Teaching Mode cards,
 * Course Memory, Trap-Topic warnings, and 10-Second Split-Screen Interactive Demo.
 */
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

  useEffect(() => {
    const trimmed = subject.trim();
    if (trimmed.length < 2) {
      setCourseMemory(null);
      return;
    }

    let cancelled = false;
    setCourseMemory(getMergedSubjectCourseMemory(trimmed, null));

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
      while (next.length < safeCount) next.push({ title: "", hint: "" });
      return next;
    });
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

    const recapTopic: TopicDraft = {
      title: `4-Min Recap: ${focusList.join(" & ")}`.slice(0, 80),
      hint: "Seeded from last session's flagged topics",
    };
    setTopics((prev) => [recapTopic, ...prev.filter((t) => t.title.trim().length > 0)].slice(0, 10));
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
      .map((t) => ({ title: t.title.trim(), hint: t.hint.trim() || undefined }))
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
      const data = (await res.json()) as { teacherState?: { code: string }; error?: string };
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

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="bento-mesh-bg pointer-events-none absolute inset-0 opacity-75"
        aria-hidden="true"
      />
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
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const cleaned = joinCode.trim().toUpperCase();
              if (cleaned.length >= 4) router.push(`/join/${cleaned}`);
            }}
            className="flex items-center gap-2"
          >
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

          <BentoGlowCard spotlight glowTone="cyan" className="p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <div className="flex items-center gap-2">
                <span className="pill-cyan flex h-7 w-7 items-center justify-center rounded-lg">
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>Live Pulse Bento Preview</span>
              </div>
              <span className="pill-emerald inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-soft" />
                Class Status: On Track
              </span>
            </div>
            <div className="mt-3.5 grid grid-cols-3 gap-2.5">
              <div className="elevated-card bento-interactive rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Joined Live</div>
                <div className="tabular-nums text-lg font-extrabold accent-cyan">42</div>
              </div>
              <div className="elevated-card bento-interactive rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Undo Shield</div>
                <div className="tabular-nums text-lg font-extrabold accent-violet">7 sec</div>
              </div>
              <div className="elevated-card bento-interactive rounded-xl p-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Sync</div>
                <div className="text-lg font-extrabold accent-emerald">SSE</div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                Adaptive Telemetry
              </span>
              <svg
                viewBox="0 0 120 22"
                className="h-5 w-28 overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M2 15 Q16 14 28 11 T56 12 T84 7 T118 10"
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="118" cy="10" r="3" fill="#10b981" className="animate-pulse-soft" />
              </svg>
            </div>
          </BentoGlowCard>
        </section>

        <form
          onSubmit={handleCreateClass}
          className="glass-card relative overflow-hidden rounded-3xl p-5 sm:p-8"
          aria-label="New class setup wizard"
        >
          <div
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/70 to-transparent"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
            <div>
              <h3 className="text-xl font-extrabold text-[var(--text-primary)]">New Class Setup</h3>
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
                onClick={() => {
                  setSubject("Data Structures");
                  setTopics(SAMPLE_TOPICS.map((t) => ({ ...t })));
                  setError(null);
                }}
                className="pill-cyan inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition hover:brightness-95"
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>Fill Sample Class (Data Structures)</span>
              </button>
            </div>
          </div>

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
                className={`bento-interactive flex items-start gap-4 rounded-2xl border p-4 text-left ${
                  teachingMode === "board"
                    ? "border-cyan-500 bg-gradient-to-br from-indigo-500/20 via-cyan-500/10 to-transparent ring-2 ring-cyan-500/40"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-indigo-400/50"
                }`}
              >
                <div className="pill-indigo flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                  <Monitor className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-[var(--text-primary)]">
                      Board (Whiteboard / Blackboard)
                    </span>
                    {teachingMode === "board" && (
                      <span className="pill-cyan shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold">
                        Selected
                      </span>
                    )}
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
                className={`bento-interactive flex items-start gap-4 rounded-2xl border p-4 text-left ${
                  teachingMode === "projector"
                    ? "border-violet-500 bg-gradient-to-br from-violet-500/20 via-fuchsia-500/10 to-transparent ring-2 ring-violet-500/40"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-violet-400/50"
                }`}
              >
                <div className="pill-violet flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                  <Laptop className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-[var(--text-primary)]">
                      Laptop / Projector
                    </span>
                    {teachingMode === "projector" && (
                      <span className="pill-violet shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold">
                        Selected
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Launches a sleek, compact On-Screen Presenter HUD bar + Pop-Out Mini Floating
                    Window so slides or your code IDE stay completely uncluttered.
                  </p>
                </div>
              </button>
            </div>
          </div>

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

          {courseMemory && (
            <CourseMemoryBanner
              memory={courseMemory}
              onSeedRecapTopic={handleSeedRecapTopic}
              onExportMarkdown={handleExportCourseMarkdown}
            />
          )}

          <TopicSequenceEditor
            topics={topics}
            trapTopics={courseMemory?.trapTopics ?? []}
            onAddTopic={() => handleTopicCountChange(topics.length + 1)}
            onUpdateTopic={(index, patch) =>
              setTopics((prev) =>
                prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
              )
            }
            onRemoveTopic={(index) =>
              setTopics((prev) =>
                prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
              )
            }
          />

          <SmartSettingsDrawer
            open={smartSettingsOpen}
            lectureType={lectureType}
            autoRules={autoRules}
            smallRoomScaling={smallRoomScaling}
            onToggleOpen={() => setSmartSettingsOpen((prev) => !prev)}
            onLectureTypeChange={setLectureType}
            onAutoRulesChange={setAutoRules}
            onSmallRoomChange={setSmallRoomScaling}
          />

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
