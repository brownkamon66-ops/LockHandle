/** Client helpers for free-checker UX; server enforces the real quota. */

export const FREE_CHECKER_LIMIT = 3;
export const FREE_CHECKER_STORAGE_KEY = "lockhandle:free-checker-checks";

export function getFreeCheckerCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(FREE_CHECKER_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(parsed, FREE_CHECKER_LIMIT);
  } catch {
    return 0;
  }
}

/** Persist used count from server `remaining` / `used` for optimistic UI. */
export function syncFreeCheckerCountFromServer(input: {
  remaining?: number;
  used?: number;
  limitReached?: boolean;
  bypassed?: boolean;
}) {
  if (typeof window === "undefined") return getFreeCheckerCount();
  if (input.bypassed) {
    try {
      window.localStorage.removeItem(FREE_CHECKER_STORAGE_KEY);
    } catch {
      // ignore
    }
    return 0;
  }

  let used = 0;
  if (typeof input.used === "number" && Number.isFinite(input.used)) {
    used = Math.max(0, Math.min(FREE_CHECKER_LIMIT, Math.floor(input.used)));
  } else if (typeof input.remaining === "number" && Number.isFinite(input.remaining)) {
    used = Math.max(
      0,
      Math.min(FREE_CHECKER_LIMIT, FREE_CHECKER_LIMIT - Math.floor(input.remaining)),
    );
  } else if (input.limitReached) {
    used = FREE_CHECKER_LIMIT;
  }

  try {
    window.localStorage.setItem(FREE_CHECKER_STORAGE_KEY, String(used));
  } catch {
    // private mode / quota
  }
  return used;
}

export function isFreeCheckerLimitReached(count = getFreeCheckerCount()): boolean {
  return count >= FREE_CHECKER_LIMIT;
}
