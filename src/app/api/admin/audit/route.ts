import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { auditLogs } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { jsonNoStore } from "@/lib/http";

bootstrapDatabase();

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireAdmin();
  if (!actor) {
    return jsonNoStore({ error: "Admin access required." }, { status: 403 });
  }

  const logs = db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(200)
    .all();

  return jsonNoStore({ logs });
}
