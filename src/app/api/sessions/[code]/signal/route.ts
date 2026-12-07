import { NextResponse } from "next/server";
import { jsonError, parseValidatedBody, validateCodeParam } from "@/lib/api-helpers";
import { extractClientIp, getRateLimiters } from "@/lib/auth";
import { submitSignal } from "@/lib/session-engine";
import { SubmitSignalSchema } from "@/lib/validators";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function POST(request: Request, context: RouteContext): Promise<NextResponse> {
  const ip = extractClientIp(request);
  const rate = getRateLimiters().vote.check(`signal:${ip}`);
  if (!rate.allowed) {
    return jsonError("Too many requests — please wait a moment", 429, {
      "Retry-After": String(rate.retryAfterSec),
    });
  }

  const { code: rawCode } = await context.params;
  const codeCheck = validateCodeParam(rawCode);
  if (!codeCheck.ok) return codeCheck.response;

  const parsed = await parseValidatedBody(request, SubmitSignalSchema);
  if (!parsed.ok) return parsed.response;

  const result = submitSignal({
    code: codeCheck.code,
    deviceId: parsed.data.deviceId,
    signal: parsed.data.signal,
    topicIndex: parsed.data.topicIndex,
  });

  if (!result.ok) {
    return jsonError(result.error, result.status);
  }

  return NextResponse.json(
    { studentState: result.studentState },
    { headers: { "Cache-Control": "no-store" } }
  );
}
