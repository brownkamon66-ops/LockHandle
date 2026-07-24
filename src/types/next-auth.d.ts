import { DefaultSession } from "next-auth";
import type { PlanId } from "@/lib/plans";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "user" | "admin" | "owner";
      status: "active" | "suspended" | "banned";
      credits: number;
      plan: PlanId;
      planLabel: string;
      isTrial: boolean;
      trialEndsAt: string | null;
      hasUsedTrial: boolean;
      maxWorkers: number;
    } & DefaultSession["user"];
  }

  interface User {
    role?: "user" | "admin" | "owner";
    status?: "active" | "suspended" | "banned";
    credits?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: "user" | "admin" | "owner";
    status?: "active" | "suspended" | "banned";
    credits?: number;
    plan?: PlanId;
    planLabel?: string;
    isTrial?: boolean;
    trialEndsAt?: string | null;
    hasUsedTrial?: boolean;
    maxWorkers?: number;
  }
}
