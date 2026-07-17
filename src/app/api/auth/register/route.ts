import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { users } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { hashPassword } from "@/lib/password";

bootstrapDatabase();

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
      name?: unknown;
    };

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim()
        : email.split("@")[0] || "User";

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }

    const existing = db.select().from(users).where(eq(users.email, email)).get();
    if (existing) {
      return NextResponse.json(
        { error: "An account with that email already exists." },
        { status: 409 },
      );
    }

    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const role = adminEmail && email === adminEmail ? "admin" : "user";
    const startingCredits = Number(process.env.DEFAULT_USER_CREDITS ?? 1000);
    const passwordHash = await hashPassword(password);

    const created = db
      .insert(users)
      .values({
        email,
        name,
        passwordHash,
        role,
        status: "active",
        credits: Number.isFinite(startingCredits) ? startingCredits : 1000,
      })
      .returning()
      .get();

    writeAuditLog({
      actorId: created.id,
      action: "auth.sign_up",
      targetUserId: created.id,
      meta: { email, role },
    });

    return NextResponse.json({
      ok: true,
      user: {
        id: created.id,
        email: created.email,
        name: created.name,
        role: created.role,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not create account." }, { status: 500 });
  }
}
