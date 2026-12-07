import { NextResponse } from "next/server";
import { ZodError, type z } from "zod";
import { SessionCodeSchema } from "./validators";

export function jsonError(message: string, status: number, extraHeaders?: Record<string, string>): NextResponse {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...extraHeaders,
      },
    }
  );
}

export async function parseValidatedBody<T>(
  request: Request,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: jsonError("Invalid JSON request body", 400) };
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const message = firstIssue
      ? `${firstIssue.path.join(".") || "input"}: ${firstIssue.message}`
      : "Validation failed";
    return { ok: false, response: jsonError(message, 400) };
  }

  return { ok: true, data: result.data };
}

export function validateCodeParam(rawCode: string): { ok: true; code: string } | { ok: false; response: NextResponse } {
  try {
    const code = SessionCodeSchema.parse(rawCode);
    return { ok: true, code };
  } catch (err) {
    const msg = err instanceof ZodError ? err.issues[0]?.message ?? "Invalid code" : "Invalid code";
    return { ok: false, response: jsonError(msg, 400) };
  }
}
