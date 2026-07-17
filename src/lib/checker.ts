export type CheckerStatus = "available" | "taken";
export type CheckerPlatform = "roblox" | "discord";

export type CheckerLookupResult = {
  username: string;
  platform: CheckerPlatform;
  status: CheckerStatus;
  latencyMs: number;
  checkedAt: string;
};

const ROBLOX_USERNAME_PATTERN = /^[a-z0-9_]+$/i;
const DISCORD_USERNAME_PATTERN = /^(?!.*\.\.)[a-z0-9._]+$/;

const ROBLOX_USERNAME_MIN_LENGTH = 3;
const ROBLOX_USERNAME_MAX_LENGTH = 20;
const DISCORD_USERNAME_MIN_LENGTH = 2;
const DISCORD_USERNAME_MAX_LENGTH = 32;

function normalizeUsername(raw: string) {
  return raw.trim().toLowerCase();
}

function validateRobloxUsername(username: string) {
  if (!username) {
    throw new Error("Username is required.");
  }
  if (
    username.length < ROBLOX_USERNAME_MIN_LENGTH ||
    username.length > ROBLOX_USERNAME_MAX_LENGTH
  ) {
    throw new Error("Username length must be between 3 and 20 characters.");
  }
  if (!ROBLOX_USERNAME_PATTERN.test(username)) {
    throw new Error("Username contains invalid characters.");
  }
}

function validateDiscordUsername(username: string) {
  if (!username) {
    throw new Error("Username is required.");
  }
  if (
    username.length < DISCORD_USERNAME_MIN_LENGTH ||
    username.length > DISCORD_USERNAME_MAX_LENGTH
  ) {
    throw new Error("Discord usernames must be between 2 and 32 characters.");
  }
  if (!DISCORD_USERNAME_PATTERN.test(username)) {
    throw new Error("Discord usernames can only use lowercase letters, numbers, '.', and '_'.");
  }
  if (username.startsWith(".") || username.endsWith(".")) {
    throw new Error("Discord usernames cannot start or end with '.'.");
  }
}

function validateUsername(username: string, platform: CheckerPlatform) {
  if (platform === "discord") {
    validateDiscordUsername(username);
    return;
  }
  validateRobloxUsername(username);
}

export async function runCheckerLookup(
  rawUsername: string,
  platform: CheckerPlatform = "roblox",
): Promise<CheckerLookupResult> {
  const username = normalizeUsername(rawUsername);
  validateUsername(username, platform);

  const hashSeed = `${platform}:${username}`;
  const hash = [...hashSeed].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const latencyMs = 140 + (hash % 380);

  await new Promise((resolve) => setTimeout(resolve, latencyMs));

  return {
    username,
    platform,
    status: hash % 5 === 0 ? "available" : "taken",
    latencyMs,
    checkedAt: new Date().toISOString(),
  };
}
