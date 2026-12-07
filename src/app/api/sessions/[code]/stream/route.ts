import { jsonError, validateCodeParam } from "@/lib/api-helpers";
import { getTeacherPublicState, subscribeToSession } from "@/lib/session-engine";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const { code: rawCode } = await context.params;
  const codeCheck = validateCodeParam(rawCode);
  if (!codeCheck.ok) return codeCheck.response;

  const initialState = getTeacherPublicState(codeCheck.code);
  if (!initialState) {
    return jsonError("Class session not found", 404);
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const pushEvent = (payload: string): void => {
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
      };

      pushEvent(
        JSON.stringify({
          type: "session_update",
          teacherState: initialState,
          serverTimestamp: Date.now(),
        })
      );

      unsubscribe = subscribeToSession(codeCheck.code, pushEvent);

      heartbeatTimer = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          if (heartbeatTimer) clearInterval(heartbeatTimer);
          if (unsubscribe) unsubscribe();
        }
      }, 20_000);

      request.signal.addEventListener("abort", () => {
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        if (unsubscribe) unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed.
        }
      });
    },
    cancel() {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (unsubscribe) unsubscribe();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
