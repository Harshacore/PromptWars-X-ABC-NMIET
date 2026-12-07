import { beforeEach, describe, expect, it } from "vitest";
import {
  checkInNextTopic,
  createSession,
  endClass,
  executeDemoAction,
  getTeacherPublicState,
  joinDevice,
  launchExitCheck,
  resetStoreForTests,
  submitExitCheckVote,
  submitSignal,
  updateSessionMode,
} from "@/lib/session-engine";

describe("PulseClass+ Session Engine", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("creates a class, switches teaching modes, and deduplicates Device IDs on refresh", () => {
    const created = createSession({
      subject: "Data Structures",
      teachingMode: "board",
      topics: [{ title: "Arrays" }, { title: "Nested Loops" }, { title: "Time Complexity" }],
    });

    expect(created.code).toMatch(/^[A-Z0-9]{6}$/);
    expect(created.teachingMode).toBe("board");

    const firstJoin = joinDevice(created.code, "pc_device_alpha_001");
    expect(firstJoin?.newlyJoined).toBe(true);
    expect(firstJoin?.studentState.totalJoined).toBe(1);

    // Refreshing with same Device ID never double-counts
    const repeatJoin = joinDevice(created.code, "pc_device_alpha_001");
    expect(repeatJoin?.newlyJoined).toBe(false);
    expect(repeatJoin?.studentState.totalJoined).toBe(1);

    const switched = updateSessionMode(created.code, { teachingMode: "projector" });
    expect(switched?.teachingMode).toBe("projector");
  });

  it("enforces one submission per phone per topic and unlocks on next topic", () => {
    const created = createSession({
      subject: "Algorithms",
      teachingMode: "board",
      topics: [{ title: "Recursion" }, { title: "Dynamic Programming" }],
    });

    joinDevice(created.code, "pc_device_student_1");

    const ok1 = submitSignal({
      code: created.code,
      deviceId: "pc_device_student_1",
      signal: "lost",
      topicIndex: 0,
    });
    expect(ok1.ok).toBe(true);

    // Duplicate on same topic blocked
    const dup = submitSignal({
      code: created.code,
      deviceId: "pc_device_student_1",
      signal: "example",
      topicIndex: 0,
    });
    expect(dup.ok).toBe(false);
    if (!dup.ok) {
      expect(dup.status).toBe(409);
    }

    // Check In & Next Topic unlocks device for Topic 2
    const checkIn = checkInNextTopic(created.code, "auto");
    expect(checkIn?.status).toBe("advanced");
    expect(checkIn?.teacherState.currentTopicIndex).toBe(1);

    const ok2 = submitSignal({
      code: created.code,
      deviceId: "pc_device_student_1",
      signal: "fast",
      topicIndex: 1,
    });
    expect(ok2.ok).toBe(true);
  });

  it("gates Check In on Group Alert, supports pause & advance-and-flag, and silently flags quiet topics", () => {
    const created = createSession({
      subject: "Data Structures",
      teachingMode: "board",
      topics: [{ title: "Arrays" }, { title: "Nested Loops" }, { title: "Time Complexity" }],
    });

    // 25 students join; only 1 quietly confused on Topic 1 (below Group Alert threshold)
    executeDemoAction(created.code, "join_25");
    executeDemoAction(created.code, "confused_1");

    const quietAdvance = checkInNextTopic(created.code, "auto");
    expect(quietAdvance?.status).toBe("advanced");
    expect(quietAdvance?.teacherState.currentTopicIndex).toBe(1);

    // Topic 2 hits Group Alert (+5 confused out of 25 = 20% & 5 students)
    executeDemoAction(created.code, "confused_5");
    const gated = checkInNextTopic(created.code, "auto");
    expect(gated?.status).toBe("requires_confirmation");
    expect(gated?.teacherState.currentTopicIndex).toBe(1);

    // Option 1: Pause & Give Quick Example First
    const paused = checkInNextTopic(created.code, "pause_example");
    expect(paused?.status).toBe("paused_for_example");
    expect(paused?.teacherState.pausedForExample).toBe(true);
    expect(paused?.teacherState.currentTopicIndex).toBe(1);

    // Option 2: Move to Next Topic & Flag for Review
    const flaggedAdvance = checkInNextTopic(created.code, "advance_and_flag");
    expect(flaggedAdvance?.status).toBe("advanced");
    expect(flaggedAdvance?.teacherState.currentTopicIndex).toBe(2);

    // Exit check + End Class
    launchExitCheck(created.code);
    const exitVote = submitExitCheckVote({
      code: created.code,
      deviceId: "pc_real_student_99",
      choice: 1,
    });
    expect(exitVote.ok).toBe(true);

    const ended = endClass(created.code);
    expect(ended?.phase).toBe("ended");
    expect(ended?.endAnalytics?.hardestTopicTitle).toBe("Nested Loops");
    // Both Topic 2 (Group Alert) AND Topic 1 (1 quiet confusion vote!) appear in Flagged Topics!
    const flaggedIndices = ended?.endAnalytics?.flaggedTopics.map((f) => f.index) ?? [];
    expect(flaggedIndices).toContain(1);
    expect(flaggedIndices).toContain(0);
    expect(ended?.multiClassTrends.length).toBe(1);

    const postState = getTeacherPublicState(created.code);
    expect(postState?.endAnalytics?.overallUnderstandingPct).toBeGreaterThan(80);
  });
});
