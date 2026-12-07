import { NextResponse } from "next/server";
import { jsonError, parseValidatedBody } from "@/lib/api-helpers";
import { DEMO_COOKIE_NAME, parseCookieValue, verifyDemoSessionToken } from "@/lib/auth";
import { executeDemoAction } from "@/lib/session-engine";
import { DemoActionSchema } from "@/lib/validators";

const UNAUTHORIZED_MSG = "Unable to access — Only for authorized people.";

export async function POST(request: Request): Promise<NextResponse> {
  const token = parseCookieValue(request.headers.get("cookie"), DEMO_COOKIE_NAME);
  if (!verifyDemoSessionToken(token)) {
    return jsonError(UNAUTHORIZED_MSG, 401);
  }

  const parsed = await parseValidatedBody(request, DemoActionSchema);
  if (!parsed.ok) return parsed.response;

  const teacherState = executeDemoAction(parsed.data.code, parsed.data.action);
  if (!teacherState) {
    return jsonError("Class session not found", 404);
  }

  return NextResponse.json({ teacherState }, { headers: { "Cache-Control": "no-store" } });
}
