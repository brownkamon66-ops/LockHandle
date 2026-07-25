import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { emailWhitelists } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";

bootstrapDatabase();

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireAdmin();
  if (!actor || actor.role !== "owner") {
    return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  }

  const whitelist = db
    .select()
    .from(emailWhitelists)
    .orderBy(desc(emailWhitelists.createdAt))
    .all();

  return NextResponse.json({ whitelist });
}

export async function POST(request: NextRequest) {
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      email?: unknown;
      role?: unknown;
    };

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const role = body.role === "admin" || body.role === "owner" ? body.role : null;

    if (!email || !role) {
      return NextResponse.json({ error: "email and role are required." }, { status: 400 });
    }

    if (!email.includes("@")) {
      return NextResponse.json({ error: "Invalid email address." }, { status: 400 });
    }

    const existing = db.select().from(emailWhitelists).where(eq(emailWhitelists.email, email)).get();
    if (existing) {
      return NextResponse.json({ error: "Email already whitelisted." }, { status: 400 });
    }

    const inserted = db
      .insert(emailWhitelists)
      .values({ email, role })
      .returning()
      .get();

    writeAuditLog({
      actorId: actor.id,
      action: "admin.whitelist_add",
      targetUserId: null,
      meta: { email, role },
    });

    return NextResponse.json({ ok: true, entry: inserted });
  } catch {
    return NextResponse.json({ error: "Could not add email to whitelist." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      email?: unknown;
    };

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email) {
      return NextResponse.json({ error: "email is required." }, { status: 400 });
    }

    const deleted = db
      .delete(emailWhitelists)
      .where(eq(emailWhitelists.email, email))
      .returning()
      .get();

    if (!deleted) {
      return NextResponse.json({ error: "Email not found in whitelist." }, { status: 404 });
    }

    writeAuditLog({
      actorId: actor.id,
      action: "admin.whitelist_remove",
      targetUserId: null,
      meta: { email },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not remove email from whitelist." }, { status: 500 });
  }
}
