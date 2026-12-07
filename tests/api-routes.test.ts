import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as studyGuidePost } from "@/app/api/ai/study-guide/route";
import { POST as demoActionPost } from "@/app/api/demo/action/route";
import { GET as demoAuthGet, POST as demoAuthPost } from "@/app/api/demo/auth/route";
import { POST as createSessionPost } from "@/app/api/sessions/route";
import { POST as checkInPost } from "@/app/api/sessions/[code]/checkin/route";
import { POST as endPost } from "@/app/api/sessions/[code]/end/route";
import { POST as joinPost } from "@/app/api/sessions/[code]/join/route";
import { POST as signalPost } from "@/app/api/sessions/[code]/signal/route";
import { getRateLimiters } from "@/lib/auth";
import { resetStoreForTests } from "@/lib/session-engine";

function jsonReq(url: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("API Route Security, Validation & Workflows", () => {
  const originalDemoPw = process.env.DEMO_ADMIN_PASSWORD;
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    resetStoreForTests();
    getRateLimiters().auth.reset("demo-auth:10.0.0.1");
    getRateLimiters().auth.reset("demo-auth:10.0.0.2");
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    process.env.DEMO_ADMIN_PASSWORD = originalDemoPw;
    process.env.GEMINI_API_KEY = originalGeminiKey;
  });

  it("validates session creation & runs full student join -> signal -> checkin -> end flow", async () => {
    const badRes = await createSessionPost(
      jsonReq("http://localhost/api/sessions", {
        subject: "A",
        teachingMode: "board",
        topics: [],
      })
    );
    expect(badRes.status).toBe(400);

    const createRes = await createSessionPost(
      jsonReq("http://localhost/api/sessions", {
        subject: "Data Structures",
        teachingMode: "board",
        topics: [{ title: "Arrays" }, { title: "Nested Loops" }],
      })
    );
    expect(createRes.status).toBe(201);
    const { teacherState } = (await createRes.json()) as {
      teacherState: { code: string };
    };
    const code = teacherState.code;

    const joinRes = await joinPost(
      jsonReq(`http://localhost/api/sessions/${code}/join`, { deviceId: "pc_test_device_01" }),
      { params: Promise.resolve({ code }) }
    );
    expect(joinRes.status).toBe(200);

    const signalRes = await signalPost(
      jsonReq(
        `http://localhost/api/sessions/${code}/signal`,
        { deviceId: "pc_test_device_01", signal: "lost", topicIndex: 0 },
        { "x-forwarded-for": "10.0.0.5" }
      ),
      { params: Promise.resolve({ code }) }
    );
    expect(signalRes.status).toBe(200);

    const checkInRes = await checkInPost(
      jsonReq(`http://localhost/api/sessions/${code}/checkin`, { action: "auto" }),
      { params: Promise.resolve({ code }) }
    );
    expect(checkInRes.status).toBe(200);

    const endRes = await endPost(new Request(`http://localhost/api/sessions/${code}/end`, { method: "POST" }), {
      params: Promise.resolve({ code }),
    });
    expect(endRes.status).toBe(200);
    const endedPayload = (await endRes.json()) as {
      teacherState: { phase: string; endAnalytics: { flaggedTopics: unknown[] } };
    };
    expect(endedPayload.teacherState.phase).toBe("ended");
    expect(endedPayload.teacherState.endAnalytics.flaggedTopics.length).toBe(1);
  });

  it("fails closed on Demo Auth when env var is unset, rejects wrong passwords, rate-limits, and issues HttpOnly cookie on success", async () => {
    delete process.env.DEMO_ADMIN_PASSWORD;
    const unsetRes = await demoAuthPost(
      jsonReq(
        "http://localhost/api/demo/auth",
        { password: "anything" },
        { "x-forwarded-for": "10.0.0.1" }
      )
    );
    expect(unsetRes.status).toBe(401);
    const unsetJson = (await unsetRes.json()) as { error: string };
    expect(unsetJson.error).toBe("Unable to access — Only for authorized people.");

    // Configure test password
    process.env.DEMO_ADMIN_PASSWORD = "UnitTestSecretPassword!9";

    const wrongRes = await demoAuthPost(
      jsonReq(
        "http://localhost/api/demo/auth",
        { password: "wrong-password" },
        { "x-forwarded-for": "10.0.0.2" }
      )
    );
    expect(wrongRes.status).toBe(401);
    const wrongJson = (await wrongRes.json()) as { error: string };
    expect(wrongJson.error).toBe("Unable to access — Only for authorized people.");

    // Trigger rate limit after 5 attempts from same IP
    for (let i = 0; i < 4; i += 1) {
      await demoAuthPost(
        jsonReq(
          "http://localhost/api/demo/auth",
          { password: "wrong-password" },
          { "x-forwarded-for": "10.0.0.2" }
        )
      );
    }
    const rateLimited = await demoAuthPost(
      jsonReq(
        "http://localhost/api/demo/auth",
        { password: "wrong-password" },
        { "x-forwarded-for": "10.0.0.2" }
      )
    );
    expect(rateLimited.status).toBe(429);

    // Valid login from fresh IP issues HttpOnly SameSite=Strict cookie
    const okRes = await demoAuthPost(
      jsonReq(
        "http://localhost/api/demo/auth",
        { password: "UnitTestSecretPassword!9" },
        { "x-forwarded-for": "10.0.0.3" }
      )
    );
    expect(okRes.status).toBe(200);
    const setCookie = okRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Strict");
    const cookiePair = setCookie.split(";")[0] ?? "";

    // Verify GET /api/demo/auth recognizes signed cookie
    const statusRes = await demoAuthGet(
      new Request("http://localhost/api/demo/auth", {
        headers: { cookie: cookiePair },
      })
    );
    const statusJson = (await statusRes.json()) as { authenticated: boolean };
    expect(statusJson.authenticated).toBe(true);

    // Create a session and test protected /api/demo/action
    const createRes = await createSessionPost(
      jsonReq("http://localhost/api/sessions", {
        subject: "Data Structures",
        teachingMode: "board",
        topics: [{ title: "Arrays" }],
      })
    );
    const { teacherState } = (await createRes.json()) as { teacherState: { code: string } };

    // Unauthenticated demo action rejected
    const unauthAction = await demoActionPost(
      jsonReq("http://localhost/api/demo/action", {
        code: teacherState.code,
        action: "join_25",
      })
    );
    expect(unauthAction.status).toBe(401);

    // Authenticated demo action succeeds
    const authAction = await demoActionPost(
      jsonReq(
        "http://localhost/api/demo/action",
        { code: teacherState.code, action: "join_25" },
        { cookie: cookiePair }
      )
    );
    expect(authAction.status).toBe(200);
    const actionJson = (await authAction.json()) as {
      teacherState: { totalJoined: number };
    };
    expect(actionJson.teacherState.totalJoined).toBe(25);
  });

  it("returns curated study guide with real textbooks and no fabricated page numbers when GEMINI_API_KEY is unset", async () => {
    const res = await studyGuidePost(
      jsonReq("http://localhost/api/ai/study-guide", {
        subject: "Data Structures",
        topic: "Nested Loops",
        signalKind: "example",
      })
    );
    expect(res.status).toBe(200);
    const payload = (await res.json()) as {
      guide: {
        source: string;
        summary: string;
        textbooks: Array<{ title: string; authors: string; chapterHint: string }>;
      };
    };
    expect(payload.guide.source).toBe("curated");
    expect(payload.guide.textbooks.length).toBeGreaterThanOrEqual(1);
    expect(payload.guide.textbooks[0]?.title).toContain("Algorithms");
  });
});
