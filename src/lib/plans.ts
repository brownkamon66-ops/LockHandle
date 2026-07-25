import type { CheckerPlatform } from "@/lib/checker";

export const TRIAL_DAYS = 3;

export type PlanId = "free" | "starter" | "pro" | "enterprise";
export type TrialPlanId = "starter" | "pro";
export type PanelScanMode = "single" | "custom" | "barcode" | "rescan";

export const TRIAL_ELIGIBLE_PLANS: TrialPlanId[] = ["starter", "pro"];

export type PlanEntitlements = {
  id: PlanId;
  label: string;
  monthlyCredits: number;
  monthlyPrice: number;
  yearlyPrice: number;
  maxWorkers: number;
  platforms: CheckerPlatform[];
  /** Scan mode ids used by the panel engine. */
  scanModes: PanelScanMode[];
  lengths: number[];
};

export const PLAN_ENTITLEMENTS: Record<PlanId, PlanEntitlements> = {
  free: {
    id: "free",
    label: "Free",
    monthlyCredits: 1_000,
    monthlyPrice: 0,
    yearlyPrice: 0,
    maxWorkers: 1,
    platforms: ["roblox"],
    scanModes: ["single"],
    lengths: [3, 4, 5, 6],
  },
  starter: {
    id: "starter",
    label: "Starter",
    monthlyCredits: 5_000,
    monthlyPrice: 9.99,
    yearlyPrice: 99.99,
    maxWorkers: 2,
    platforms: ["roblox"],
    scanModes: ["single", "barcode"],
    lengths: [3, 4, 5, 6],
  },
  pro: {
    id: "pro",
    label: "Pro",
    monthlyCredits: 15_000,
    monthlyPrice: 49.99,
    yearlyPrice: 249.99,
    maxWorkers: 15,
    platforms: ["roblox"],
    scanModes: ["single", "custom", "barcode"],
    lengths: [4, 5],
  },
  enterprise: {
    id: "enterprise",
    label: "Enterprise",
    monthlyCredits: 200_000,
    monthlyPrice: 99.99,
    yearlyPrice: 399.99,
    maxWorkers: 40,
    platforms: ["roblox", "discord"],
    scanModes: ["single", "custom", "barcode", "rescan"],
    lengths: [3, 4, 5, 6],
  },
};

const PLAN_LABEL_TO_ID: Record<string, PlanId> = {
  free: "free",
  starter: "starter",
  pro: "pro",
  enterprise: "enterprise",
};

export type EffectivePlan = {
  plan: PlanId;
  label: string;
  isTrial: boolean;
  trialExpired: boolean;
  hasUsedTrial: boolean;
  trialEndsAt: Date | null;
  entitlements: PlanEntitlements;
};

export function normalizePlanId(value: unknown): PlanId {
  if (typeof value !== "string") return "free";
  const key = value.trim().toLowerCase();
  return PLAN_LABEL_TO_ID[key] ?? "free";
}

export function parseTrialPlan(value: unknown): TrialPlanId | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  if (key === "starter" || key === "pro") return key;
  return null;
}

export function isTrialEligiblePlan(plan: string | null | undefined): plan is TrialPlanId {
  return parseTrialPlan(plan) !== null;
}

export function isTrialActive(trialEndsAt: Date | number | null | undefined) {
  if (trialEndsAt == null) return false;
  const ends =
    trialEndsAt instanceof Date ? trialEndsAt.getTime() : Number(trialEndsAt);
  return Number.isFinite(ends) && ends > Date.now();
}

export function computeTrialWindow(from = new Date()) {
  const startedAt = new Date(from.getTime());
  const endsAt = new Date(from.getTime());
  endsAt.setDate(endsAt.getDate() + TRIAL_DAYS);
  return { startedAt, endsAt };
}

export function formatTrialEndDate(date: Date | number | string | null | undefined) {
  if (date == null) return null;
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  return value.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export type PlanUserInput = {
  role?: string | null;
  plan?: string | null;
  credits?: number | null;
  trialPlan?: string | null;
  trialStartedAt?: Date | number | null;
  trialEndsAt?: Date | number | null;
};

function toDate(value: Date | number | null | undefined): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Resolve the user's effective checker plan.
 * Active Starter/Pro trial overrides base `plan` until trial_ends_at.
 * After expiry, falls back to free/paid `plan` (no re-trial).
 *
 * One trial per account: trialStartedAt is kept after expiry so restarts are blocked.
 * Admin override: clear trial_started_at / trial_plan / trial_ends_at on the user row.
 */
export function getEffectivePlan(user: PlanUserInput): EffectivePlan {
  if (user.role === "owner" || user.role === "admin") {
    return {
      plan: "enterprise",
      label: user.role === "owner" ? "Owner" : "Admin",
      isTrial: false,
      trialExpired: false,
      hasUsedTrial: Boolean(user.trialStartedAt),
      trialEndsAt: toDate(user.trialEndsAt),
      entitlements: PLAN_ENTITLEMENTS.enterprise,
    };
  }

  const trialEndsAt = toDate(user.trialEndsAt);
  const trialPlan = parseTrialPlan(user.trialPlan);
  const hasUsedTrial = Boolean(user.trialStartedAt);
  const trialLive = Boolean(trialPlan && isTrialActive(trialEndsAt));
  const trialExpired = Boolean(hasUsedTrial && trialEndsAt && !isTrialActive(trialEndsAt));

  if (trialLive && trialPlan) {
    return {
      plan: trialPlan,
      label: `${PLAN_ENTITLEMENTS[trialPlan].label} Trial`,
      isTrial: true,
      trialExpired: false,
      hasUsedTrial: true,
      trialEndsAt,
      entitlements: PLAN_ENTITLEMENTS[trialPlan],
    };
  }

  const basePlan = normalizePlanId(user.plan);
  return {
    plan: basePlan,
    label: PLAN_ENTITLEMENTS[basePlan].label,
    isTrial: false,
    trialExpired,
    hasUsedTrial,
    trialEndsAt,
    entitlements: PLAN_ENTITLEMENTS[basePlan],
  };
}

/** Display label used by sidebar / admin (keeps older call sites working). */
export function resolvePlanLabel(input: {
  role?: string | null;
  credits?: number | null;
  plan?: string | null;
  trialPlan?: string | null;
  trialEndsAt?: Date | number | string | null;
  planLabel?: string | null;
  isTrial?: boolean | null;
}): string {
  if (input.planLabel?.trim()) return input.planLabel.trim();
  if (input.isTrial && input.plan === "pro") return "Pro Trial";
  if (input.isTrial && input.plan === "starter") return "Starter Trial";
  if (input.role === "owner") return "Owner";
  if (input.role === "admin") return "Admin";
  return getEffectivePlan({
    role: input.role,
    plan: input.plan,
    credits: input.credits,
    trialPlan: input.trialPlan ?? (input.isTrial ? input.plan : null),
    trialEndsAt:
      typeof input.trialEndsAt === "string"
        ? new Date(input.trialEndsAt)
        : input.trialEndsAt,
  }).label;
}

export function planAllowsPlatform(plan: PlanId, platform: CheckerPlatform) {
  return PLAN_ENTITLEMENTS[plan].platforms.includes(platform);
}

/** Owner/admin always get full Enterprise features in the normal panel. */
export function resolveSessionPlanId(input: {
  role?: string | null;
  plan?: string | null;
}): PlanId {
  if (input.role === "owner" || input.role === "admin") return "enterprise";
  return normalizePlanId(input.plan);
}
