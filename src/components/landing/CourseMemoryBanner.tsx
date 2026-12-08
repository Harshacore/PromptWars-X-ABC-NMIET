"use client";

import { Download, History } from "lucide-react";
import type { SubjectCourseMemory } from "@/lib/types";

interface CourseMemoryBannerProps {
  memory: SubjectCourseMemory;
  onSeedRecapTopic: () => void;
  onExportMarkdown: () => void;
}

/**
 * Displays returning-subject Course Memory with 1-click Topic 1 recap seeding
 * and portable Markdown export.
 */
export function CourseMemoryBanner({
  memory,
  onSeedRecapTopic,
  onExportMarkdown,
}: CourseMemoryBannerProps) {
  const canSeed = memory.lastFlaggedTopics.length > 0 || Boolean(memory.lastHardestTopic);

  return (
    <div className="pill-indigo mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
      <div className="flex items-start gap-2.5">
        <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="text-xs">
          <div className="font-extrabold">
            Course Memory: {memory.sessionCount} prior{" "}
            {memory.sessionCount === 1 ? "class" : "classes"} saved for {memory.subjectName}
          </div>
          <div className="opacity-90">
            Last hardest topic: <strong>{memory.lastHardestTopic ?? "All Clear"}</strong>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {canSeed && (
          <button
            type="button"
            onClick={onSeedRecapTopic}
            className="min-h-[40px] rounded-xl bg-indigo-600 px-3 text-xs font-extrabold text-white transition hover:brightness-110"
          >
            Seed Topic 1 with 4-Min Recap
          </button>
        )}
        <button
          type="button"
          onClick={onExportMarkdown}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 text-xs font-bold text-[var(--text-primary)]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export Course Markdown</span>
        </button>
      </div>
    </div>
  );
}
