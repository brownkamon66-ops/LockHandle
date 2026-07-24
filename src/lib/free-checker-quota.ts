import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { bootstrapDatabase } from "@/db/bootstrap";
import { db } from "@/db";
import { freeCheckerUsage } from "@/db/schema";
import { extractClientIp } from "@/lib/ip";

bootstrapDatabase();

export const FREE_CHECKER_LIMIT = 3;

const FINGERPRINT_HEADERS = [
  "x-fingerprint",
  "x-client-fingerprint",
  "x-device-fingerprint",
] as const;

export type FreeCheckerQuota = {
  allowed: boolean;
  remaining: number;
  used: number;
  limit: number;
  limitReached: boolean;
  bypassed: boolean;
  identityKey: string;
};

function sanitizeFingerprint(raw: string | null) {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9._:-]{8,128}$/.test(trimmed)) return "";
  return trimmed;
}

function readOptionalFingerprint(request: NextRequest | Request) {
  for (const header of FINGERPRINT_HEADERS) {
    const value = sanitizeFingerprint(request.headers.get(header));
    if (value) return value;
  }
  return "";
}

/** Durable identity: client IP, plus optional fingerprint header when present. */
export function buildFreeCheckerIdentityKey(request: NextRequest | Request) {
  const { ip } = extractClientIp(request.headers);
  const normalizedIp = ip || "unknown";
  const fingerprint = readOptionalFingerprint(request);
  if (fingerprint) {
    return `ip:${normalizedIp}|fp:${fingerprint}`;
  }
  return `ip:${normalizedIp}`;
}

function toQuota(
  identityKey: string,
  used: number,
  options?: { bypassed?: boolean; allowed?: boolean },
): FreeCheckerQuota {
  if (options?.bypassed) {
    return {
      allowed: true,
      remaining: FREE_CHECKER_LIMIT,
      used: 0,
      limit: FREE_CHECKER_LIMIT,
      limitReached: false,
      bypassed: true,
      identityKey,
    };
  }
  const cappedUsed = Math.max(0, Math.min(used, FREE_CHECKER_LIMIT));
  const remaining = Math.max(0, FREE_CHECKER_LIMIT - cappedUsed);
  const limitReached = remaining <= 0;
  return {
    // Callers can override allowed (e.g. after consuming the final free check).
    allowed: options?.allowed ?? remaining > 0,
    remaining,
    used: cappedUsed,
    limit: FREE_CHECKER_LIMIT,
    limitReached,
    bypassed: false,
    identityKey,
  };
}

export function peekFreeCheckerQuota(identityKey: string): FreeCheckerQuota {
  const row = db
    .select()
    .from(freeCheckerUsage)
    .where(eq(freeCheckerUsage.identityKey, identityKey))
    .get();
  return toQuota(identityKey, row?.checkCount ?? 0);
}

/**
 * Atomically consume one free check when under the limit.
 * Returns allowed=false when already exhausted (no increment).
 * The final (3rd) successful consume returns allowed=true with remaining=0.
 */
export function consumeFreeCheckerQuota(identityKey: string): FreeCheckerQuota {
  const now = new Date();
  const existing = db
    .select()
    .from(freeCheckerUsage)
    .where(eq(freeCheckerUsage.identityKey, identityKey))
    .get();

  if (!existing) {
    db.insert(freeCheckerUsage)
      .values({
        identityKey,
        checkCount: 1,
        firstCheckAt: now,
        lastCheckAt: now,
      })
      .run();
    return toQuota(identityKey, 1, { allowed: true });
  }

  if (existing.checkCount >= FREE_CHECKER_LIMIT) {
    return toQuota(identityKey, existing.checkCount, { allowed: false });
  }

  const nextCount = existing.checkCount + 1;
  db.update(freeCheckerUsage)
    .set({
      checkCount: nextCount,
      lastCheckAt: now,
    })
    .where(eq(freeCheckerUsage.identityKey, identityKey))
    .run();

  return toQuota(identityKey, nextCount, { allowed: true });
}

export function bypassedFreeCheckerQuota(identityKey: string): FreeCheckerQuota {
  return toQuota(identityKey, 0, { bypassed: true });
}
