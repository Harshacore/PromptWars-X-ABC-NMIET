import { NextResponse } from "next/server";
import { jsonError, parseValidatedBody, validateCodeParam } from "@/lib/api-helpers";
import { checkInNextTopic } from "@/lib/session-engine";
import { CheckInSchema } from "@/lib/validators";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function POST(request: Request, context: RouteContext): Promise<NextResponse> {
  const { code: rawCode } = await context.params;
  const codeCheck = validateCodeParam(rawCode);
  if (!codeCheck.ok) return codeCheck.response;

  const parsed = await parseValidatedBody(request, CheckInSchema);
  if (!parsed.ok) return parsed.response;

  const result = checkInNextTopic(codeCheck.code, parsed.data.action ?? "auto");
  if (!result) {
    return jsonError("Class session not found", 404);
  }

  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
