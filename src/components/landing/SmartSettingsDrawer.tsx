"use client";

import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import type { AutoRulesConfig, LectureType } from "@/lib/types";

interface SmartSettingsDrawerProps {
  open: boolean;
  lectureType: LectureType;
  autoRules: AutoRulesConfig;
  smallRoomScaling: boolean;
  onToggleOpen: () => void;
  onLectureTypeChange: (value: LectureType) => void;
  onAutoRulesChange: (next: AutoRulesConfig) => void;
  onSmallRoomChange: (value: boolean) => void;
}

/**
 * Collapsible Smart Class Settings drawer keeping the default class creation flow under 30 seconds.
 */
export function SmartSettingsDrawer({
  open,
  lectureType,
  autoRules,
  smallRoomScaling,
  onToggleOpen,
  onLectureTypeChange,
  onAutoRulesChange,
  onSmallRoomChange,
}: SmartSettingsDrawerProps) {
  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 accent-cyan" aria-hidden="true" />
          <span className="text-xs font-extrabold text-[var(--text-primary)]">
            Smart Class Settings (Optional — Lecture Presets, Auto-Rules &amp; Small Room)
          </span>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
        )}
      </button>

      {open && (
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
              onChange={(e) => onLectureTypeChange(e.target.value as LectureType)}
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
                  onAutoRulesChange({ ...autoRules, autoPauseNudge: e.target.checked })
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
                  onAutoRulesChange({ ...autoRules, autoPushStudyCard: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded accent-cyan-500"
              />
              <div className="text-xs">
                <div className="font-bold text-[var(--text-primary)]">Auto-Push Study Card</div>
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
              onChange={(e) => onSmallRoomChange(e.target.checked)}
              className="h-5 w-5 rounded accent-cyan-500"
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
      )}
    </div>
  );
}
