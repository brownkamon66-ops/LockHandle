import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { authIpEvents } from "@/db/schema";
import { lookupIpAddress, withDisplayGeo } from "@/lib/ip";
import { requireAdmin } from "@/lib/session";
import { jsonNoStore } from "@/lib/http";

bootstrapDatabase();

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireAdmin();
  if (!actor) {
    return jsonNoStore({ error: "Admin access required." }, { status: 403 });
  }

  const events = db
    .select()
    .from(authIpEvents)
    .orderBy(desc(authIpEvents.createdAt))
    .limit(200)
    .all()
    .map((event) => withDisplayGeo(event));

  return jsonNoStore({ events });
}

export async function POST(request: NextRequest) {
  const actor = await requireAdmin();
  if (!actor) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { ip?: unknown };
    const ip = typeof body.ip === "string" ? body.ip.trim() : "";
    if (!ip) {
      return NextResponse.json({ error: "IP address is required." }, { status: 400 });
    }

    const details = withDisplayGeo(await lookupIpAddress(ip));
    return NextResponse.json({ ok: true, details });
  } catch {
    return NextResponse.json({ error: "Lookup failed." }, { status: 500 });
  }
}
