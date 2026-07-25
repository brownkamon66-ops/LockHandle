import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { adminSignIns } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

bootstrapDatabase();

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  }

  const signIns = db
    .select()
    .from(adminSignIns)
    .orderBy(desc(adminSignIns.signInAt))
    .limit(100)
    .all();

  return NextResponse.json({ signIns });
}

export async function DELETE() {
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  if (actor.role !== "owner") {
    return NextResponse.json({ error: "Owner access required." }, { status: 403 });
  }

  try {
    db.delete(adminSignIns).run();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not clear sign-ins." }, { status: 500 });
  }
}
