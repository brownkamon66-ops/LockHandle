"use client";

import { geoAlbersUsa, geoPath } from "d3-geo";
import type { FeatureCollection, Geometry } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import usStatesGeo from "@/data/us-states.json";

export type LiveMapEvent = {
  id: string;
  email: string | null;
  event: "sign_in" | "sign_up" | "blocked";
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  isp?: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  vpnDetected: boolean;
  vpnReason?: string | null;
  createdAt: string | Date;
};

type Toast = {
  id: string;
  title: string;
  body: string;
  tone: "ok" | "warn" | "block";
};

type Props = {
  events: LiveMapEvent[];
  live?: boolean;
};

type StateFeatureProps = {
  name?: string;
};

const WIDTH = 975;
const HEIGHT = 610;

/** Approximate state centroids when city coords are missing. */
const STATE_COORDS: Record<string, [number, number]> = {
  alabama: [32.8, -86.8],
  alaska: [64.2, -153.4],
  arizona: [34.3, -111.7],
  arkansas: [34.9, -92.4],
  california: [37.2, -119.5],
  colorado: [39.0, -105.5],
  connecticut: [41.6, -72.7],
  delaware: [39.0, -75.5],
  florida: [27.8, -81.7],
  georgia: [32.7, -83.4],
  hawaii: [20.8, -156.3],
  idaho: [44.4, -114.6],
  illinois: [40.0, -89.3],
  indiana: [39.9, -86.3],
  iowa: [42.0, -93.5],
  kansas: [38.5, -98.3],
  kentucky: [37.5, -85.3],
  louisiana: [31.0, -92.0],
  maine: [45.3, -69.2],
  maryland: [39.0, -76.7],
  massachusetts: [42.3, -71.8],
  michigan: [44.3, -85.4],
  minnesota: [46.3, -94.3],
  mississippi: [32.7, -89.7],
  missouri: [38.4, -92.5],
  montana: [47.0, -109.6],
  nebraska: [41.5, -99.8],
  nevada: [39.3, -116.6],
  "new hampshire": [43.7, -71.6],
  "new jersey": [40.1, -74.6],
  "new mexico": [34.4, -106.1],
  "new york": [42.9, -75.5],
  "north carolina": [35.6, -79.4],
  "north dakota": [47.5, -100.5],
  ohio: [40.4, -82.8],
  oklahoma: [35.6, -97.5],
  oregon: [44.0, -120.5],
  pennsylvania: [40.9, -77.8],
  "rhode island": [41.7, -71.6],
  "south carolina": [33.9, -80.9],
  "south dakota": [44.4, -100.2],
  tennessee: [35.8, -86.3],
  texas: [31.5, -99.3],
  utah: [39.3, -111.7],
  vermont: [44.1, -72.7],
  virginia: [37.5, -78.6],
  washington: [47.4, -120.5],
  "west virginia": [38.6, -80.6],
  wisconsin: [44.6, -89.8],
  wyoming: [43.0, -107.6],
  "district of columbia": [38.9, -77.0],
};

function isUnitedStates(country: string | null | undefined) {
  if (!country) return false;
  const c = country.trim().toLowerCase();
  return (
    c === "united states" ||
    c === "united states of america" ||
    c === "usa" ||
    c === "us" ||
    c === "u.s." ||
    c === "u.s.a."
  );
}

function resolveCoords(event: LiveMapEvent): { lat: number; lon: number; approx: boolean } | null {
  if (
    typeof event.latitude === "number" &&
    typeof event.longitude === "number" &&
    Number.isFinite(event.latitude) &&
    Number.isFinite(event.longitude)
  ) {
    return { lat: event.latitude, lon: event.longitude, approx: false };
  }
  if (!isUnitedStates(event.country) && event.country) return null;
  const region = (event.region || "").trim().toLowerCase();
  if (region && STATE_COORDS[region]) {
    const [lat, lon] = STATE_COORDS[region];
    return { lat, lon, approx: true };
  }
  return null;
}

function eventLabel(event: LiveMapEvent) {
  if (event.event === "sign_up") return "signed up";
  if (event.event === "blocked") return "blocked (VPN)";
  return "signed in";
}

function isLocalIp(ip: string) {
  const value = ip.trim().toLowerCase();
  if (!value || value === "unknown" || value === "localhost" || value === "::1") return true;
  if (value.startsWith("127.") || value.startsWith("10.") || value.startsWith("192.168.")) return true;
  if (value.startsWith("169.254.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(value)) return true;
  return false;
}

function geoFields(event: LiveMapEvent) {
  if (isLocalIp(event.ip)) {
    return {
      country: event.country || "Local",
      region: event.region || "Local",
      city: event.city || "Local",
      isp: event.isp || "Local / private network",
    };
  }
  return {
    country: event.country || "Unknown",
    region: event.region || "Unknown",
    city: event.city || "Unknown",
    isp: event.isp || "—",
  };
}

function vpnLabel(event: LiveMapEvent) {
  if (event.event === "blocked" || event.vpnDetected) {
    return `Yes${event.vpnReason ? ` (${event.vpnReason})` : ""}`;
  }
  return "No";
}

function coordsLabel(event: LiveMapEvent) {
  if (
    typeof event.latitude === "number" &&
    typeof event.longitude === "number" &&
    Number.isFinite(event.latitude) &&
    Number.isFinite(event.longitude)
  ) {
    return `${event.latitude.toFixed(4)}, ${event.longitude.toFixed(4)}`;
  }
  return "—";
}

function formatWhen(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString();
}

function pinColor(event: LiveMapEvent) {
  if (event.event === "blocked") return "#fb7185";
  if (event.event === "sign_up") return "#34d399";
  return "#a78bfa";
}

function pinTitle(event: LiveMapEvent) {
  const geo = geoFields(event);
  return [
    event.email || "Unknown user",
    `IP ${event.ip}`,
    `Country ${geo.country}`,
    `State ${geo.region}`,
    `City ${geo.city}`,
    `VPN ${vpnLabel(event)}`,
  ].join(" · ");
}

export function AdminUsLiveMap({ events, live = true }: Props) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const primedRef = useRef(false);

  const states = usStatesGeo as FeatureCollection<Geometry, StateFeatureProps>;

  const { pathGenerator, project } = useMemo(() => {
    const projection = geoAlbersUsa()
      .fitExtent(
        [
          [12, 12],
          [WIDTH - 12, HEIGHT - 12],
        ],
        states,
      );
    const path = geoPath(projection);
    return {
      pathGenerator: path,
      project: (lon: number, lat: number) => projection([lon, lat]),
    };
  }, [states]);

  const statePaths = useMemo(() => {
    return states.features.map((feature, index) => ({
      key: String(feature.id ?? feature.properties?.name ?? index),
      name: feature.properties?.name ?? "State",
      d: pathGenerator(feature) || "",
    }));
  }, [states, pathGenerator]);

  const usPins = useMemo(() => {
    const pins: Array<{
      event: LiveMapEvent;
      x: number;
      y: number;
      approx: boolean;
    }> = [];

    for (const event of events) {
      if (event.country && !isUnitedStates(event.country)) continue;
      const coords = resolveCoords(event);
      if (!coords) continue;
      const point = project(coords.lon, coords.lat);
      if (!point) continue;
      pins.push({ event, x: point[0], y: point[1], approx: coords.approx });
    }
    return pins;
  }, [events, project]);

  useEffect(() => {
    if (!live) return;

    const incoming = events.filter((event) => !seenRef.current.has(event.id));
    if (!primedRef.current) {
      for (const event of events) seenRef.current.add(event.id);
      primedRef.current = true;
      return;
    }

    if (!incoming.length) return;

    const nextFlash = new Set(flashIds);
    const newToasts: Toast[] = [];

    for (const event of incoming) {
      seenRef.current.add(event.id);
      nextFlash.add(event.id);
      const who = event.email || "Someone";
      const geo = geoFields(event);
      newToasts.push({
        id: `${event.id}-${Date.now()}`,
        title:
          event.event === "blocked"
            ? "VPN blocked"
            : event.event === "sign_up"
              ? "New signup"
              : "Live sign-in",
        body: `${who} · ${event.ip} · ${geo.city}, ${geo.region}, ${geo.country}`,
        tone: event.event === "blocked" ? "block" : event.vpnDetected ? "warn" : "ok",
      });
    }

    setFlashIds(nextFlash);
    setToasts((prev) => [...newToasts, ...prev].slice(0, 6));

    const clearFlash = window.setTimeout(() => {
      setFlashIds((prev) => {
        const copy = new Set(prev);
        for (const event of incoming) copy.delete(event.id);
        return copy;
      });
    }, 4500);

    const clearToasts = window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => !newToasts.some((n) => n.id === toast.id)));
    }, 7000);

    return () => {
      window.clearTimeout(clearFlash);
      window.clearTimeout(clearToasts);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to event id set changes
  }, [events, live]);

  const recentFeed = events.slice(0, 12);
  const selected = events.find((event) => event.id === selectedId) || null;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-violet-800/50 bg-[#0a0714]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-900/60 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-violet-50">United States — live sign-ins</p>
          <p className="text-xs text-violet-300/60">
            Real Albers USA map with state outlines. Pins mark city / state from IP lookup.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <span className="text-emerald-300">{live ? "Live" : "Paused"}</span>
          <span className="text-violet-300/50">· {usPins.length} US pins</span>
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[1fr_280px]">
        <div className="relative min-h-[320px] p-3 sm:p-4">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="h-auto w-full overflow-visible rounded-xl border border-violet-900/40 bg-[radial-gradient(circle_at_30%_20%,rgba(124,58,237,0.16),transparent_45%),linear-gradient(180deg,#120b22_0%,#080612_100%)]"
            role="img"
            aria-label="Live geographic map of United States sign-ins"
          >
            <rect width={WIDTH} height={HEIGHT} fill="transparent" />

            <g>
              {statePaths.map((state) => (
                <path
                  key={state.key}
                  d={state.d}
                  fill="rgba(91,33,182,0.28)"
                  stroke="rgba(196,181,253,0.55)"
                  strokeWidth={1.1}
                  strokeLinejoin="round"
                >
                  <title>{state.name}</title>
                </path>
              ))}
            </g>

            {usPins.map(({ event, x, y, approx }) => {
              const active = flashIds.has(event.id) || selectedId === event.id;
              const color = pinColor(event);
              return (
                <g
                  key={event.id}
                  transform={`translate(${x}, ${y})`}
                  className="cursor-pointer"
                  onClick={() => setSelectedId(event.id)}
                >
                  <title>{pinTitle(event)}</title>
                  {active ? (
                    <circle r={18} fill={color} opacity={0.25}>
                      <animate attributeName="r" values="10;26;10" dur="1.6s" repeatCount="indefinite" />
                      <animate
                        attributeName="opacity"
                        values="0.35;0.05;0.35"
                        dur="1.6s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  ) : null}
                  <circle
                    r={active ? 7 : 5}
                    fill={color}
                    stroke="#0a0714"
                    strokeWidth={2}
                    opacity={approx ? 0.85 : 1}
                  />
                </g>
              );
            })}
          </svg>

          {selected ? (
            <div className="pointer-events-none absolute bottom-6 left-6 right-6 max-w-md rounded-xl border border-violet-500/40 bg-[#120b22]/95 p-3 text-sm text-violet-50 shadow-xl backdrop-blur sm:right-auto">
              <p className="font-semibold">{selected.email || "Unknown user"}</p>
              <p className="mt-1 text-violet-200/80">
                {eventLabel(selected)} · {formatWhen(selected.createdAt)}
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <div>
                  <dt className="text-violet-300/50">IP</dt>
                  <dd className="font-mono text-violet-100">{selected.ip}</dd>
                </div>
                <div>
                  <dt className="text-violet-300/50">VPN / Proxy</dt>
                  <dd className={selected.vpnDetected || selected.event === "blocked" ? "text-rose-300" : "text-emerald-300"}>
                    {vpnLabel(selected)}
                  </dd>
                </div>
                <div>
                  <dt className="text-violet-300/50">Country</dt>
                  <dd>{geoFields(selected).country}</dd>
                </div>
                <div>
                  <dt className="text-violet-300/50">State / Region</dt>
                  <dd>{geoFields(selected).region}</dd>
                </div>
                <div>
                  <dt className="text-violet-300/50">City</dt>
                  <dd>{geoFields(selected).city}</dd>
                </div>
                <div>
                  <dt className="text-violet-300/50">Lat / Lon</dt>
                  <dd className="font-mono">{coordsLabel(selected)}</dd>
                </div>
              </dl>
            </div>
          ) : null}
        </div>

        <div className="border-t border-violet-900/60 lg:border-l lg:border-t-0">
          <div className="border-b border-violet-900/60 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300/50">
              Live feed
            </p>
          </div>
          <ul className="max-h-[420px] space-y-0 overflow-y-auto">
            {recentFeed.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-violet-300/50">
                Waiting for sign-ins…
              </li>
            ) : (
              recentFeed.map((event) => {
                const geo = geoFields(event);
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(event.id)}
                      className={`w-full border-b border-violet-900/40 px-4 py-3 text-left transition hover:bg-violet-500/10 ${
                        flashIds.has(event.id) ? "bg-violet-500/15" : ""
                      } ${selectedId === event.id ? "bg-violet-500/10" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-violet-50">
                          {event.email || "Unknown"}
                        </span>
                        <span className="shrink-0 text-[11px] text-violet-300/50">
                          {formatWhen(event.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-violet-100">{event.ip}</p>
                      <p className="mt-1 text-xs text-violet-200/70">
                        {geo.city} · {geo.region} · {geo.country}
                      </p>
                      <p className="mt-1 text-[11px] text-violet-300/55">
                        {eventLabel(event)} · VPN {vpnLabel(event)}
                      </p>
                      {!isUnitedStates(geo.country) &&
                      geo.country !== "Local" &&
                      geo.country !== "Unknown" ? (
                        <p className="mt-1 text-[11px] text-amber-200/80">Outside US map</p>
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </div>

      <div className="pointer-events-none absolute right-4 top-16 z-20 flex w-[min(100%,320px)] flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl border px-3 py-2 text-sm shadow-lg backdrop-blur ${
              toast.tone === "block"
                ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
                : toast.tone === "warn"
                  ? "border-amber-500/40 bg-amber-950/90 text-amber-100"
                  : "border-violet-500/40 bg-[#1a1030]/95 text-violet-50"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{toast.title}</p>
            <p className="mt-0.5">{toast.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
