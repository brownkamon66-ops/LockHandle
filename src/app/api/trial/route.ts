import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { users } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import {
  PLAN_ENTITLEMENTS,
  TRIAL_DAYS,
  computeTrialWindow,
  getEffectivePlan,
  parseTrialPlan,
} from "@/lib/plans";

bootstrapDatabase();

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const dbUser = db.select().from(users).where(eq(users.id, session.user.id)).get();
  if (!dbUser) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  const effective = getEffectivePlan(dbUser);
  return NextResponse.json({
    plan: effective.plan,
    label: effective.label,
    isTrial: effective.isTrial,
    trialExpired: effective.trialExpired,
    hasUsedTrial: effective.hasUsedTrial,
    trialEndsAt: effective.trialEndsAt?.toISOString() ?? null,
    trialPlan: dbUser.trialPlan,
    entitlements: effective.entitlements,
    credits: dbUser.credits,
  });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in required to start a trial.", code: "auth_required" },
      { status: 401 },
    );
  }

  const dbUser = db.select().from(users).where(eq(users.id, session.user.id)).get();
  if (!dbUser) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (dbUser.status === "banned" || dbUser.status === "suspended") {
    return NextResponse.json(
      { error: "Your account is not allowed to start a trial." },
      { status: 403 },
    );
  }

  let body: { plan?: unknown } = {};
  try {
    body = (await request.json()) as { plan?: unknown };
  } catch {
    body = {};
  }

  const trialPlan = parseTrialPlan(
    typeof body.plan === "string" ? body.plan : undefined,
  );
  if (!trialPlan) {
    return NextResponse.json(
      {
        error:
          "Trials are only available for Starter and Pro. Enterprise has no free trial.",
        code: "plan_not_eligible",
      },
      { status: 400 },
    );
  }

  // One trial per account — trialStartedAt is retained after expiry.
  // Admin override: clear trial_started_at / trial_plan / trial_ends_at on the user row.
  if (dbUser.trialStartedAt) {
    const effective = getEffectivePlan(dbUser);
    return NextResponse.json(
      {
        error: effective.isTrial
          ? "You already have an active trial."
          : `This account has already used its ${TRIAL_DAYS}-day trial.`,
        code: "trial_already_used",
        trialEndsAt: dbUser.trialEndsAt?.toISOString() ?? null,
        isTrial: effective.isTrial,
      },
      { status: 409 },
    );
  }

  const { startedAt, endsAt } = computeTrialWindow();
  const entitlements = PLAN_ENTITLEMENTS[trialPlan];
  const nextCredits = Math.max(dbUser.credits, entitlements.monthlyCredits);

  const updated = db
    .update(users)
    .set({
      trialPlan,
      trialStartedAt: startedAt,
      trialEndsAt: endsAt,
      credits: nextCredits,
      lastActiveAt: new Date(),
    })
    .where(eq(users.id, dbUser.id))
    .returning()
    .get();

  writeAuditLog({
    actorId: dbUser.id,
    action: "billing.trial_started",
    targetUserId: dbUser.id,
    meta: {
      trialPlan,
      trialDays: TRIAL_DAYS,
      trialStartedAt: startedAt.toISOString(),
      trialEndsAt: endsAt.toISOString(),
      credits: nextCredits,
      activation: "preview_trial",
    },
  });

  const effective = getEffectivePlan(updated);

  return NextResponse.json({
    ok: true,
    activation: "trial",
    message: `${entitlements.label} ${TRIAL_DAYS}-day trial activated. No payment required.`,
    plan: effective.plan,
    label: effective.label,
    isTrial: effective.isTrial,
    trialEndsAt: endsAt.toISOString(),
    credits: nextCredits,
    entitlements: effective.entitlements,
  });
}
