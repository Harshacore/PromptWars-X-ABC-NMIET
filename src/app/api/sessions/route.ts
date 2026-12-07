import { NextResponse } from "next/server";
import { parseValidatedBody } from "@/lib/api-helpers";
import { createSession } from "@/lib/session-engine";
import { CreateSessionSchema } from "@/lib/validators";

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseValidatedBody(request, CreateSessionSchema);
  if (!parsed.ok) return parsed.response;

  const teacherState = createSession(parsed.data);
  return NextResponse.json(
    { teacherState },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}
