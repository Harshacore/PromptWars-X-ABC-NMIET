import { NextResponse } from "next/server";
import { jsonError, validateCodeParam } from "@/lib/api-helpers";
import { launchExitCheck } from "@/lib/session-engine";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function POST(_request: Request, context: RouteContext): Promise<NextResponse> {
  const { code: rawCode } = await context.params;
  const codeCheck = validateCodeParam(rawCode);
  if (!codeCheck.ok) return codeCheck.response;

  const teacherState = launchExitCheck(codeCheck.code);
  if (!teacherState) {
    return jsonError("Class session not found", 404);
  }

  return NextResponse.json({ teacherState }, { headers: { "Cache-Control": "no-store" } });
}
