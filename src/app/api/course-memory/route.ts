import { NextResponse } from "next/server";
import { getSubjectCourseMemory } from "@/lib/session-engine";
import { sanitizeText } from "@/lib/validators";

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const rawSubject = url.searchParams.get("subject") ?? "";
  const subject = sanitizeText(rawSubject).slice(0, 80);

  if (subject.length < 2) {
    return NextResponse.json({ memory: null }, { headers: { "Cache-Control": "no-store" } });
  }

  const memory = getSubjectCourseMemory(subject);
  return NextResponse.json({ memory }, { headers: { "Cache-Control": "no-store" } });
}
