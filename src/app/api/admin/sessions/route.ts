import { NextResponse } from "next/server";
import { desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { sessions, usageEvents, users } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { jsonNoStore } from "@/lib/http";

bootstrapDatabase();

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireAdmin();
  if (!actor) {
    return jsonNoStore({ error: "Admin access required." }, { status: 403 });
  }

  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const liveUsers = db
    .select()
    .from(users)
    .where(gte(users.lastActiveAt, fiveMinAgo))
    .orderBy(desc(users.lastActiveAt))
    .limit(100)
    .all();

  const openSessions = db
    .select({
      sessionToken: sessions.sessionToken,
      userId: sessions.userId,
      expires: sessions.expires,
      email: users.email,
      name: users.name,
      role: users.role,
      status: users.status,
      lastActiveAt: users.lastActiveAt,
    })
    .from(sessions)
    .leftJoin(users, eq(sessions.userId, users.id))
    .where(gte(sessions.expires, new Date()))
    .orderBy(desc(sessions.expires))
    .limit(100)
    .all();

  const recentUsage = db
    .select({
      id: usageEvents.id,
      userId: usageEvents.userId,
      platform: usageEvents.platform,
      username: usageEvents.username,
      status: usageEvents.status,
      latencyMs: usageEvents.latencyMs,
      createdAt: usageEvents.createdAt,
      email: users.email,
    })
    .from(usageEvents)
    .leftJoin(users, eq(usageEvents.userId, users.id))
    .where(gte(usageEvents.createdAt, dayAgo))
    .orderBy(desc(usageEvents.createdAt))
    .limit(150)
    .all();

  return jsonNoStore({
    liveUsers,
    openSessions,
    recentUsage,
  });
}
