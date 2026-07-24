"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type FeedStatus = "available" | "taken";

type FeedEntry = {
  id: number;
  username: string;
  status: FeedStatus;
  latencyMs: number;
  visitor: string;
  region: string;
  at: string;
};

const KEYWORDS = [
  "krtek", "sniper", "void", "lunar", "aero", "nova", "flux", "echo",
  "zen", "koda", "riot", "vex", "onyx", "pyra", "halo", "drift",
  "nyx", "quartz", "raven", "cyra", "juno", "kilo", "mika", "sol",
];

const SUFFIXES = ["", "", "x", "hq", "gg", "yt", ".dev", "._", "01", "77", "z"];
const REGIONS = ["US-East", "US-West", "EU-West", "EU-Central", "SEA", "SA-East", "OCE", "JP"];
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

function randomFrom<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function randomChars(count: number) {
  return Array.from({ length: count }, () => randomFrom(ALPHABET.split(""))).join("");
}

function makeUsername() {
  const base = randomFrom(KEYWORDS);
  const suffix = randomFrom(SUFFIXES);
  const filler = Math.random() > 0.55 ? randomChars(Math.floor(Math.random() * 3) + 1) : "";
  return `${base}${filler}${suffix}`
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, "")
    .replace(/\.+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 20);
}

function makeVisitorTag() {
  return `#${randomChars(4)}`;
}

function nowLabel() {
  return new Date().toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function makeEntry(id: number): FeedEntry {
  const available = Math.random() > 0.82;
  return {
    id,
    username: makeUsername(),
    status: available ? "available" : "taken",
    latencyMs: Math.floor(Math.random() * 44) + 8,
    visitor: makeVisitorTag(),
    region: randomFrom(REGIONS),
    at: nowLabel(),
  };
}

const MODE_SHOWCASE = [
  { label: "Single Check", hint: "Verify one exact handle" },
  { label: "Custom Word", hint: "Prefix / suffix keyword builder" },
  { label: "Barcode", hint: "14–20 char pattern sweep" },
  { label: "Rescan", hint: "Re-verify earlier hits" },
];

const LETTER_SHOWCASE = ["3 Letters", "4 Letters", "5 Letters", "6 Letters"];

export function DiscordPreview() {
  const [feed, setFeed] = useState<FeedEntry[]>(() =>
    Array.from({ length: 8 }, (_, index) => makeEntry(index)),
  );
  const [checkedTotal, setCheckedTotal] = useState(184203);
  const [availableTotal, setAvailableTotal] = useState(6127);
  const [watchingNow, setWatchingNow] = useState(42);
  const idRef = useRef(feed.length);

  useEffect(() => {
    const timer = window.setInterval(() => {
      idRef.current += 1;
      const entry = makeEntry(idRef.current);
      setFeed((prev) => [entry, ...prev].slice(0, 11));
      setCheckedTotal((prev) => prev + Math.floor(Math.random() * 7) + 1);
      if (entry.status === "available") {
        setAvailableTotal((prev) => prev + 1);
      }
      setWatchingNow((prev) => {
        const next = prev + (Math.random() > 0.5 ? 1 : -1);
        return Math.min(97, Math.max(28, next));
      });
    }, 1400);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      id="dashboard"
      className="overflow-hidden rounded-[2rem] border border-[#232b4d] bg-[#07111f]/90 shadow-[0_0_50px_rgba(0,0,0,0.2)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#232b4d] px-8 py-7">
        <div>
          <p className="text-sm uppercase tracking-[0.28em] text-[#8e9cff]">Preview</p>
          <h2 className="mt-3 text-3xl font-semibold text-white">See what DiscordSniper can do</h2>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            This is a feature preview, not the live checker. Create an account to run real scans
            from your own dashboard.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#5865f2]/30 bg-[#5865f2]/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#c3d4ff]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#7c8cff]" />
          Preview mode
        </span>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-3 lg:p-8">
        {/* Feature showcase (non-functional) */}
        <div className="pointer-events-none select-none space-y-6 lg:col-span-2" aria-hidden="true">
          <div className="rounded-2xl border border-[#2a3358] bg-[#0c1327]/80 p-5 opacity-90">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              Scan Modes
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {MODE_SHOWCASE.map((mode, index) => (
                <div
                  key={mode.label}
                  className={`rounded-xl border px-3 py-3 text-left ${
                    index === 1
                      ? "border-[#5865f2] bg-[#5865f2]/15"
                      : "border-[#2a3358] bg-[#131c38]"
                  }`}
                >
                  <p className="text-sm font-semibold text-white">{mode.label}</p>
                  <p className="mt-1 text-[11px] leading-4 text-slate-400">{mode.hint}</p>
                </div>
              ))}
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              Letter Scans
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {LETTER_SHOWCASE.map((label, index) => (
                <div
                  key={label}
                  className={`rounded-xl border px-3 py-2 text-center text-sm font-semibold ${
                    index === 2
                      ? "border-[#5865f2] bg-[#5865f2]/15 text-white"
                      : "border-[#2a3358] bg-[#131c38] text-slate-300"
                  }`}
                >
                  {label}
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                ["Threads", "40"],
                ["Proxy Rotation", "Residential"],
                ["Hit Alerts", "Enabled"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-[#2a3358] bg-[#131c38] px-4 py-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-semibold text-white">{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#2a3358] bg-[#0c1327]/80 px-5 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Checked</p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {checkedTotal.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[#2a3358] bg-[#0c1327]/80 px-5 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Available Found</p>
              <p className="mt-2 text-2xl font-semibold text-emerald-300">
                {availableTotal.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[#2a3358] bg-[#0c1327]/80 px-5 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Watching Now</p>
              <p className="mt-2 text-2xl font-semibold text-white">{watchingNow}</p>
            </div>
          </div>
        </div>

        {/* Live activity feed (fake, always running) */}
        <div className="rounded-2xl border border-[#2a3358] bg-[#0c1327]/80 p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">
              Live Activity Feed
            </p>
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Live
            </span>
          </div>

          <div className="max-h-[360px] space-y-2 overflow-hidden">
            {feed.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-[#1f2a48] bg-[#131c38]/80 px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-sm text-white">{entry.username}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      entry.status === "available"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-slate-500/15 text-slate-400"
                    }`}
                  >
                    {entry.status}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                  <span>
                    visitor {entry.visitor} · {entry.region}
                  </span>
                  <span>{entry.latencyMs}ms · {entry.at}</span>
                </div>
              </div>
            ))}
          </div>

          <Link
            href="/discord/signup"
            className="mt-5 block rounded-xl bg-[#5865f2] px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#6d7bff]"
          >
            Start real scans →
          </Link>
        </div>
      </div>
    </section>
  );
}
