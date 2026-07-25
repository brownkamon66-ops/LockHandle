/**
 * Roblox username availability.
 * - Primary: auth.roblox.com signup validate (claimability)
 * - Fallback: users.roblox.com lookup (uses ROBLOX_OPEN_CLOUD_API_KEY as x-api-key when set)
 */

import { getRobloxOpenCloudApiKey } from "@/lib/platform-keys";

const USERS_BY_USERNAME_URL = "https://users.roblox.com/v1/usernames/users";
const USERNAME_VALIDATE_URL = "https://auth.roblox.com/v1/usernames/validate";
const CSRF_BOOTSTRAP_URL = "https://auth.roblox.com/v2/login";

/** Signup validation birthday; Roblox requires a birthday field on this endpoint. */
const VALIDATE_BIRTHDAY = "2000-01-01T00:00:00.000Z";

const ROBLOX_RATE_LIMIT_USER_MESSAGE =
  "Roblox is rate limiting — try again in a moment";

const MAX_429_RETRIES = 2;
const DEFAULT_RETRY_MS = 1000;
const MAX_RETRY_WAIT_MS = 5000;

type UsersByUsernameResponse = {
  data?: Array<{
    requestedUsername?: string;
    id?: number;
    name?: string;
  }>;
};

type ValidateUsernameResponse = {
  code?: number;
  message?: string;
};

type CsrfCache = {
  token: string;
  fetchedAt: number;
};

const CSRF_TTL_MS = 25 * 60 * 1000;

export class RobloxRateLimitError extends Error {
  readonly retryAfterMs: number;

  constructor(retryAfterMs = DEFAULT_RETRY_MS) {
    super(ROBLOX_RATE_LIMIT_USER_MESSAGE);
    this.name = "RobloxRateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseRetryAfterMs(response: Response): number {
  const header = response.headers.get("retry-after");
  if (header) {
    const asNumber = Number(header);
    if (Number.isFinite(asNumber) && asNumber >= 0) {
      return Math.min(MAX_RETRY_WAIT_MS, Math.max(0, asNumber * 1000));
    }
  }
  return DEFAULT_RETRY_MS;
}

async function fetchRobloxWith429Retry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  let lastRetryAfterMs = DEFAULT_RETRY_MS;

  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt += 1) {
    const response = await fetch(url, init);
    if (response.status !== 429) {
      return response;
    }

    lastRetryAfterMs = parseRetryAfterMs(response);
    // Drain body so the connection can be reused.
    await response.text().catch(() => undefined);

    if (attempt >= MAX_429_RETRIES) {
      break;
    }

    await sleep(lastRetryAfterMs || DEFAULT_RETRY_MS);
  }

  throw new RobloxRateLimitError(lastRetryAfterMs);
}

function getCsrfCacheStore() {
  const globalWithCache = globalThis as typeof globalThis & {
    __robloxCsrfCache?: CsrfCache | null;
  };
  return globalWithCache;
}

async function fetchCsrfToken(): Promise<string> {
  const store = getCsrfCacheStore();
  const cached = store.__robloxCsrfCache;
  if (cached && Date.now() - cached.fetchedAt < CSRF_TTL_MS) {
    return cached.token;
  }

  const response = await fetchRobloxWith429Retry(CSRF_BOOTSTRAP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: "{}",
    cache: "no-store",
  });

  const token = response.headers.get("x-csrf-token");
  if (!token) {
    throw new Error("Unable to obtain Roblox CSRF token for username validation.");
  }

  store.__robloxCsrfCache = { token, fetchedAt: Date.now() };
  return token;
}

function invalidateCsrfToken() {
  getCsrfCacheStore().__robloxCsrfCache = null;
}

/**
 * Official signup username validation.
 * code 0 = claimable; any other code = not claimable (taken / blocked / invalid).
 */
async function validateViaAuthApi(username: string): Promise<"available" | "taken"> {
  let csrf = await fetchCsrfToken();

  const attempt = async (token: string) =>
    fetchRobloxWith429Retry(USERNAME_VALIDATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-CSRF-TOKEN": token,
      },
      body: JSON.stringify({
        username,
        context: "Signup",
        birthday: VALIDATE_BIRTHDAY,
      }),
      cache: "no-store",
    });

  let response = await attempt(csrf);

  // Stale CSRF → refresh once and retry.
  if (response.status === 403) {
    invalidateCsrfToken();
    csrf = await fetchCsrfToken();
    response = await attempt(csrf);
  }

  if (!response.ok) {
    throw new Error(`Roblox username validate failed (${response.status}).`);
  }

  const payload = (await response.json()) as ValidateUsernameResponse;
  return payload.code === 0 ? "available" : "taken";
}

/**
 * User lookup fallback: registered usernames resolve to a user id.
 * Empty data means no matching account (treat as available).
 */
async function lookupViaUsersApi(username: string): Promise<"available" | "taken"> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const openCloudKey = getRobloxOpenCloudApiKey();
  if (openCloudKey) {
    headers["x-api-key"] = openCloudKey;
  }

  const response = await fetchRobloxWith429Retry(USERS_BY_USERNAME_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      usernames: [username],
      excludeBannedUsers: false,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Roblox user lookup failed (${response.status}).`);
  }

  const payload = (await response.json()) as UsersByUsernameResponse;
  const hits = payload.data ?? [];
  const normalized = username.toLowerCase();
  const match = hits.some((entry) => {
    const requested = entry.requestedUsername?.toLowerCase();
    const name = entry.name?.toLowerCase();
    return requested === normalized || name === normalized;
  });

  return match ? "taken" : "available";
}

export async function checkRobloxUsernameAvailability(
  username: string,
): Promise<"available" | "taken"> {
  try {
    return await validateViaAuthApi(username);
  } catch (error) {
    if (error instanceof RobloxRateLimitError) {
      throw error;
    }
    // Prefer validate (claimability); fall back to public user lookup if CSRF/auth API fails.
    return lookupViaUsersApi(username);
  }
}
