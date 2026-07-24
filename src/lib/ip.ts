export type IpHeaderValue = {
  name: string;
  value: string;
};

export type IpGeoDetails = {
  ip: string;
  source: string | null;
  values: IpHeaderValue[];
  country: string | null;
  region: string | null;
  city: string | null;
  isp: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  vpnDetected: boolean;
  vpnReason: string | null;
};

type CachedGeo = {
  expiresAt: number;
  country: string | null;
  region: string | null;
  city: string | null;
  isp: string | null;
  latitude: number | null;
  longitude: number | null;
  vpnDetected: boolean;
  vpnReason: string | null;
};

const geoCache = new Map<string, CachedGeo>();
const GEO_TTL_MS = 60 * 60 * 1000;

function normalizeHeaderValue(rawValue: string | null | undefined) {
  if (typeof rawValue !== "string") return "";
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed === "unknown") return "";
  return trimmed.replace(/^::ffff:/i, "").split(",")[0]?.trim() || "";
}

export function isPrivateOrLocalIp(ip: string) {
  const value = ip.trim().toLowerCase();
  if (!value) return true;
  if (value === "::1" || value === "localhost") return true;
  if (value.startsWith("127.")) return true;
  if (value.startsWith("10.")) return true;
  if (value.startsWith("192.168.")) return true;
  if (value.startsWith("169.254.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(value)) return true;
  if (value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80:")) return true;
  return false;
}

export function extractClientIp(headers: Headers): {
  ip: string;
  source: string | null;
  values: IpHeaderValue[];
} {
  const candidates: Array<[string, string | null]> = [
    ["cf-connecting-ip", headers.get("cf-connecting-ip")],
    ["true-client-ip", headers.get("true-client-ip")],
    ["x-real-ip", headers.get("x-real-ip")],
    ["x-forwarded-for", headers.get("x-forwarded-for")],
    ["x-client-ip", headers.get("x-client-ip")],
  ];

  const values = candidates
    .map(([name, value]) => ({
      name,
      value: normalizeHeaderValue(value),
    }))
    .filter((entry) => entry.value);

  const first = values[0];
  return {
    ip: first?.value ?? "",
    source: first?.name ?? null,
    values,
  };
}

function locationLabel(parts: {
  city: string | null;
  region: string | null;
  country: string | null;
}) {
  const bits = [parts.city, parts.region, parts.country].filter(Boolean);
  return bits.length ? bits.join(", ") : null;
}

function headerHints(headers: Headers) {
  const country =
    normalizeHeaderValue(headers.get("cf-ipcountry")) ||
    normalizeHeaderValue(headers.get("x-country-code")) ||
    normalizeHeaderValue(headers.get("x-appengine-country")) ||
    null;

  const vpnFromCf = country?.toUpperCase() === "T1";
  return {
    country: vpnFromCf ? null : country,
    vpnDetected: vpnFromCf,
    vpnReason: vpnFromCf ? "cloudflare-tor" : null,
  };
}

function emptyGeo(partial?: Partial<Omit<CachedGeo, "expiresAt">>): Omit<CachedGeo, "expiresAt"> {
  return {
    country: null,
    region: null,
    city: null,
    isp: null,
    latitude: null,
    longitude: null,
    vpnDetected: false,
    vpnReason: null,
    ...partial,
  };
}

function localGeo(): Omit<CachedGeo, "expiresAt"> {
  return emptyGeo({
    country: "Local",
    region: "Local",
    city: "Local",
    isp: "Local / private network",
  });
}

/** Fill sparse geo for display (localhost → Local; keep real public geo). */
export function withDisplayGeo<T extends {
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  location?: string | null;
  isp?: string | null;
}>(row: T): T & {
  country: string;
  region: string;
  city: string;
  location: string;
  isp: string | null;
} {
  if (!row.ip || row.ip === "unknown" || isPrivateOrLocalIp(row.ip)) {
    return {
      ...row,
      country: row.country || "Local",
      region: row.region || "Local",
      city: row.city || "Local",
      location: row.location || "Local",
      isp: row.isp || "Local / private network",
    };
  }

  const country = row.country || "Unknown";
  const region = row.region || "Unknown";
  const city = row.city || "Unknown";
  return {
    ...row,
    country,
    region,
    city,
    location: row.location || locationLabel({ city, region, country }) || "Unknown",
    isp: row.isp ?? null,
  };
}

async function lookupGeo(ip: string): Promise<Omit<CachedGeo, "expiresAt">> {
  if (!ip || isPrivateOrLocalIp(ip)) {
    return localGeo();
  }

  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    const { expiresAt: _, ...rest } = cached;
    return rest;
  }

  try {
    const url = `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,message,country,regionName,city,isp,proxy,hosting,query,lat,lon`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (response.ok) {
      const data = (await response.json()) as {
        status?: string;
        country?: string;
        regionName?: string;
        city?: string;
        isp?: string;
        proxy?: boolean;
        hosting?: boolean;
        lat?: number;
        lon?: number;
      };
      if (data.status === "success") {
        const vpnDetected = Boolean(data.proxy || data.hosting);
        const vpnReason = data.proxy
          ? "proxy"
          : data.hosting
            ? "datacenter-hosting"
            : null;
        const result = emptyGeo({
          country: data.country || null,
          region: data.regionName || null,
          city: data.city || null,
          isp: data.isp || null,
          latitude: typeof data.lat === "number" ? data.lat : null,
          longitude: typeof data.lon === "number" ? data.lon : null,
          vpnDetected,
          vpnReason,
        });
        geoCache.set(ip, { ...result, expiresAt: Date.now() + GEO_TTL_MS });
        return result;
      }
    }
  } catch {
    // fall through
  }

  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (response.ok) {
      const data = (await response.json()) as {
        success?: boolean;
        country?: string;
        region?: string;
        city?: string;
        latitude?: number;
        longitude?: number;
        connection?: { isp?: string };
        security?: {
          vpn?: boolean;
          proxy?: boolean;
          tor?: boolean;
          relay?: boolean;
        };
      };
      if (data.success !== false) {
        const vpnDetected = Boolean(
          data.security?.vpn ||
            data.security?.proxy ||
            data.security?.tor ||
            data.security?.relay,
        );
        let vpnReason: string | null = null;
        if (data.security?.vpn) vpnReason = "vpn";
        else if (data.security?.proxy) vpnReason = "proxy";
        else if (data.security?.tor) vpnReason = "tor";
        else if (data.security?.relay) vpnReason = "relay";

        const result = emptyGeo({
          country: data.country || null,
          region: data.region || null,
          city: data.city || null,
          isp: data.connection?.isp || null,
          latitude: typeof data.latitude === "number" ? data.latitude : null,
          longitude: typeof data.longitude === "number" ? data.longitude : null,
          vpnDetected,
          vpnReason,
        });
        geoCache.set(ip, { ...result, expiresAt: Date.now() + GEO_TTL_MS });
        return result;
      }
    }
  } catch {
    // fall through
  }

  return emptyGeo();
}

/** Sync header-only snapshot (no network). Prefer resolveClientIp for auth/VPN. */
export function collectIpDetails(headers: Headers): IpGeoDetails {
  const extracted = extractClientIp(headers);
  const hints = headerHints(headers);
  const location = hints.country;

  return {
    ...extracted,
    country: hints.country,
    region: null,
    city: null,
    isp: null,
    location,
    latitude: null,
    longitude: null,
    vpnDetected: hints.vpnDetected,
    vpnReason: hints.vpnReason,
  };
}

/** Full IP + geo + VPN/proxy/hosting intelligence. */
export async function resolveClientIp(headers: Headers): Promise<IpGeoDetails> {
  const extracted = extractClientIp(headers);
  const hints = headerHints(headers);
  const geo = await lookupGeo(extracted.ip);

  const vpnDetected = hints.vpnDetected || geo.vpnDetected;
  const vpnReason = hints.vpnReason || geo.vpnReason;
  const country = geo.country || hints.country;
  const region = geo.region;
  const city = geo.city;
  const location =
    locationLabel({ city, region, country }) ||
    (isPrivateOrLocalIp(extracted.ip) ? "Local" : null);

  return {
    ...extracted,
    country,
    region,
    city,
    isp: geo.isp,
    location,
    latitude: geo.latitude,
    longitude: geo.longitude,
    vpnDetected,
    vpnReason,
  };
}

/** Manual admin lookup for an arbitrary IP string. */
export async function lookupIpAddress(ip: string): Promise<IpGeoDetails> {
  const normalized = normalizeHeaderValue(ip);
  const geo = await lookupGeo(normalized || ip.trim());
  const country = geo.country;
  const region = geo.region;
  const city = geo.city;
  return {
    ip: normalized || ip.trim(),
    source: "manual",
    values: [],
    country,
    region,
    city,
    isp: geo.isp,
    location:
      locationLabel({ city, region, country }) ||
      (isPrivateOrLocalIp(normalized || ip) ? "Local" : null),
    latitude: geo.latitude,
    longitude: geo.longitude,
    vpnDetected: geo.vpnDetected,
    vpnReason: geo.vpnReason,
  };
}
