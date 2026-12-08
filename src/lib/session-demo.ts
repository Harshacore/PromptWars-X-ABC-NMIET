import crypto from "node:crypto";
import type { InternalSession } from "./session-store";
import type { DemoActionKind, SignalKind } from "./types";

export interface DemoActionHooks {
  applySignal: (session: InternalSession, deviceId: string, signal: SignalKind) => void;
  appendPulse: (session: InternalSession, label: string) => void;
  evaluateAutoRules: (session: InternalSession) => void;
  snapshotCurrentTopic: (session: InternalSession) => void;
}

function ensureSyntheticDevices(session: InternalSession, count: number): string[] {
  const added: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = `demo_virt_${crypto.randomBytes(6).toString("hex")}`;
    session.joinedDevices.add(id);
    added.push(id);
  }
  session.recentJoinBurst += added.length;
  return added;
}

function injectDemoSignals(
  session: InternalSession,
  signal: SignalKind,
  count: number,
  hooks: DemoActionHooks
): void {
  if (session.phase !== "live") {
    session.phase = "live";
  }

  const eligible: string[] = [];
  for (const id of session.joinedDevices) {
    if (!session.activeTopicSubmittedDevices.has(id)) {
      eligible.push(id);
      if (eligible.length >= count) break;
    }
  }

  if (eligible.length < count) {
    eligible.push(...ensureSyntheticDevices(session, count - eligible.length));
  }

  for (let i = 0; i < count; i += 1) {
    const deviceId = eligible[i];
    if (!deviceId) break;
    hooks.applySignal(session, deviceId, signal);
  }

  const topicTitle = session.topics[session.currentTopicIndex]?.title ?? "Topic";
  hooks.appendPulse(session, `Demo signal: +${count} ${signal} on ${topicTitle}`);
  hooks.evaluateAutoRules(session);
}

function simulateExitCheckVotes(session: InternalSession, hooks: DemoActionHooks): void {
  if (session.joinedDevices.size < 15) {
    ensureSyntheticDevices(session, 25 - session.joinedDevices.size);
  }
  hooks.snapshotCurrentTopic(session);
  session.phase = "exit_check";
  session.exitCheckVotesByDevice.clear();

  const completed = Array.from(session.completedTopicRecords.values());
  const weightedTopic =
    completed.sort((a, b) => b.strugglingCount - a.strugglingCount)[0]?.config.index ??
    Math.max(0, session.topics.length - 1);
  const secondaryTopic = session.topics.length > 1 ? (weightedTopic === 0 ? 1 : 0) : 0;

  let idx = 0;
  for (const deviceId of session.joinedDevices) {
    if (idx % 5 === 0 || idx % 5 === 1) {
      session.exitCheckVotesByDevice.set(deviceId, weightedTopic);
    } else if (idx % 5 === 2) {
      session.exitCheckVotesByDevice.set(deviceId, secondaryTopic);
    } else {
      session.exitCheckVotesByDevice.set(deviceId, "clear");
    }
    idx += 1;
  }
  hooks.appendPulse(session, "Simulated 60s Exit Check votes");
}

/**
 * Applies an authorized Demo Admin simulation action to an active classroom session.
 */
export function runSessionDemoAction(
  session: InternalSession,
  action: DemoActionKind,
  hooks: DemoActionHooks
): void {
  const signalMap: Partial<Record<DemoActionKind, { signal: SignalKind; count: number }>> = {
    confused_1: { signal: "lost", count: 1 },
    confused_5: { signal: "lost", count: 5 },
    fast_5: { signal: "fast", count: 5 },
    example_5: { signal: "example", count: 5 },
  };

  if (action === "join_25") {
    ensureSyntheticDevices(session, 25);
    hooks.appendPulse(session, "+25 virtual students joined live");
  } else if (action === "simulate_exit_check") {
    simulateExitCheckVotes(session, hooks);
  } else if (action === "reset_current_topic") {
    session.activeTopicSubmittedDevices.clear();
    session.activeTopicStrugglingDevices.clear();
    session.activeTopicSignals = { lost: 0, fast: 0, example: 0, got_it: 0 };
    session.pausedForExample = false;
    session.autoPushedStudyTopicIndex = null;
    session.activeQuickCheck = null;
    hooks.appendPulse(session, "Reset signals on current topic");
  } else {
    const spec = signalMap[action];
    if (spec) injectDemoSignals(session, spec.signal, spec.count, hooks);
  }

  session.updatedAt = Date.now();
}
