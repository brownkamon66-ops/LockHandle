import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

const PLACEHOLDER_KEYS = new Set([
  "",
  "change-this-to-a-long-random-secret",
]);

function configuredCheckerApiKey() {
  return process.env.CHECKER_API_KEY?.trim() ?? "";
}

export function isCheckerApiKeyConfigured() {
  const key = configuredCheckerApiKey();
  return Boolean(key) && !PLACEHOLDER_KEYS.has(key);
}

export function extractCheckerApiKey(request: NextRequest | Request) {
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return (
    request.headers.get("x-checker-api-key")?.trim() ||
    request.headers.get("x-api-key")?.trim() ||
    ""
  );
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Returns true when the request presents the configured checker API key.
 *  Callers must not log Authorization / X-Checker-Api-Key / X-Api-Key headers. */
export function requestHasValidCheckerApiKey(request: NextRequest | Request) {
  if (!isCheckerApiKeyConfigured()) return false;
  const provided = extractCheckerApiKey(request);
  if (!provided) return false;
  return safeEqual(provided, configuredCheckerApiKey());
}
