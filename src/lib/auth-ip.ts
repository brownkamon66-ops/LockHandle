import { db } from "@/db";
import { authIpEvents } from "@/db/schema";
import type { IpGeoDetails } from "@/lib/ip";

export function recordAuthIpEvent(input: {
  userId?: string | null;
  email?: string | null;
  event: "sign_in" | "sign_up" | "blocked";
  details: IpGeoDetails;
}) {
  try {
    db.insert(authIpEvents)
      .values({
        userId: input.userId ?? null,
        email: input.email ?? null,
        event: input.event,
        ip: input.details.ip || "unknown",
        country: input.details.country,
        region: input.details.region,
        city: input.details.city,
        isp: input.details.isp,
        location: input.details.location,
        latitude: input.details.latitude,
        longitude: input.details.longitude,
        vpnDetected: input.details.vpnDetected,
        vpnReason: input.details.vpnReason,
      })
      .run();
  } catch {
    // Never fail auth because logging failed.
  }
}
