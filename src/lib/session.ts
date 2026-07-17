import { auth } from "@/auth";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getPanelAccessKey } from "@/lib/panel-auth";

export type AppActor = {
  id: string | null;
  email: string | null;
  role: "user" | "admin";
  status: "active" | "suspended" | "banned";
  credits: number;
  source: "session" | "panel-password";
};

export async function getAppActor(): Promise<AppActor | null> {
  const session = await auth();
  if (session?.user?.id) {
    const dbUser = db.select().from(users).where(eq(users.id, session.user.id)).get();
    if (dbUser) {
      return {
        id: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
        status: dbUser.status,
        credits: dbUser.credits,
        source: "session",
      };
    }
  }

  const cookieStore = await cookies();
  const panelCookie = cookieStore.get("panel-access")?.value;
  const accessKey = getPanelAccessKey();
  if (accessKey && panelCookie === accessKey) {
    return {
      id: null,
      email: "panel-admin",
      role: "admin",
      status: "active",
      credits: 999999,
      source: "panel-password",
    };
  }

  return null;
}

export async function requireAdmin() {
  const actor = await getAppActor();
  if (!actor || actor.role !== "admin") {
    return null;
  }
  return actor;
}
