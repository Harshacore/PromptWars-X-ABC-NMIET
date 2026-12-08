"use client";

import { BookOpen, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import type { StudyGuidePayload } from "@/lib/types";

interface StudyGuideCardProps {
  subject: string;
  topicTitle: string;
  autoPushed: boolean;
  open: boolean;
  loading: boolean;
  guide: StudyGuidePayload | null;
  onToggle: () => void;
}

/**
 * Expandable Private AI Topic Mastery Card displaying plain-English intuition,
 * key takeaways, and authentic textbook recommendations.
 */
export function StudyGuideCard({
  subject,
  topicTitle,
  autoPushed,
  open,
  loading,
  guide,
  onToggle,
}: StudyGuideCardProps) {
  return (
    <section className="glass-card overflow-hidden rounded-3xl border border-violet-500/50 shadow-2xl">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-[56px] w-full items-center justify-between gap-3 bg-gradient-to-r from-indigo-600/25 via-violet-600/20 to-cyan-500/15 px-5 py-4 text-left"
      >
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 accent-cyan" aria-hidden="true" />
          <div>
            <div className="text-sm font-extrabold text-[var(--text-primary)]">
              {autoPushed ? "Worked Example Pushed by Class Pulse" : "Private AI Topic Mastery Card"}
            </div>
            <div className="text-xs font-semibold accent-cyan">
              {subject} — {topicTitle}
            </div>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="space-y-4 p-5">
          {loading ? (
            <p className="text-xs font-bold accent-cyan">
              Building your plain-English summary &amp; textbook guide...
            </p>
          ) : guide ? (
            <>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider accent-cyan">
                    Plain-English Summary
                  </h3>
                  <span className="pill-violet rounded-full px-2 py-0.5 text-[10px] font-bold">
                    {guide.source === "gemini" ? "Gemini AI" : "Curated Guide"}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {guide.summary}
                </p>
              </div>

              <div className="elevated-card rounded-2xl p-3.5">
                <div className="text-xs font-bold accent-amber">Worked Intuition</div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {guide.intuitionExample}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Key Takeaways
                </h4>
                <ul className="mt-1.5 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {guide.keyTakeaways.map((tip, idx) => (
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
                  {guide.textbooks.map((book, idx) => (
                    <div key={idx} className="elevated-card rounded-2xl p-3">
                      <div className="text-xs font-extrabold text-[var(--text-primary)]">
                        {book.title}
                      </div>
                      <div className="text-[11px] font-bold accent-cyan">{book.authors}</div>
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
  );
}
