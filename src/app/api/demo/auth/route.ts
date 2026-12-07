import { NextResponse } from "next/server";
import { jsonError, parseValidatedBody } from "@/lib/api-helpers";
import {
  buildClearDemoCookieHeader,
  buildDemoCookieHeader,
  createDemoSessionToken,
  DEMO_COOKIE_NAME,
  extractClientIp,
  getRateLimiters,
  isDemoAuthConfigured,
  parseCookieValue,
  verifyDemoAdminPassword,
  verifyDemoSessionToken,
} from "@/lib/auth";
import { DemoAuthSchema } from "@/lib/validators";

const UNAUTHORIZED_MSG = "Unable to access — Only for authorized people.";

export async function GET(request: Request): Promise<NextResponse> {
  const token = parseCookieValue(request.headers.get("cookie"), DEMO_COOKIE_NAME);
  const authenticated = verifyDemoSessionToken(token);
  return NextResponse.json(
    {
      authenticated,
      configured: isDemoAuthConfigured(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  const ip = extractClientIp(request);
  const limiter = getRateLimiters().auth;
  const check = limiter.check(`demo-auth:${ip}`);
  if (!check.allowed) {
    return jsonError(
      `Too many authentication attempts. Try again in ${check.retryAfterSec}s.`,
      429,
      { "Retry-After": String(check.retryAfterSec) }
    );
  }

  const parsed = await parseValidatedBody(request, DemoAuthSchema);
  if (!parsed.ok) {
    return jsonError(UNAUTHORIZED_MSG, 401);
  }

  // Fail closed when DEMO_ADMIN_PASSWORD is unset or password does not match.
  if (!isDemoAuthConfigured() || !verifyDemoAdminPassword(parsed.data.password)) {
    return jsonError(UNAUTHORIZED_MSG, 401);
  }

  limiter.reset(`demo-auth:${ip}`);
  const token = createDemoSessionToken();

  return NextResponse.json(
    { authenticated: true },
    {
      status: 200,
      headers: {
        "Set-Cookie": buildDemoCookieHeader(token),
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function DELETE(): Promise<NextResponse> {
  return NextResponse.json(
    { authenticated: false },
    {
      status: 200,
      headers: {
        "Set-Cookie": buildClearDemoCookieHeader(),
        "Cache-Control": "no-store",
      },
    }
  );
}
