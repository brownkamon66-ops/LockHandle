import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { users } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { normalizePlanId } from "@/lib/plans";

bootstrapDatabase();

type BillingCycle = "monthly" | "yearly";
type PaidPlan = "starter" | "pro" | "enterprise";

function parseBilling(value: unknown): BillingCycle | null {
  return value === "monthly" || value === "yearly" ? value : null;
}

function parsePaidPlan(value: unknown): PaidPlan | null {
  const plan = normalizePlanId(value);
  if (plan === "starter" || plan === "pro" || plan === "enterprise") return plan;
  return null;
}

function nextBillDate(billing: BillingCycle, from = new Date()) {
  const date = new Date(from.getTime());
  if (billing === "yearly") {
    date.setFullYear(date.getFullYear() + 1);
  } else {
    date.setMonth(date.getMonth() + 1);
  }
  return date;
}

/**
 * Preview subscription activation until Stripe is wired.
 * Records a normal monthly/yearly cycle only — never twice-daily charges.
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in required.", code: "auth_required" },
      { status: 401 },
    );
  }

  const dbUser = db.select().from(users).where(eq(users.id, session.user.id)).get();
  if (!dbUser) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (dbUser.status === "banned" || dbUser.status === "suspended") {
    return NextResponse.json(
      { error: "Your account is not allowed to subscribe." },
      { status: 403 },
    );
  }

  let body: { plan?: unknown; billing?: unknown } = {};
  try {
    body = (await request.json()) as { plan?: unknown; billing?: unknown };
  } catch {
    body = {};
  }

  const plan = parsePaidPlan(body.plan);
  if (!plan) {
    return NextResponse.json(
      { error: "Choose Starter, Pro, or Enterprise to subscribe." },
      { status: 400 },
    );
  }

  const billing = parseBilling(body.billing) ?? "monthly";
  const nextBillAt = nextBillDate(billing);

  const updated = db
    .update(users)
    .set({
      plan,
      subscriptionStatus: "preview_pending",
      subscriptionBilling: billing,
      subscriptionNextBillAt: nextBillAt,
      lastActiveAt: new Date(),
    })
    .where(eq(users.id, dbUser.id))
    .returning()
    .get();

  writeAuditLog({
    actorId: dbUser.id,
    action: "billing.subscription_preview",
    targetUserId: dbUser.id,
    meta: {
      plan,
      billing,
      subscriptionStatus: "preview_pending",
      nextBillAt: nextBillAt.toISOString(),
      note: "preview: would start normal subscription billing (monthly/yearly). No twice-daily charges.",
      stripe: "not_configured",
    },
  });

  return NextResponse.json({
    ok: true,
    preview: true,
    message:
      "Preview: would start normal subscription billing on the selected monthly/yearly cycle. Stripe is not configured — no charge was made.",
    plan: updated.plan,
    subscriptionStatus: updated.subscriptionStatus,
    subscriptionBilling: updated.subscriptionBilling,
    subscriptionNextBillAt: nextBillAt.toISOString(),
  });
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const dbUser = db.select().from(users).where(eq(users.id, session.user.id)).get();
  if (!dbUser) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  return NextResponse.json({
    plan: dbUser.plan,
    subscriptionStatus: dbUser.subscriptionStatus,
    subscriptionBilling: dbUser.subscriptionBilling,
    subscriptionNextBillAt: dbUser.subscriptionNextBillAt?.toISOString() ?? null,
  });
}
