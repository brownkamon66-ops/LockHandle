/**
 * Platform developer credentials (Roblox Open Cloud / Discord bot).
 * Never return raw secret values from these helpers.
 */

function trimEnv(name: string) {
  return process.env[name]?.trim() ?? "";
}

export function getRobloxOpenCloudApiKey() {
  return trimEnv("ROBLOX_OPEN_CLOUD_API_KEY");
}

export function isRobloxOpenCloudConfigured() {
  return getRobloxOpenCloudApiKey().length > 0;
}

export function getDiscordBotToken() {
  return trimEnv("DISCORD_BOT_TOKEN");
}

export function isDiscordBotConfigured() {
  return getDiscordBotToken().length > 0;
}

export function getLockHandleCheckerApiKeyConfigured() {
  const key = trimEnv("CHECKER_API_KEY");
  return Boolean(key) && key !== "change-this-to-a-long-random-secret";
}

export type PlatformKeyStatus = {
  robloxOpenCloud: {
    configured: boolean;
    /** Sent as x-api-key on Roblox users lookup when set. */
    usedFor: "users.roblox.com lookup (Open Cloud)";
  };
  discordBot: {
    configured: boolean;
    /**
     * Discord has no official public "username available?" bot API.
     * Bot token is for verified Discord connectivity / future official features.
     * Username availability still uses Discord's unique-username endpoints.
     */
    usedFor: "Discord API identity check (Bot); username checks remain unique-username API";
  };
  lockhandleChecker: {
    configured: boolean;
    usedFor: "LockHandle /api/checker auth (your product key)";
  };
};

export function getPlatformKeyStatus(): PlatformKeyStatus {
  return {
    robloxOpenCloud: {
      configured: isRobloxOpenCloudConfigured(),
      usedFor: "users.roblox.com lookup (Open Cloud)",
    },
    discordBot: {
      configured: isDiscordBotConfigured(),
      usedFor:
        "Discord API identity check (Bot); username checks remain unique-username API",
    },
    lockhandleChecker: {
      configured: getLockHandleCheckerApiKeyConfigured(),
      usedFor: "LockHandle /api/checker auth (your product key)",
    },
  };
}

/** Lightweight Discord bot token validation (does not expose the token). */
export async function probeDiscordBotToken(): Promise<{
  ok: boolean;
  username?: string;
  error?: string;
}> {
  const token = getDiscordBotToken();
  if (!token) {
    return { ok: false, error: "DISCORD_BOT_TOKEN not set" };
  }

  try {
    const response = await fetch("https://discord.com/api/v10/users/@me", {
      headers: {
        Authorization: `Bot ${token}`,
        "User-Agent": "LockHandle (platform-key-probe)",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Discord returned ${response.status}`,
      };
    }

    const data = (await response.json()) as { username?: string };
    return { ok: true, username: data.username };
  } catch {
    return { ok: false, error: "Could not reach Discord API" };
  }
}
