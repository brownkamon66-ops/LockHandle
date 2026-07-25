import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/session";
import {
  getPlatformKeyStatus,
  probeDiscordBotToken,
} from "@/lib/platform-keys";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const probe = url.searchParams.get("probe") === "1";

  const status = getPlatformKeyStatus();
  let discordProbe: Awaited<ReturnType<typeof probeDiscordBotToken>> | null =
    null;

  if (probe && status.discordBot.configured) {
    discordProbe = await probeDiscordBotToken();
  }

  return NextResponse.json({
    status,
    discordProbe,
    nextSteps: {
      roblox:
        "Create an Open Cloud API key at https://create.roblox.com/dashboard/credentials and set ROBLOX_OPEN_CLOUD_API_KEY in .env.local",
      discord:
        "Create an application + bot at https://discord.com/developers/applications and set DISCORD_BOT_TOKEN in .env.local. Discord has no official username-availability bot API yet — checks still use unique-username endpoints.",
    },
  });
}
