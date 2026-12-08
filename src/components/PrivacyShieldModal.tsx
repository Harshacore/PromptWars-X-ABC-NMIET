"use client";

import { BookOpen, ShieldCheck, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import { useFocusTrap } from "@/lib/use-focus-trap";

export function AppFooter() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(open, dialogRef, () => setOpen(false));

  return (
    <>
      <footer className="relative mx-auto mt-12 flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-4 py-6 text-xs text-[var(--text-muted)] sm:px-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 accent-emerald" aria-hidden="true" />
          <span>
            PulseClass+ • Campus Comprehension Radar • Zero Student Login • Privacy-Shielded SSE
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-bold text-[var(--text-primary)] transition hover:border-cyan-500"
        >
          <ShieldCheck className="h-3.5 w-3.5 accent-cyan" aria-hidden="true" />
          <span>How Privacy Shield Works</span>
        </button>
      </footer>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <div
            ref={dialogRef}
            className="glass-card w-full max-w-lg rounded-3xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 accent-emerald" aria-hidden="true" />
                <h2 id="privacy-modal-title" className="text-lg font-extrabold text-[var(--text-primary)]">
                  How Privacy Shield &amp; AI Fallbacks Work
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Privacy Shield guide"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <div className="elevated-card rounded-2xl p-3.5">
                <div className="font-bold text-[var(--text-primary)]">
                  1. No-Shaming Threshold (&lt; 5 students OR &lt; 15%)
                </div>
                <p className="mt-1">
                  While confusion signals stay small, the live teacher screen and seismograph conceal
                  exact numbers and show <strong>Class Status: On Track</strong> so nobody gets
                  singled out.
                </p>
              </div>

              <div className="elevated-card rounded-2xl p-3.5">
                <div className="font-bold text-[var(--text-primary)]">
                  2. Group Alert Threshold (&ge; 20% AND &ge; 5 students)
                </div>
                <p className="mt-1">
                  Once genuine class-wide friction crosses the threshold (or scaled threshold when{" "}
                  <strong>Small Room (&lt;10)</strong> is enabled), the teacher sees a clear Group
                  Alert—while silent prior confusion still flags topics for the post-class report.
                </p>
              </div>

              <div className="elevated-card rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                  <Sparkles className="h-3.5 w-3.5 accent-violet" aria-hidden="true" />
                  <span>3. Gemini AI vs. Curated Guide Fallback</span>
                </div>
                <p className="mt-1">
                  Private Mastery Cards, Quick Checks, and 4-Minute Recaps use Google Gemini when{" "}
                  <code>GEMINI_API_KEY</code> is configured. If the key is absent, rate-limited, or
                  times out (&gt;8s), PulseClass+ degrades seamlessly to a deterministic{" "}
                  <strong className="inline-flex items-center gap-1">
                    <BookOpen className="h-3 w-3" aria-hidden="true" /> Curated Guide
                  </strong>{" "}
                  with standard textbooks.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[44px] rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-5 text-xs font-extrabold text-white"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
