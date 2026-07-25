import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, gte, like, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { auditLogs, sessions, usageEvents, users } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/session";
import { jsonNoStore } from "@/lib/http";

bootstrapDatabase();

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireAdmin();
  if (!actor) {
    return jsonNoStore({ error: "Admin access required." }, { status: 403 });
  }

  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);

  const totalUsers = db.select({ value: count() }).from(users).get()?.value ?? 0;
  const activeUsers =
    db
      .select({ value: count() })
      .from(users)
      .where(eq(users.status, "active"))
      .get()?.value ?? 0;
  const bannedUsers =
    db
      .select({ value: count() })
      .from(users)
      .where(eq(users.status, "banned"))
      .get()?.value ?? 0;
  const checksToday =
    db
      .select({ value: count() })
      .from(usageEvents)
      .where(gte(usageEvents.createdAt, dayAgo))
      .get()?.value ?? 0;
  const availableToday =
    db
      .select({ value: count() })
      .from(usageEvents)
      .where(
        and(gte(usageEvents.createdAt, dayAgo), eq(usageEvents.status, "available")),
      )
      .get()?.value ?? 0;
  const signedInNow =
    db
      .select({ value: count() })
      .from(users)
      .where(gte(users.lastActiveAt, fiveMinAgo))
      .get()?.value ?? 0;
  const openSessions =
    db
      .select({ value: count() })
      .from(sessions)
      .where(gte(sessions.expires, new Date()))
      .get()?.value ?? 0;

  const recentAudit = db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(12)
    .all();

  return jsonNoStore({
    overview: {
      totalUsers,
      activeUsers,
      bannedUsers,
      checksToday,
      availableToday,
      signedInNow,
      openSessions,
    },
    recentAudit,
  });
}

export async function PATCH(request: NextRequest) {
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      userId?: unknown;
      status?: unknown;
      role?: unknown;
      credits?: unknown;
    };

    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    const existing = db.select().from(users).where(eq(users.id, userId)).get();
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const updates: Partial<typeof users.$inferInsert> = {};

    if (body.status === "active" || body.status === "suspended" || body.status === "banned") {
      updates.status = body.status;
    }
    if (body.role === "user" || body.role === "admin") {
      updates.role = body.role;
    }
    if (typeof body.credits === "number" && Number.isFinite(body.credits) && body.credits >= 0) {
      updates.credits = Math.floor(body.credits);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid updates provided." }, { status: 400 });
    }

    const updated = db
      .update(users)
      .set(updates)
      .where(eq(users.id, userId))
      .returning()
      .get();

    writeAuditLog({
      actorId: actor.id,
      action: "admin.user_update",
      targetUserId: userId,
      meta: updates,
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch {
    return NextResponse.json({ error: "Could not update user." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { userId?: unknown };
    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    const existing = db.select().from(users).where(eq(users.id, userId)).get();
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (actor.id === existing.id) {
      return NextResponse.json(
        { error: "You cannot delete your own account from the admin panel." },
        { status: 403 },
      );
    }
    if (existing.role === "owner") {
      return NextResponse.json({ error: "Owner accounts cannot be deleted." }, { status: 403 });
    }
    if (actor.role !== "owner" && existing.role === "admin") {
      return NextResponse.json(
        { error: "Only the owner can delete an admin account." },
        { status: 403 },
      );
    }

    writeAuditLog({
      actorId: actor.id,
      action: "admin.user_delete",
      targetUserId: existing.id,
      meta: {
        deletedUserId: existing.id,
        email: existing.email,
        name: existing.name,
        role: existing.role,
        status: existing.status,
      },
    });

    db.delete(users).where(eq(users.id, existing.id)).run();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete user." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  // list/search users
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { query?: unknown; limit?: unknown };
    const query = typeof body.query === "string" ? body.query.trim().toLowerCase() : "";
    const limit =
      typeof body.limit === "number" && body.limit > 0
        ? Math.min(Math.floor(body.limit), 200)
        : 100;

    const rows = query
      ? db
          .select()
          .from(users)
          .where(
            or(
              like(sql`lower(${users.email})`, `%${query}%`),
              like(sql`lower(${users.name})`, `%${query}%`),
            ),
          )
          .orderBy(desc(users.createdAt))
          .limit(limit)
          .all()
      : db.select().from(users).orderBy(desc(users.createdAt)).limit(limit).all();

    const mapped = rows.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      credits: user.credits,
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt,
      image: user.image,
    }));

    return NextResponse.json({ users: mapped });
  } catch {
    return NextResponse.json({ error: "Could not list users." }, { status: 500 });
  }
}
