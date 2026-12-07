import { NextResponse } from "next/server";
import { jsonError, parseValidatedBody, validateCodeParam } from "@/lib/api-helpers";
import { getStudentPublicState, getTeacherPublicState, updateSessionMode } from "@/lib/session-engine";
import { DeviceIdSchema, UpdateModeSchema } from "@/lib/validators";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function GET(request: Request, context: RouteContext): Promise<NextResponse> {
  const { code: rawCode } = await context.params;
  const codeCheck = validateCodeParam(rawCode);
  if (!codeCheck.ok) return codeCheck.response;

  const url = new URL(request.url);
  const view = url.searchParams.get("view") ?? "teacher";

  if (view === "student") {
    const rawDeviceId = url.searchParams.get("deviceId");
    let deviceId: string | null = null;
    if (rawDeviceId) {
      const parsedDevice = DeviceIdSchema.safeParse(rawDeviceId);
      if (!parsedDevice.success) {
        return jsonError("Invalid device identifier", 400);
      }
      deviceId = parsedDevice.data;
    }

    const studentState = getStudentPublicState(codeCheck.code, deviceId);
    if (!studentState) {
      return jsonError("Class session not found", 404);
    }
    return NextResponse.json({ studentState }, { headers: { "Cache-Control": "no-store" } });
  }

  const teacherState = getTeacherPublicState(codeCheck.code);
  if (!teacherState) {
    return jsonError("Class session not found", 404);
  }
  return NextResponse.json({ teacherState }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request, context: RouteContext): Promise<NextResponse> {
  const { code: rawCode } = await context.params;
  const codeCheck = validateCodeParam(rawCode);
  if (!codeCheck.ok) return codeCheck.response;

  const parsed = await parseValidatedBody(request, UpdateModeSchema);
  if (!parsed.ok) return parsed.response;

  const teacherState = updateSessionMode(codeCheck.code, parsed.data);
  if (!teacherState) {
    return jsonError("Class session not found", 404);
  }
  return NextResponse.json({ teacherState }, { headers: { "Cache-Control": "no-store" } });
}
