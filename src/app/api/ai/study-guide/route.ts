import { NextResponse } from "next/server";
import { generateTopicStudyGuide } from "@/lib/ai-study-guide";
import { parseValidatedBody } from "@/lib/api-helpers";
import { StudyGuideRequestSchema } from "@/lib/validators";

export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await parseValidatedBody(request, StudyGuideRequestSchema);
  if (!parsed.ok) return parsed.response;

  const guide = await generateTopicStudyGuide(parsed.data);
  return NextResponse.json({ guide }, { headers: { "Cache-Control": "no-store" } });
}
