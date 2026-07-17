import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { foundUsernames, usageEvents, users } from "@/db/schema";
import { runCheckerLookup } from "@/lib/checker";
import type { CheckerPlatform } from "@/lib/checker";
import { hasPanelSession, isPanelAccessConfigured } from "@/lib/panel-auth";

bootstrapDatabase();

type RateEntry = { count: number; resetAt: number };

const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

const RATE_LIMIT_WINDOW_MS = Number(process.env.CHECKER_RATE_LIMIT_WINDOW_MS ?? 60_000);
const RATE_LIMIT_MAX_REQUESTS = Number(process.env.CHECKER_RATE_LIMIT_MAX ?? 120);

const SECURITY_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Checker-Api-Key",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
};

const ALLOWED_ORIGINS = new Set(
  (process.env.CHECKER_ALLOWED_ORIGINS ?? DEFAULT_ALLOWED_ORIGINS.join(","))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

function getRateStore() {
  const globalWithStore = globalThis as typeof globalThis & {
    __checkerRateStore?: Map<string, RateEntry>;
  };
  if (!globalWithStore.__checkerRateStore) {
    globalWithStore.__checkerRateStore = new Map<string, RateEntry>();
  }
  return globalWithStore.__checkerRateStore;
}

function getClientIp(request: NextRequest) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const candidate = forwardedFor?.split(",")[0]?.trim() || realIp || "";
  return candidate.replace("::ffff:", "");
}

function getProvidedApiKey(request: NextRequest) {
  const direct = request.headers.get("x-checker-api-key")?.trim();
  if (direct) return direct;
  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) return "";
  return authHeader.slice(7).trim();
}

function hasValidApiKey(request: NextRequest) {
  const expected = process.env.CHECKER_API_KEY?.trim() ?? "";
  const provided = getProvidedApiKey(request);
  if (!expected || !provided) return false;
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, providedBuffer);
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

function withSecurity(request: NextRequest, response: NextResponse) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  const origin = request.headers.get("origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
  }
  return response;
}

function parseUsername(raw: unknown) {
  if (typeof raw !== "string") return "";
  return raw.trim();
}

function parsePlatform(raw: unknown): CheckerPlatform | null {
  if (raw === undefined || raw === null || raw === "") return "roblox";
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "roblox" || normalized === "discord") return normalized;
  return null;
}

function createError(
  request: NextRequest,
  status: number,
  error: string,
  details?: Record<string, unknown>,
) {
  return withSecurity(request, NextResponse.json({ error, ...details }, { status }));
}

function withRateLimitHeaders(
  request: NextRequest,
  response: NextResponse,
  rateResult: { remaining: number; resetAt: number },
) {
  const secured = withSecurity(request, response);
  secured.headers.set("X-RateLimit-Limit", String(RATE_LIMIT_MAX_REQUESTS));
  secured.headers.set("X-RateLimit-Remaining", String(Math.max(rateResult.remaining, 0)));
  secured.headers.set("X-RateLimit-Reset", String(Math.floor(rateResult.resetAt / 1000)));
  return secured;
}

async function resolveActor(request: NextRequest) {
  if (hasPanelSession(request)) {
    return {
      userId: null as string | null,
      role: "admin" as const,
      status: "active" as const,
      credits: 999999,
      unlimited: true,
    };
  }

  if (hasValidApiKey(request)) {
    return {
      userId: null as string | null,
      role: "admin" as const,
      status: "active" as const,
      credits: 999999,
      unlimited: true,
    };
  }

  const session = await auth();
  if (!session?.user?.id) return null;

  const dbUser = db.select().from(users).where(eq(users.id, session.user.id)).get();
  if (!dbUser) return null;

  return {
    userId: dbUser.id,
    role: dbUser.role,
    status: dbUser.status,
    credits: dbUser.credits,
    unlimited: dbUser.role === "admin",
  };
}

async function enforceLookupGuards(request: NextRequest) {
  const actor = await resolveActor(request);
  if (!actor) {
    return {
      error: createError(request, 401, "Sign in required to use the checker."),
    };
  }

  if (actor.status === "banned" || actor.status === "suspended") {
    return {
      error: createError(request, 403, "Your account is not allowed to use the checker."),
    };
  }

  if (!actor.unlimited && actor.credits <= 0) {
    return {
      error: createError(request, 402, "Out of credits. Ask an admin to top you up."),
    };
  }

  const rateKey = actor.userId || getClientIp(request) || "unknown-client";
  const rateResult = checkRateLimit(rateKey);
  if (!rateResult.allowed) {
    return {
      error: withRateLimitHeaders(
        request,
        NextResponse.json(
          { error: "Rate limit exceeded. Please retry later." },
          { status: 429 },
        ),
        rateResult,
      ),
    };
  }

  return { actor, rateResult };
}

function recordLookup(input: {
  userId: string | null;
  platform: CheckerPlatform;
  username: string;
  status: "available" | "taken";
  latencyMs: number;
  unlimited: boolean;
}) {
  db.insert(usageEvents)
    .values({
      userId: input.userId,
      platform: input.platform,
      username: input.username,
      status: input.status,
      latencyMs: input.latencyMs,
    })
    .run();

  if (input.userId) {
    if (input.unlimited) {
      db.update(users)
        .set({ lastActiveAt: new Date() })
        .where(eq(users.id, input.userId))
        .run();
    } else {
      db.update(users)
        .set({
          lastActiveAt: new Date(),
          credits: sql`MAX(${users.credits} - 1, 0)`,
        })
        .where(eq(users.id, input.userId))
        .run();
    }

    if (input.status === "available") {
      const existing = db
        .select()
        .from(foundUsernames)
        .where(eq(foundUsernames.userId, input.userId))
        .all()
        .find(
          (entry) =>
            entry.name === input.username && entry.platform === input.platform,
        );

      if (!existing) {
        db.insert(foundUsernames)
          .values({
            userId: input.userId,
            name: input.username,
            platform: input.platform,
            foundAt: new Date().toLocaleString(),
          })
          .run();
      }
    }
  }
}

export function OPTIONS(request: NextRequest) {
  return withSecurity(request, new NextResponse(null, { status: 204 }));
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const username = parseUsername(searchParams.get("username"));
  const platform = parsePlatform(searchParams.get("platform"));

  if (!username) {
    const guard = await enforceLookupGuards(request);
    if (guard.error) return guard.error;

    return withSecurity(
      request,
      NextResponse.json({
        service: "lockhandle-checker",
        status: "ready",
        message:
          "LockHandle checker API is online. Add ?username=<name> or send POST JSON to run a lookup.",
        security: {
          panelAccess: isPanelAccessConfigured()
            ? "Sign in, use panel password, or CHECKER_API_KEY."
            : "Sign in or use CHECKER_API_KEY.",
          rateLimit: `${RATE_LIMIT_MAX_REQUESTS} requests per ${Math.round(
            RATE_LIMIT_WINDOW_MS / 1000,
          )}s window per client.`,
        },
        usage: {
          get: "/api/checker?username=exampleName&platform=roblox",
          post: {
            url: "/api/checker",
            body: { username: "exampleName", platform: "roblox" },
          },
        },
        supportedPlatforms: ["roblox", "discord"],
      }),
    );
  }

  if (!platform) {
    return createError(
      request,
      400,
      "Invalid platform. Supported values are 'roblox' and 'discord'.",
    );
  }

  const guard = await enforceLookupGuards(request);
  if (guard.error) return guard.error;

  try {
    const result = await runCheckerLookup(username, platform);
    recordLookup({
      userId: guard.actor.userId,
      platform: result.platform,
      username: result.username,
      status: result.status,
      latencyMs: result.latencyMs,
      unlimited: guard.actor.unlimited,
    });
    return withRateLimitHeaders(request, NextResponse.json(result), guard.rateResult);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to run checker lookup.";
    return createError(request, 400, message);
  }
}

export async function POST(request: NextRequest) {
  const guard = await enforceLookupGuards(request);
  if (guard.error) return guard.error;

  try {
    const body = (await request.json()) as { username?: unknown; platform?: unknown };
    const username = parseUsername(body.username);
    const platform = parsePlatform(body.platform);

    if (!username) {
      return withRateLimitHeaders(
        request,
        NextResponse.json(
          { error: "Body must include a non-empty username." },
          { status: 400 },
        ),
        guard.rateResult,
      );
    }

    if (!platform) {
      return withRateLimitHeaders(
        request,
        NextResponse.json(
          { error: "Invalid platform. Supported values are 'roblox' and 'discord'." },
          { status: 400 },
        ),
        guard.rateResult,
      );
    }

    const result = await runCheckerLookup(username, platform);
    recordLookup({
      userId: guard.actor.userId,
      platform: result.platform,
      username: result.username,
      status: result.status,
      latencyMs: result.latencyMs,
      unlimited: guard.actor.unlimited,
    });
    return withRateLimitHeaders(request, NextResponse.json(result), guard.rateResult);
  } catch {
    return withRateLimitHeaders(
      request,
      NextResponse.json({ error: "Invalid request body." }, { status: 400 }),
      guard.rateResult,
    );
  }
}
