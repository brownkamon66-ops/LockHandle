import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export function writeAuditLog(input: {
  actorId?: string | null;
  action: string;
  targetUserId?: string | null;
  meta?: Record<string, unknown>;
}) {
  db.insert(auditLogs)
    .values({
      actorId: input.actorId ?? null,
      action: input.action,
      targetUserId: input.targetUserId ?? null,
      meta: input.meta ? JSON.stringify(input.meta) : null,
    })
    .run();
}
