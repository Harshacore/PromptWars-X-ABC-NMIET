import { beforeEach, describe, expect, it } from "vitest";
import { GET as streamGet } from "@/app/api/sessions/[code]/stream/route";
import {
  buildClearDemoCookieHeader,
  buildDemoCookieHeader,
  createDemoSessionToken,
  DEMO_COOKIE_NAME,
  parseCookieValue,
  verifyDemoSessionToken,
} from "@/lib/auth";
import {
  assignDifficultyBand,
  buildEndOfClassAnalytics,
  buildGoogleCalendarRecapUrl,
  computeTopicDifficultyScore,
} from "@/lib/difficulty-analytics";
import { createSession, joinDevice, resetStoreForTests } from "@/lib/session-engine";

describe("Auth Token Security, Analytics Edge Cases & SSE Streaming", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("validates HMAC demo tokens, rejects tampering/expiration, and builds strict cookies", () => {
    const nowMs = 1_700_000_000_000;
    const token = createDemoSessionToken(nowMs);
    expect(verifyDemoSessionToken(token, nowMs + 1000)).toBe(true);

    // Expired token rejected
    expect(verifyDemoSessionToken(token, nowMs + 5 * 60 * 60 * 1000)).toBe(false);

    // Tampered signature rejected
    const [payload, sig] = token.split(".");
    expect(verifyDemoSessionToken(`${payload}.${sig}tamper`, nowMs + 1000)).toBe(false);
    expect(verifyDemoSessionToken("malformed-token", nowMs + 1000)).toBe(false);

    const header = buildDemoCookieHeader(token);
    expect(header).toContain(`${DEMO_COOKIE_NAME}=`);
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Strict");
    expect(buildClearDemoCookieHeader()).toContain("Max-Age=0");

    expect(parseCookieValue(`foo=1; ${DEMO_COOKIE_NAME}=${token}; bar=2`, DEMO_COOKIE_NAME)).toBe(
      token
    );
    expect(parseCookieValue(null, DEMO_COOKIE_NAME)).toBeNull();
  });

  it("handles difficulty scoring bounds, Easy ties, and Google Calendar deep links", () => {
    expect(assignDifficultyBand(0, 0)).toBe("Easy");
    expect(assignDifficultyBand(25, 25)).toBe("Hardest");
    expect(assignDifficultyBand(20, 40)).toBe("Medium");
    expect(
      computeTopicDifficultyScore({
        strugglePct: 100,
        exitCheckVotes: 10,
        exitCheckTotalVotes: 10,
        flaggedForReview: true,
      })
    ).toBe(100);

    const allClear = buildEndOfClassAnalytics(
      [
        {
          config: { index: 0, title: "Intro" },
          totalJoinedAtEnd: 20,
          strugglingCount: 0,
          signals: { lost: 0, fast: 0, example: 0 },
          flaggedForReview: false,
          flagReasons: [],
          exitCheckVotes: 0,
        },
      ],
      10
    );
    expect(allClear.hardestTopicTitle).toBeNull();
    expect(allClear.overallUnderstandingPct).toBe(100);

    const calUrl = buildGoogleCalendarRecapUrl({
      subject: "Data Structures",
      focusTopics: ["Arrays", "Recursion"],
      summaryText: "Quick 4-min recap",
      startAt: new Date("2026-12-08T05:00:00Z"),
    });
    expect(calUrl).toContain("https://calendar.google.com/calendar/render");
    expect(calUrl).toContain("PulseClass%2B+4-Min+Recap%3A+Data+Structures");
  });

  it("streams initial state and real-time updates over SSE and cleans up on abort", async () => {
    const missing = await streamGet(new Request("http://localhost/api/sessions/ZZZZZZ/stream"), {
      params: Promise.resolve({ code: "ZZZZZZ" }),
    });
    expect(missing.status).toBe(404);

    const created = createSession({
      subject: "Operating Systems",
      teachingMode: "board",
      topics: [{ title: "Deadlocks" }],
    });

    const controller = new AbortController();
    const res = await streamGet(
      new Request(`http://localhost/api/sessions/${created.code}/stream`, {
        signal: controller.signal,
      }),
      { params: Promise.resolve({ code: created.code }) }
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");

    const reader = res.body?.getReader();
    expect(reader).toBeDefined();
    if (!reader) return;

    const decoder = new TextDecoder();
    const firstChunk = await reader.read();
    const firstText = decoder.decode(firstChunk.value);
    expect(firstText).toContain("session_update");
    expect(firstText).toContain(created.code);

    // Joining a student device pushes a second real-time SSE frame immediately
    joinDevice(created.code, "pc_sse_listener_1");
    const secondChunk = await reader.read();
    const secondText = decoder.decode(secondChunk.value);
    expect(secondText).toContain('"totalJoined":1');

    controller.abort();
    await reader.cancel();
  });
});
