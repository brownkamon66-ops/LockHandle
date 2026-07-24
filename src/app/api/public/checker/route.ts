import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { bootstrapDatabase } from "@/db/bootstrap";
import { runCheckerLookup } from "@/lib/checker";
import { DiscordRateLimitError } from "@/lib/discord-username";
import { RobloxRateLimitError } from "@/lib/roblox-username";
import {
  buildFreeCheckerIdentityKey,
  bypassedFreeCheckerQuota,
  consumeFreeCheckerQuota,
  peekFreeCheckerQuota,
  type FreeCheckerQuota,
} from "@/lib/free-checker-quota";

bootstrapDatabase();

type RateEntry = { count: number; resetAt: number };

const RATE_LIMIT_WINDOW_MS = Number(
  process.env.PUBLIC_CHECKER_RATE_LIMIT_WINDOW_MS ?? 60_000,
);
const RATE_LIMIT_MAX_REQUESTS = Number(
  process.env.PUBLIC_CHECKER_RATE_LIMIT_MAX ?? 20,
);

const SECURITY_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
};

function getRateStore() {
  const globalWithStore = globalThis as typeof globalThis & {
    __publicCheckerRateStore?: Map<string, RateEntry>;
  };
  if (!globalWithStore.__publicCheckerRateStore) {
    globalWithStore.__publicCheckerRateStore = new Map<string, RateEntry>();
  }
  return globalWithStore.__publicCheckerRateStore;
}

function getClientIp(request: NextRequest) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const candidate = forwardedFor?.split(",")[0]?.trim() || realIp || "";
  return candidate.replace("::ffff:", "") || "unknown";
}

function checkRateLimit(rateKey: string) {
  const store = getRateStore();
  const now = Date.now();
  const current = store.get(rateKey);
  if (!current || now > current.resetAt) {
    store.set(rateKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return {
      allowed: true,
      remaining: RATE_LIMIT_MAX_REQUESTS - 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    };
  }
  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0, resetAt: current.resetAt };
  }
  current.count += 1;
  store.set(rateKey, current);
  return {
    allowed: true,
    remaining: RATE_LIMIT_MAX_REQUESTS - current.count,
    resetAt: current.resetAt,
  };
}

function withSecurity(response: NextResponse) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

function withRateLimitHeaders(
  response: NextResponse,
  rateResult: { remaining: number; resetAt: number },
) {
  const secured = withSecurity(response);
  secured.headers.set("X-RateLimit-Limit", String(RATE_LIMIT_MAX_REQUESTS));
  secured.headers.set(
    "X-RateLimit-Remaining",
    String(Math.max(rateResult.remaining, 0)),
  );
  secured.headers.set(
    "X-RateLimit-Reset",
    String(Math.floor(rateResult.resetAt / 1000)),
  );
  return secured;
}

function freeQuotaFields(quota: FreeCheckerQuota) {
  return {
    remaining: quota.remaining,
    used: quota.used,
    limit: quota.limit,
    limitReached: quota.limitReached,
    bypassed: quota.bypassed,
  };
}

async function resolveFreeQuotaGate(request: NextRequest, consume: boolean) {
  const identityKey = buildFreeCheckerIdentityKey(request);

  // Signed-in users bypass the free-3 gate. Checker API keys are NOT accepted
  // here — use /api/checker for server-to-server auth so keys never transit
  // the public freemium endpoint.
  const session = await auth();
  if (session?.user?.id) {
    return { quota: bypassedFreeCheckerQuota(identityKey) };
  }

  const quota = consume
    ? consumeFreeCheckerQuota(identityKey)
    : peekFreeCheckerQuota(identityKey);

  if (quota.limitReached && !quota.allowed) {
    return {
      quota,
      error: withSecurity(
        NextResponse.json(
          {
            error:
              "You've used your 3 free checks. Create an account or sign in to continue.",
            ...freeQuotaFields(quota),
          },
          { status: 429 },
        ),
      ),
    };
  }

  return { quota };
}

/**
 * Unauthenticated free-checker endpoint (Roblox only).
 * Enforces a durable 3-check free limit in SQLite (IP + optional fingerprint).
 * Signed-in sessions bypass the free gate. CHECKER_API_KEY is not accepted here
 * (use /api/checker for API-key auth).
 * Does not consume panel credits — signed-in bulk checks use /api/checker.
 */
export async function GET(request: NextRequest) {
  const rateResult = checkRateLimit(`peek:${getClientIp(request)}`);
  if (!rateResult.allowed) {
    return withRateLimitHeaders(
      NextResponse.json(
        { error: "Rate limit exceeded. Please retry later." },
        { status: 429 },
      ),
      rateResult,
    );
  }

  const gate = await resolveFreeQuotaGate(request, false);
  return withRateLimitHeaders(
    NextResponse.json({
      service: "lockhandle-public-checker",
      ...freeQuotaFields(gate.quota),
    }),
    rateResult,
  );
}

export async function POST(request: NextRequest) {
  const rateResult = checkRateLimit(getClientIp(request));
  if (!rateResult.allowed) {
    return withRateLimitHeaders(
      NextResponse.json(
        { error: "Rate limit exceeded. Please retry later." },
        { status: 429 },
      ),
      rateResult,
    );
  }

  // Peek first so invalid bodies don't burn a free check.
  const peekGate = await resolveFreeQuotaGate(request, false);
  if (peekGate.error) {
    return withRateLimitHeaders(peekGate.error, rateResult);
  }

  let username = "";
  try {
    const body = (await request.json()) as { username?: unknown };
    username = typeof body.username === "string" ? body.username.trim() : "";
  } catch {
    return withRateLimitHeaders(
      NextResponse.json(
        {
          error: "Invalid request body.",
          ...freeQuotaFields(peekGate.quota),
        },
        { status: 400 },
      ),
      rateResult,
    );
  }

  if (!username) {
    return withRateLimitHeaders(
      NextResponse.json(
        {
          error: "Body must include a non-empty username.",
          ...freeQuotaFields(peekGate.quota),
        },
        { status: 400 },
      ),
      rateResult,
    );
  }

  const gate = peekGate.quota.bypassed
    ? peekGate
    : await resolveFreeQuotaGate(request, true);
  if (gate.error) {
    return withRateLimitHeaders(gate.error, rateResult);
  }

  try {
    const result = await runCheckerLookup(username, "roblox");
    return withRateLimitHeaders(
      NextResponse.json({
        ...result,
        ...freeQuotaFields(gate.quota),
      }),
      rateResult,
    );
  } catch (error) {
    if (
      error instanceof DiscordRateLimitError ||
      error instanceof RobloxRateLimitError
    ) {
      return withRateLimitHeaders(
        NextResponse.json(
          {
            error: error.message,
            ...freeQuotaFields(gate.quota),
          },
          { status: 429 },
        ),
        rateResult,
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to run checker lookup.";
    const status =
      message.includes("required") ||
      message.includes("invalid") ||
      message.includes("must")
        ? 400
        : 502;
    return withRateLimitHeaders(
      NextResponse.json(
        { error: message, ...freeQuotaFields(gate.quota) },
        { status },
      ),
      rateResult,
    );
  }
}
