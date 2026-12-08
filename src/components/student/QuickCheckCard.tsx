"use client";

import type { StudentPublicState } from "@/lib/types";

interface QuickCheckCardProps {
  quickCheck: NonNullable<StudentPublicState["activeQuickCheck"]>;
  hasSubmitted: boolean;
  result: StudentPublicState["quickCheckResult"];
  onSelectOption: (index: number) => void;
}

/**
 * 30-Second 1-Question Quick Check card displayed on the student's phone when launched.
 */
export function QuickCheckCard({
  quickCheck,
  hasSubmitted,
  result,
  onSelectOption,
}: QuickCheckCardProps) {
  return (
    <section
      aria-label="30-Second Quick Check"
      className="glass-card rounded-3xl border-2 border-violet-500/50 p-5 shadow-xl"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="pill-violet rounded-full px-3 py-0.5 text-[11px] font-extrabold">
          Quick 1-Question Check
        </span>
        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
          {quickCheck.source === "gemini" ? "Gemini AI" : "Curated"}
        </span>
      </div>

      <h2 className="mt-2.5 text-base font-extrabold text-[var(--text-primary)]">
        {quickCheck.question}
      </h2>

      {hasSubmitted && result ? (
        <div className="mt-3 space-y-2">
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-bold ${
              result.isCorrect ? "pill-emerald" : "pill-amber"
            }`}
          >
            {result.isCorrect
              ? "Spot on! You got it right."
              : `Good try — correct option: "${quickCheck.options[result.correctIndex] ?? ""}"`}
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{result.explanation}</p>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {quickCheck.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectOption(idx)}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-left text-xs font-bold text-[var(--text-primary)] transition hover:border-violet-500"
            >
              <span>{opt}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
