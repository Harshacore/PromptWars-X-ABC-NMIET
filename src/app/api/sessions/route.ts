import { NextResponse } from "next/server";
import { jsonError, parseValidatedBody } from "@/lib/api-helpers";
import { extractClientIp, getRateLimiters } from "@/lib/auth";
import { createSession } from "@/lib/session-engine";
import { CreateSessionSchema } from "@/lib/validators";

export async function POST(request: Request): Promise<NextResponse> {
  const ip = extractClientIp(request);
  const rate = getRateLimiters().createSession.check(`create:${ip}`);
  if (!rate.allowed) {
    return jsonError("Too many class rooms created — please wait a moment", 429, {
      "Retry-After": String(rate.retryAfterSec),
    });
  }

  const parsed = await parseValidatedBody(request, CreateSessionSchema);
  if (!parsed.ok) return parsed.response;

  const teacherState = createSession(parsed.data);
  return NextResponse.json(
    { teacherState },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}
