import { auth } from "@/auth";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, emailWhitelists } from "@/db/schema";
import { isValidPanelSessionValue } from "@/lib/panel-auth";
import { getEffectivePlan, type PlanId, type PlanEntitlements } from "@/lib/plans";

export type AppActor = {
  id: string | null;
  email: string | null;
  role: "user" | "admin" | "owner";
  status: "active" | "suspended" | "banned";
  credits: number;
  source: "session" | "panel-password";
  plan: PlanId;
  planLabel: string;
  isTrial: boolean;
  trialEndsAt: Date | null;
  hasUsedTrial: boolean;
  entitlements: PlanEntitlements;
};

export async function getAppActor(): Promise<AppActor | null> {
  const session = await auth();
  if (session?.user?.id) {
    const dbUser = db.select().from(users).where(eq(users.id, session.user.id)).get();
    if (dbUser) {
      const effective = getEffectivePlan(dbUser);
      return {
        id: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
        status: dbUser.status,
        credits: dbUser.credits,
        source: "session",
        plan: effective.plan,
        planLabel: effective.label,
        isTrial: effective.isTrial,
        trialEndsAt: effective.trialEndsAt,
        hasUsedTrial: effective.hasUsedTrial,
        entitlements: effective.entitlements,
      };
    }
  }

  const cookieStore = await cookies();
  const panelCookie = cookieStore.get("panel-access")?.value;
  if (isValidPanelSessionValue(panelCookie)) {
    const effective = getEffectivePlan({ role: "admin", plan: "enterprise" });
    return {
      id: null,
      email: "panel-admin",
      role: "admin",
      status: "active",
      credits: 999999,
      source: "panel-password",
      plan: effective.plan,
      planLabel: effective.label,
      isTrial: false,
      trialEndsAt: null,
      hasUsedTrial: false,
      entitlements: effective.entitlements,
    };
  }

  return null;
}

export async function requireAdmin() {
  const actor = await getAppActor();
  if (!actor || (actor.role !== "admin" && actor.role !== "owner")) {
    return null;
  }

  // Check if email is whitelisted for admin access
  if (actor.email && actor.email !== "panel-admin") {
    const whitelistEntry = db
      .select()
      .from(emailWhitelists)
      .where(eq(emailWhitelists.email, actor.email.toLowerCase()))
      .get();
    
    if (!whitelistEntry) {
      return null;
    }
  }

  return actor;
}
