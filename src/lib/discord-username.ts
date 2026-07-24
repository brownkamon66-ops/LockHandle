/** Cookie-less Discord unique-username availability via public Discord APIs. */

const USERNAME_ATTEMPT_URL =
  "https://discord.com/api/v9/unique-username/username-attempt-unauthed";
const USERNAME_SUGGESTIONS_URL =
  "https://discord.com/api/v9/unique-username/username-suggestions-unauthed";

const DISCORD_CLIENT_HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
} as const;

const DISCORD_RATE_LIMIT_USER_MESSAGE =
  "Discord is rate limiting — try again in a moment";

const MAX_429_RETRIES = 2;
const DEFAULT_RETRY_MS = 1000;
const MAX_RETRY_WAIT_MS = 5000;

type UsernameAttemptResponse = {
  taken?: boolean | null;
};

type UsernameSuggestionsResponse = {
  username?: string;
};

type DiscordApiErrorBody = {
  message?: string;
  code?: number;
  retry_after?: number;
  errors?: {
    username?: {
      _errors?: Array<{ code?: string; message?: string }>;
    };
  };
};

export class DiscordRateLimitError extends Error {
  readonly retryAfterMs: number;

  constructor(retryAfterMs = DEFAULT_RETRY_MS) {
    super(DISCORD_RATE_LIMIT_USER_MESSAGE);
    this.name = "DiscordRateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseRetryAfterMs(
  response: Response,
  body: DiscordApiErrorBody | null,
): number {
  const header = response.headers.get("retry-after");
  if (header) {
    const asNumber = Number(header);
    if (Number.isFinite(asNumber) && asNumber >= 0) {
      // Header is seconds (may be fractional).
      return Math.min(MAX_RETRY_WAIT_MS, Math.max(0, asNumber * 1000));
    }
  }

  const retryAfter = body?.retry_after;
  if (typeof retryAfter === "number" && Number.isFinite(retryAfter) && retryAfter >= 0) {
    // Discord body retry_after is usually seconds (float); treat large values as ms.
    const ms = retryAfter > 100 ? retryAfter : retryAfter * 1000;
    return Math.min(MAX_RETRY_WAIT_MS, Math.max(0, ms));
  }

  return DEFAULT_RETRY_MS;
}

async function readErrorBody(response: Response): Promise<DiscordApiErrorBody | null> {
  return (await response.json().catch(() => null)) as DiscordApiErrorBody | null;
}

async function fetchDiscordWith429Retry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  let lastRetryAfterMs = DEFAULT_RETRY_MS;

  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt += 1) {
    const response = await fetch(url, init);
    if (response.status !== 429) {
      return response;
    }

    const body = await readErrorBody(response);
    lastRetryAfterMs = parseRetryAfterMs(response, body);

    if (attempt >= MAX_429_RETRIES) {
      break;
    }

    await sleep(lastRetryAfterMs || DEFAULT_RETRY_MS);
  }

  throw new DiscordRateLimitError(lastRetryAfterMs);
}

/**
 * Official signup-era unique username eligibility check (pomelo / @username).
 * `{ taken: false }` = claimable; `{ taken: true }` = already registered.
 * Discord also returns 400 Invalid Form Body for reserved / blocked names —
 * those are treated as not claimable (`taken`).
 */
async function checkViaAttemptApi(username: string): Promise<"available" | "taken"> {
  const response = await fetchDiscordWith429Retry(USERNAME_ATTEMPT_URL, {
    method: "POST",
    headers: DISCORD_CLIENT_HEADERS,
    body: JSON.stringify({ username }),
    cache: "no-store",
  });

  if (response.status === 400) {
    // Reserved words (e.g. contains "discord"), length, or format rejected by Discord.
    const payload = await readErrorBody(response);
    const formErrors = payload?.errors?.username?._errors ?? [];
    if (formErrors.length > 0 || payload?.code === 50035) {
      return "taken";
    }
    throw new Error(`Discord username attempt failed (400): ${payload?.message ?? "bad request"}`);
  }

  if (!response.ok) {
    throw new Error(`Discord username attempt failed (${response.status}).`);
  }

  const payload = (await response.json()) as UsernameAttemptResponse;
  if (typeof payload.taken !== "boolean") {
    throw new Error("Discord username attempt returned an unexpected payload.");
  }

  return payload.taken ? "taken" : "available";
}

/**
 * Fallback: Discord suggests an unused username from a display-name seed.
 * If the suggestion equals the requested handle (case-insensitive), treat as available;
 * otherwise Discord substituted an alternate → taken / not claimable as-is.
 */
async function checkViaSuggestionsApi(username: string): Promise<"available" | "taken"> {
  const url = new URL(USERNAME_SUGGESTIONS_URL);
  url.searchParams.set("global_name", username);

  const response = await fetchDiscordWith429Retry(url.toString(), {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": DISCORD_CLIENT_HEADERS["User-Agent"],
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Discord username suggestions failed (${response.status}).`);
  }

  const payload = (await response.json()) as UsernameSuggestionsResponse;
  const suggested = payload.username?.toLowerCase();
  if (!suggested) {
    throw new Error("Discord username suggestions returned an unexpected payload.");
  }

  return suggested === username.toLowerCase() ? "available" : "taken";
}

export async function checkDiscordUsernameAvailability(
  username: string,
): Promise<"available" | "taken"> {
  try {
    return await checkViaAttemptApi(username);
  } catch (error) {
    // Never treat rate limits as taken/available, and don't use suggestions as a substitute.
    if (error instanceof DiscordRateLimitError) {
      throw error;
    }
    // Prefer attempt (direct taken flag); fall back to suggestions if attempt fails otherwise.
    return checkViaSuggestionsApi(username);
  }
}
