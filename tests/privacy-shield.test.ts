import { describe, expect, it } from "vitest";
import {
  computeStrugglePct,
  computeUnderstandingCount,
  evaluatePrivacyShield,
} from "@/lib/privacy-shield";

describe("Silence = Understanding & No-Shaming Privacy Shield", () => {
  it("computes exact Understanding = Total Joined - Struggling", () => {
    expect(computeUnderstandingCount(30, 4)).toBe(26);
    expect(computeUnderstandingCount(0, 0)).toBe(0);
    expect(computeUnderstandingCount(5, 8)).toBe(0);
    expect(computeStrugglePct(25, 5)).toBe(20);
  });

  it("hides exact small numbers and stays On Track when < 5 students OR < 15%", () => {
    // 3 of 25 = 12% (< 5 AND < 15%)
    const small = evaluatePrivacyShield({
      totalJoined: 25,
      strugglingCount: 3,
      signals: { lost: 2, fast: 1, example: 0 },
      currentTopicTitle: "Nested Loops",
      smallRoomScaling: false,
    });
    expect(small.hideExactNumbers).toBe(true);
    expect(small.isGroupAlert).toBe(false);
    expect(small.statusLevel).toBe("on_track");
    expect(small.headline).toBe("Class Status: On Track");
    expect(small.visibleStrugglingCount).toBeNull();
    expect(small.visibleUnderstandingCount).toBeNull();
    expect(small.understandingCountExact).toBe(22);

    // 5 of 40 = 12.5% (>= 5 students BUT < 15% -> still shielded!)
    const underPct = evaluatePrivacyShield({
      totalJoined: 40,
      strugglingCount: 5,
      signals: { lost: 5, fast: 0, example: 0 },
      currentTopicTitle: "Recursion",
      smallRoomScaling: false,
    });
    expect(underPct.hideExactNumbers).toBe(true);
    expect(underPct.statusLevel).toBe("on_track");

    // 3 of 20 = 15% (>= 15% BUT < 5 students -> still shielded!)
    const underCount = evaluatePrivacyShield({
      totalJoined: 20,
      strugglingCount: 3,
      signals: { lost: 3, fast: 0, example: 0 },
      currentTopicTitle: "Arrays",
      smallRoomScaling: false,
    });
    expect(underCount.hideExactNumbers).toBe(true);
    expect(underCount.statusLevel).toBe("on_track");
  });

  it("enters Watch state between 15% and <20% when >= 5 students", () => {
    // 5 of 30 = 16.7%
    const watch = evaluatePrivacyShield({
      totalJoined: 30,
      strugglingCount: 5,
      signals: { lost: 2, fast: 2, example: 1 },
      currentTopicTitle: "Time Complexity",
      smallRoomScaling: false,
    });
    expect(watch.hideExactNumbers).toBe(false);
    expect(watch.isGroupAlert).toBe(false);
    expect(watch.statusLevel).toBe("watch");
    expect(watch.visibleStrugglingCount).toBe(5);
    expect(watch.visibleUnderstandingCount).toBe(25);
  });

  it("triggers Group Alert when >= 20% AND >= 5 students", () => {
    const alert = evaluatePrivacyShield({
      totalJoined: 25,
      strugglingCount: 5,
      signals: { lost: 3, fast: 1, example: 1 },
      currentTopicTitle: "Nested Loops",
      smallRoomScaling: false,
    });
    expect(alert.hideExactNumbers).toBe(false);
    expect(alert.isGroupAlert).toBe(true);
    expect(alert.statusLevel).toBe("group_alert");
    expect(alert.headline).toContain("Group Alert: Many students need a quick example on Nested Loops");
  });

  it("supports optional small-room scaling (<10 students) while protecting 1 lone student", () => {
    const oneStudent = evaluatePrivacyShield({
      totalJoined: 6,
      strugglingCount: 1,
      signals: { lost: 1, fast: 0, example: 0 },
      currentTopicTitle: "Pointers",
      smallRoomScaling: true,
    });
    expect(oneStudent.hideExactNumbers).toBe(true);
    expect(oneStudent.isGroupAlert).toBe(false);
    expect(oneStudent.statusLevel).toBe("on_track");

    const twoStudents = evaluatePrivacyShield({
      totalJoined: 6,
      strugglingCount: 2,
      signals: { lost: 1, fast: 0, example: 1 },
      currentTopicTitle: "Pointers",
      smallRoomScaling: true,
    });
    expect(twoStudents.isGroupAlert).toBe(true);
    expect(twoStudents.statusLevel).toBe("group_alert");
  });
});
