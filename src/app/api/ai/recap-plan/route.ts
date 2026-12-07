import { NextResponse } from "next/server";
import { generateNextClassRecapPlan } from "@/lib/ai-study-guide";
import { jsonError, parseValidatedBody } from "@/lib/api-helpers";
import { getTeacherPublicState } from "@/lib/session-engine";
import { RecapPlanRequestSchema } from "@/lib/validators";

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseValidatedBody(request, RecapPlanRequestSchema);
  if (!parsed.ok) return parsed.response;

  const state = getTeacherPublicState(parsed.data.code);
  if (!state) {
    return jsonError("Class session not found", 404);
  }

  const flaggedTopics = state.endAnalytics?.flaggedTopics ?? [];
  const plan = await generateNextClassRecapPlan({
    subject: state.subject,
    topics: state.topics,
    flaggedTopics,
  });

  return NextResponse.json({ plan }, { headers: { "Cache-Control": "no-store" } });
}
