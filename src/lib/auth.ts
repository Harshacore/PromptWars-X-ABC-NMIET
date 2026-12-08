import crypto from "node:crypto";

export const DEMO_COOKIE_NAME = "pulseclass_demo_admin";
const SESSION_TTL_SECONDS = 4 * 60 * 60; // 4 hours

declare global {
  var __pulseClassSigningSecret: string | undefined;
  var __pulseClassRateLimiters:
    | {
        auth: SlidingWindowRateLimiter;
        vote: SlidingWindowRateLimiter;
        createSession: SlidingWindowRateLimiter;
      }
    | undefined;
}

/**
 * Sliding-window rate limiter backed by a Map for O(1) key lookup
 * and bounded memory via periodic cleanup.
 */
export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  public check(key: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const cutoff = now - this.windowMs;
    const timestamps = this.hits.get(key) ?? [];
    const recent = timestamps.filter((t) => t > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1000, this.windowMs - (now - oldest));
      this.hits.set(key, recent);
      return {
        allowed: false,
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(now);
    this.hits.set(key, recent);

    if (this.hits.size > 2000) {
      this.prune(now);
    }

    return { allowed: true, retryAfterSec: 0 };
  }

  public reset(key: string): void {
    this.hits.delete(key);
  }

  private prune(now: number): void {
    const cutoff = now - this.windowMs;
    for (const [k, list] of this.hits.entries()) {
      const recent = list.filter((t) => t > cutoff);
      if (recent.length === 0) {
        this.hits.delete(k);
      } else {
        this.hits.set(k, recent);
      }
    }
  }
}

export function getRateLimiters(): {
  auth: SlidingWindowRateLimiter;
  vote: SlidingWindowRateLimiter;
  createSession: SlidingWindowRateLimiter;
} {
  if (!globalThis.__pulseClassRateLimiters) {
    globalThis.__pulseClassRateLimiters = {
      auth: new SlidingWindowRateLimiter(5, 60_000),
      vote: new SlidingWindowRateLimiter(45, 60_000),
      createSession: new SlidingWindowRateLimiter(15, 60_000),
    };
  }
  return globalThis.__pulseClassRateLimiters;
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SIGNING_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalThis.__pulseClassSigningSecret) {
    globalThis.__pulseClassSigningSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__pulseClassSigningSecret;
}

export function isDemoAuthConfigured(): boolean {
  const configured = process.env.DEMO_ADMIN_PASSWORD?.trim();
  return Boolean(configured && configured.length > 0);
}

/**
 * Verifies a candidate password against process.env.DEMO_ADMIN_PASSWORD
 * using SHA-256 salted digests and crypto.timingSafeEqual.
 * Fails closed when DEMO_ADMIN_PASSWORD is unset.
 */
export function verifyDemoAdminPassword(candidate: string): boolean {
  const expected = process.env.DEMO_ADMIN_PASSWORD;
  if (!expected || expected.trim().length === 0) {
    return false;
  }
  const salt = getSigningSecret();
  const candidateDigest = crypto
    .createHash("sha256")
    .update(`${salt}:${candidate}`)
    .digest();
  const expectedDigest = crypto
    .createHash("sha256")
    .update(`${salt}:${expected}`)
    .digest();

  return crypto.timingSafeEqual(candidateDigest, expectedDigest);
}

interface DemoTokenPayload {
  role: "demo_admin";
  iat: number;
  exp: number;
  nonce: string;
}

export function createDemoSessionToken(nowMs = Date.now()): string {
  const iat = Math.floor(nowMs / 1000);
  const payload: DemoTokenPayload = {
    role: "demo_admin",
    iat,
    exp: iat + SESSION_TTL_SECONDS,
    nonce: crypto.randomBytes(8).toString("hex"),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyDemoSessionToken(token: string | undefined | null, nowMs = Date.now()): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const encoded = parts[0];
  const providedSig = parts[1];
  if (!encoded || !providedSig) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const raw = Buffer.from(encoded, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as Partial<DemoTokenPayload>;
    const nowSec = Math.floor(nowMs / 1000);
    return (
      parsed.role === "demo_admin" &&
      typeof parsed.exp === "number" &&
      parsed.exp > nowSec
    );
  } catch {
    return false;
  }
}

export function buildDemoCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${DEMO_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secure}`;
}

export function buildClearDemoCookieHeader(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${DEMO_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

export function parseCookieValue(cookieHeader: string | null, cookieName: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === cookieName) {
      return pair.slice(idx + 1).trim();
    }
  }
  return null;
}
