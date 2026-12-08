import { NextResponse } from "next/server";
import { generateQuickCheckQuestion } from "@/lib/ai-study-guide";
import { jsonError, validateCodeParam } from "@/lib/api-helpers";
import { getTeacherPublicState, setActiveQuickCheck } from "@/lib/session-engine";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function POST(_request: Request, context: RouteContext): Promise<NextResponse> {
  const { code: rawCode } = await context.params;
  const codeCheck = validateCodeParam(rawCode);
  if (!codeCheck.ok) return codeCheck.response;

  const currentState = getTeacherPublicState(codeCheck.code);
  if (!currentState) {
    return jsonError("Class session not found", 404);
  }
  if (currentState.phase !== "live") {
    return jsonError("Quick Check can only be launched during an active live topic", 409);
  }

  const activeTopic = currentState.topics[currentState.currentTopicIndex];
  if (!activeTopic) {
    return jsonError("No active topic available", 400);
  }

  const question = await generateQuickCheckQuestion({
    subject: currentState.subject,
    topic: activeTopic.title,
    topicIndex: activeTopic.index,
    topicHint: activeTopic.hint,
  });

  const teacherState = setActiveQuickCheck(codeCheck.code, question);
  if (!teacherState) {
    return jsonError("Unable to launch Quick Check", 409);
  }

  return NextResponse.json({ teacherState }, { headers: { "Cache-Control": "no-store" } });
}
