import { beforeEach, describe, expect, it } from "vitest";
import { POST as recapPlanPost } from "@/app/api/ai/recap-plan/route";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as createSessionPost } from "@/app/api/sessions/route";
import { GET as sessionGet, PATCH as sessionPatch } from "@/app/api/sessions/[code]/route";
import { POST as exitCheckLaunchPost } from "@/app/api/sessions/[code]/exit-check/route";
import { POST as exitCheckVotePost } from "@/app/api/sessions/[code]/exit-check/vote/route";
import { POST as quickCheckLaunchPost } from "@/app/api/sessions/[code]/quick-check/route";
import { POST as signalPost } from "@/app/api/sessions/[code]/signal/route";
import { getRateLimiters } from "@/lib/auth";
import { checkInNextTopic, resetStoreForTests } from "@/lib/session-engine";

function jsonReq(
  url: string,
  body: unknown,
  method = "POST",
  headers: Record<string, string> = {}
): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("Resilience, Secret Concealment & API Edge Cases", () => {
  beforeEach(() => {
    resetStoreForTests();
    getRateLimiters().vote.reset("signal:10.5.5.1");
    getRateLimiters().createSession.reset("create:10.5.5.2");
  });

  it("exposes /api/health and updates teaching mode & lecture presets via PATCH", async () => {
    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { ok: boolean; service: string };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.service).toBe("pulseclass-plus");

    const missingPatch = await sessionPatch(
      jsonReq("http://localhost/api/sessions/NOPE99", { teachingMode: "projector" }, "PATCH"),
      { params: Promise.resolve({ code: "NOPE99" }) }
    );
    expect(missingPatch.status).toBe(404);

    const createRes = await createSessionPost(
      jsonReq(
        "http://localhost/api/sessions",
        {
          subject: "Computer Networks",
          teachingMode: "board",
          topics: [{ title: "TCP Handshake" }, { title: "Congestion Control" }],
        },
        "POST",
        { "x-forwarded-for": "10.5.5.2" }
      )
    );
    const { teacherState } = (await createRes.json()) as { teacherState: { code: string } };

    const patchRes = await sessionPatch(
      jsonReq(
        `http://localhost/api/sessions/${teacherState.code}`,
        {
          teachingMode: "projector",
          lectureType: "coding",
          smallRoomScaling: true,
          autoRules: { autoPauseNudge: false },
        },
        "PATCH"
      ),
      { params: Promise.resolve({ code: teacherState.code }) }
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as {
      teacherState: {
        teachingMode: string;
        lectureType: string;
        smallRoomScaling: boolean;
        autoRules: { autoPauseNudge: boolean };
      };
    };
    expect(patched.teacherState.teachingMode).toBe("projector");
    expect(patched.teacherState.lectureType).toBe("coding");
    expect(patched.teacherState.smallRoomScaling).toBe(true);
    expect(patched.teacherState.autoRules.autoPauseNudge).toBe(false);
  });

  it("never leaks Quick Check correctIndex in student GET prior to answering", async () => {
    const createRes = await createSessionPost(
      jsonReq(
        "http://localhost/api/sessions",
        {
          subject: "Data Structures",
          teachingMode: "board",
          topics: [{ title: "Arrays" }],
        },
        "POST",
        { "x-forwarded-for": "10.5.5.2" }
      )
    );
    const { teacherState } = (await createRes.json()) as { teacherState: { code: string } };

    await quickCheckLaunchPost(
      new Request(`http://localhost/api/sessions/${teacherState.code}/quick-check`, {
        method: "POST",
      }),
      { params: Promise.resolve({ code: teacherState.code }) }
    );

    const studentGetRes = await sessionGet(
      new Request(
        `http://localhost/api/sessions/${teacherState.code}?view=student&deviceId=pc_secret_check_1`
      ),
      { params: Promise.resolve({ code: teacherState.code }) }
    );
    expect(studentGetRes.status).toBe(200);
    const payload = (await studentGetRes.json()) as {
      studentState: { activeQuickCheck: Record<string, unknown>; hasSubmittedQuickCheck: boolean };
    };
    expect(payload.studentState.hasSubmittedQuickCheck).toBe(false);
    expect(payload.studentState.activeQuickCheck).not.toHaveProperty("correctIndex");
    expect(payload.studentState.activeQuickCheck).not.toHaveProperty("explanation");
  });

  it("enforces stale-topic rejection, Exit Check vote validation, recap plan 404, and signal rate limits", async () => {
    const recapMissing = await recapPlanPost(
      jsonReq("http://localhost/api/ai/recap-plan", { code: "NOPE99" })
    );
    expect(recapMissing.status).toBe(404);

    const createRes = await createSessionPost(
      jsonReq(
        "http://localhost/api/sessions",
        {
          subject: "Operating Systems",
          teachingMode: "board",
          topics: [{ title: "Paging" }, { title: "Deadlocks" }],
        },
        "POST",
        { "x-forwarded-for": "10.5.5.2" }
      )
    );
    const { teacherState } = (await createRes.json()) as { teacherState: { code: string } };
    const code = teacherState.code;

    // Advance to topic 1, then send stale topicIndex 0 -> 409
    checkInNextTopic(code, "auto");
    const staleSignal = await signalPost(
      jsonReq(
        `http://localhost/api/sessions/${code}/signal`,
        { deviceId: "pc_stale_test_01", signal: "lost", topicIndex: 0 },
        "POST",
        { "x-forwarded-for": "10.5.5.1" }
      ),
      { params: Promise.resolve({ code }) }
    );
    expect(staleSignal.status).toBe(409);

    // Launch Exit Check & test invalid topic index -> 400 and duplicate vote -> 409
    await exitCheckLaunchPost(
      new Request(`http://localhost/api/sessions/${code}/exit-check`, { method: "POST" }),
      { params: Promise.resolve({ code }) }
    );

    const badChoice = await exitCheckVotePost(
      jsonReq(`http://localhost/api/sessions/${code}/exit-check/vote`, {
        deviceId: "pc_exit_vote_01",
        choice: 9,
      }),
      { params: Promise.resolve({ code }) }
    );
    expect(badChoice.status).toBe(400);

    const okChoice = await exitCheckVotePost(
      jsonReq(`http://localhost/api/sessions/${code}/exit-check/vote`, {
        deviceId: "pc_exit_vote_01",
        choice: "clear",
      }),
      { params: Promise.resolve({ code }) }
    );
    expect(okChoice.status).toBe(200);

    const dupChoice = await exitCheckVotePost(
      jsonReq(`http://localhost/api/sessions/${code}/exit-check/vote`, {
        deviceId: "pc_exit_vote_01",
        choice: 0,
      }),
      { params: Promise.resolve({ code }) }
    );
    expect(dupChoice.status).toBe(409);

    const recapOk = await recapPlanPost(
      jsonReq("http://localhost/api/ai/recap-plan", { code })
    );
    expect(recapOk.status).toBe(200);
    const recapBody = (await recapOk.json()) as { plan: { googleCalendarUrl: string } };
    expect(recapBody.plan.googleCalendarUrl).toContain("https://calendar.google.com/calendar/render");

    // Verify signal IP rate limiter (45 req/min)
    for (let i = 0; i < 44; i += 1) {
      await signalPost(
        jsonReq(
          `http://localhost/api/sessions/${code}/signal`,
          { deviceId: `pc_rate_test_${i}`, signal: "lost", topicIndex: 1 },
          "POST",
          { "x-forwarded-for": "10.5.5.1" }
        ),
        { params: Promise.resolve({ code }) }
      );
    }
    const rateLimited = await signalPost(
      jsonReq(
        `http://localhost/api/sessions/${code}/signal`,
        { deviceId: "pc_rate_test_final", signal: "lost", topicIndex: 1 },
        "POST",
        { "x-forwarded-for": "10.5.5.1" }
      ),
      { params: Promise.resolve({ code }) }
    );
    expect(rateLimited.status).toBe(429);
  });
});
