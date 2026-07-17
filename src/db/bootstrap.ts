import { eq } from "drizzle-orm";
import { ensureDatabase } from "./migrate";
import { db } from "./index";
import { users } from "./schema";

export function bootstrapDatabase() {
  ensureDatabase();

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) return;

  const existing = db.select().from(users).where(eq(users.email, adminEmail)).get();
  if (!existing) return;

  if (existing.role !== "admin") {
    db.update(users)
      .set({ role: "admin" })
      .where(eq(users.id, existing.id))
      .run();
  }
}
