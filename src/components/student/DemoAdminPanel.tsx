"use client";

import { Lock, X } from "lucide-react";
import { useRef } from "react";
import type { DemoActionKind } from "@/lib/types";
import { useFocusTrap } from "@/lib/use-focus-trap";

interface DemoDrawerProps {
  open: boolean;
  busy: boolean;
  statusNote: string | null;
  onAction: (action: DemoActionKind, label: string) => void;
  onClose: () => void;
}

const DEMO_BUTTONS: Array<{ action: DemoActionKind; label: string; pill: string; span2?: boolean }> = [
  { action: "join_25", label: "+25 Virtual Students Join", pill: "pill-cyan" },
  { action: "confused_1", label: "+1 Confused", pill: "pill-rose" },
  { action: "confused_5", label: "+5 Confused", pill: "pill-rose" },
  { action: "fast_5", label: "+5 Too Fast", pill: "pill-amber" },
  { action: "example_5", label: "+5 Need Example", pill: "pill-indigo" },
  { action: "simulate_exit_check", label: "Simulate Exit Check", pill: "pill-violet" },
  {
    action: "reset_current_topic",
    label: "Reset Current Topic",
    pill: "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]",
    span2: true,
  },
];

/**
 * Unlocked Demo Admin Control Drawer rendered only after server-side cookie verification.
 */
export function DemoControlDrawer({
  open,
  busy,
  statusNote,
  onAction,
  onClose,
}: DemoDrawerProps) {
  if (!open) return null;

  return (
    <section
      className="glass-card rounded-3xl border-2 border-cyan-500/60 p-4 shadow-xl"
      aria-label="Demo Admin Control Drawer"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 accent-cyan" aria-hidden="true" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider accent-cyan">
            Demo Admin Controls
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Demo Drawer"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {DEMO_BUTTONS.map((btn) => (
          <button
            key={btn.action}
            type="button"
            disabled={busy}
            onClick={() => onAction(btn.action, btn.label)}
            className={`${btn.pill} ${btn.span2 ? "col-span-2" : ""} min-h-[44px] rounded-xl px-3 text-xs font-extrabold`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {statusNote && (
        <p className="mt-2 text-xs font-bold accent-emerald" aria-live="polite">
          {statusNote}
        </p>
      )}
    </section>
  );
}

interface DemoAuthModalProps {
  open: boolean;
  password: string;
  error: string | null;
  busy: boolean;
  onPasswordChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

/**
 * Focus-trapped password authentication modal protecting the hidden Demo Admin drawer.
 */
export function DemoAuthModal({
  open,
  password,
  error,
  busy,
  onPasswordChange,
  onSubmit,
  onClose,
}: DemoAuthModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, dialogRef, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-auth-title"
    >
      <div
        ref={dialogRef}
        className="glass-card w-full max-w-sm rounded-3xl border border-indigo-500/50 p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 accent-cyan" aria-hidden="true" />
            <h2 id="demo-auth-title" className="text-base font-extrabold text-[var(--text-primary)]">
              Authorized Demo Access
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="demo-admin-password"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Admin Password
            </label>
            <input
              id="demo-admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="Enter demo admin password"
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          {error && (
            <div role="alert" className="pill-rose rounded-xl px-3 py-2 text-xs font-bold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-sm font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "Verifying..." : "Unlock Demo Controls"}
          </button>
        </form>
      </div>
    </div>
  );
}
