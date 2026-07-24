import { NextRequest, NextResponse } from "next/server";
import { resolveClientIp } from "@/lib/ip";

export async function GET(request: NextRequest) {
  const details = await resolveClientIp(request.headers);

  return NextResponse.json({
    ok: true,
    ip: details.ip,
    source: details.source,
    headers: details.values,
    country: details.country,
    region: details.region,
    city: details.city,
    isp: details.isp,
    location: details.location,
    latitude: details.latitude,
    longitude: details.longitude,
    vpnDetected: details.vpnDetected,
    vpnReason: details.vpnReason,
  });
}
