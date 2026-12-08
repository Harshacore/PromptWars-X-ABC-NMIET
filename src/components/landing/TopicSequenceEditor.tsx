"use client";

import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { normalizeTopicKey } from "@/lib/course-memory";
import type { SubjectCourseMemory } from "@/lib/types";

export interface TopicDraft {
  title: string;
  hint: string;
}

interface TopicSequenceEditorProps {
  topics: TopicDraft[];
  trapTopics: SubjectCourseMemory["trapTopics"];
  onAddTopic: () => void;
  onUpdateTopic: (index: number, patch: Partial<TopicDraft>) => void;
  onRemoveTopic: (index: number) => void;
}

/**
 * Editable 1–10 lecture topic list with automatic Trap-Topic Confidence Warnings
 * when a topic matches concepts that stalled in 2+ past classes.
 */
export function TopicSequenceEditor({
  topics,
  trapTopics,
  onAddTopic,
  onUpdateTopic,
  onRemoveTopic,
}: TopicSequenceEditorProps) {
  const trapMap = new Map(trapTopics.map((t) => [normalizeTopicKey(t.title), t]));

  return (
    <div className="mt-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Lecture Topic Sequence
        </span>
        {topics.length < 10 && (
          <button
            type="button"
            onClick={onAddTopic}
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
          <div key={index} className="elevated-card space-y-2 rounded-2xl p-3">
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
                    onChange={(e) => onUpdateTopic(index, { title: e.target.value })}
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
                  onChange={(e) => onUpdateTopic(index, { hint: e.target.value })}
                  placeholder="Optional quick hint/example for private AI study cards"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 text-xs text-[var(--text-secondary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div className="flex justify-end sm:col-span-1">
                <button
                  type="button"
                  disabled={topics.length <= 1}
                  onClick={() => onRemoveTopic(index)}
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
  );
}
