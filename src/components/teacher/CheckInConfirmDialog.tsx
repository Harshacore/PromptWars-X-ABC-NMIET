"use client";

import { AlertOctagon, Flag, PauseCircle } from "lucide-react";
import { useRef } from "react";
import { useFocusTrap } from "@/lib/use-focus-trap";

interface CheckInConfirmDialogProps {
  open: boolean;
  topicTitle: string;
  strugglingCount: number;
  totalJoined: number;
  strugglePct: number;
  busy: boolean;
  onPauseForExample: () => void;
  onAdvanceAndFlag: () => void;
  onClose: () => void;
}

/**
 * Accessible focus-trapped modal displayed when the teacher clicks Check In & Next Topic
 * while a Group Alert is active.
 */
export function CheckInConfirmDialog({
  open,
  topicTitle,
  strugglingCount,
  totalJoined,
  strugglePct,
  busy,
  onPauseForExample,
  onAdvanceAndFlag,
  onClose,
}: CheckInConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, dialogRef, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-gate-title"
    >
      <div
        ref={dialogRef}
        className="glass-card w-full max-w-lg rounded-3xl border-2 border-rose-500/60 p-6 shadow-2xl"
      >
        <div className="flex items-center gap-3">
          <div className="pill-rose flex h-11 w-11 items-center justify-center rounded-2xl">
            <AlertOctagon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 id="checkin-gate-title" className="text-lg font-extrabold text-[var(--text-primary)]">
              Group Alert Active on {topicTitle}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {strugglingCount} of {totalJoined} students ({strugglePct}%) signaled they need
              clarity before moving on.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onPauseForExample}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 text-sm font-extrabold text-white shadow transition hover:brightness-110"
          >
            <PauseCircle className="h-5 w-5" aria-hidden="true" />
            <span>Pause &amp; Give Quick Example First</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onAdvanceAndFlag}
            className="pill-amber inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold transition hover:brightness-95"
          >
            <Flag className="h-5 w-5" aria-hidden="true" />
            <span>Move to Next Topic &amp; Flag for Review</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="mt-1 min-h-[44px] rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
