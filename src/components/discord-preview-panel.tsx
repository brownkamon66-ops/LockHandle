"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type DemoStatus = "Available" | "Taken";

type DemoActivity = {
  id: number;
  username: string;
  status: DemoStatus;
  latency: number;
};

const DEMO_PARTS = [
  "nova",
  "pixel",
  "lunar",
  "echo",
  "orbit",
  "vapor",
  "nexus",
  "comet",
  "ember",
  "drift",
];

const INITIAL_ACTIVITY: DemoActivity[] = [
  { id: 3, username: "nova_7q", status: "Taken", latency: 32 },
  { id: 2, username: "pixel_k4", status: "Available", latency: 27 },
  { id: 1, username: "lunar_9x", status: "Taken", latency: 41 },
];

function makeDemoActivity(id: number): DemoActivity {
  const word = DEMO_PARTS[Math.floor(Math.random() * DEMO_PARTS.length)];
  const suffix = Math.random().toString(36).slice(2, 5);

  return {
    id,
    username: `${word}_${suffix}`,
    status: Math.random() > 0.72 ? "Available" : "Taken",
    latency: 18 + Math.floor(Math.random() * 35),
  };
}

type BotAccount = {
  handle: string;
  region: string;
  checks: number;
};

const BOT_REGIONS = [
  "US-East", "US-West", "EU-West", "EU-Central", "SEA",
  "SA-East", "OCE", "JP", "US-East", "EU-West",
];

const INITIAL_BOTS: BotAccount[] = [
  "checker-01", "checker-02", "checker-03", "checker-04", "checker-05",
  "checker-06", "checker-07", "checker-08", "checker-09", "checker-10",
].map((handle, index) => ({
  handle,
  region: BOT_REGIONS[index],
  checks: 400 + Math.floor(Math.random() * 3200),
}));

export function DiscordPreviewPanel() {
  const [activity, setActivity] = useState(INITIAL_ACTIVITY);
  const [checked, setChecked] = useState(12_847);
  const [mode, setMode] = useState("Custom Word");
  const [bots, setBots] = useState<BotAccount[]>(INITIAL_BOTS);

  useEffect(() => {
    let nextId = INITIAL_ACTIVITY.length + 1;
    const timer = window.setInterval(() => {
      const entry = makeDemoActivity(nextId);
      nextId += 1;
      setActivity((current) => [entry, ...current].slice(0, 8));
      setChecked((current) => current + 1);
      setBots((current) =>
        current.map((bot) => ({
          ...bot,
          checks: bot.checks + Math.floor(Math.random() * 4),
        })),
      );
    }, 1400);

    return () => window.clearInterval(timer);
  }, []);

  const available = activity.filter((entry) => entry.status === "Available").length;

  return (
    <div className="bg-[var(--brand-bg)] p-4 text-slate-100 sm:p-6">
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.22em] text-cyan-200">
            Simulated demo data
          </p>
          <p className="mt-1 text-sm text-cyan-100/70">
            Fictional usernames and generated statuses only. No real users are shown or tracked.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3 py-1 text-xs font-semibold text-cyan-100">
          <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" />
          Demo feed live
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
              Preview configuration
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {["Single Check", "Custom Word", "Barcode", "Rescan"].map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setMode(label)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    mode === label
                      ? "border-violet-500 bg-violet-500/20 text-violet-100"
                      : "border-violet-800/50 bg-[#1d1633] text-violet-300/70 hover:border-violet-700"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs uppercase tracking-[0.18em] text-violet-300/50">
                  Demo keyword
                </p>
                <div className="rounded-lg border border-violet-800/50 bg-[#0d0f16] px-4 py-3 font-mono text-sm text-violet-100">
                  nova
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs uppercase tracking-[0.18em] text-violet-300/50">
                  Demo workers
                </p>
                <div className="rounded-lg border border-violet-800/50 bg-[#0d0f16] px-4 py-3 text-sm text-violet-100">
                  2 concurrent
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/discord/signup"
                className="rounded-xl bg-gradient-to-r from-violet-600 to-[#5865f2] px-5 py-3 text-center text-sm font-semibold text-white transition hover:brightness-110"
              >
                Get access
              </Link>
              <Link
                href="/discord/panel"
                className="rounded-xl border border-violet-600/60 bg-violet-950/30 px-5 py-3 text-center text-sm font-semibold text-violet-100 transition hover:border-violet-400"
              >
                Open real panel
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              ["Scanning", "Demo status"],
              [checked.toLocaleString(), "Generated checks"],
              [available.toString(), "Visible available"],
            ].map(([value, label]) => (
              <div
                key={label}
                className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-4"
              >
                <p className="text-lg font-semibold text-white sm:text-2xl">{value}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-violet-300/50">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
                Simulated activity
              </p>
              <p className="mt-1 text-xs text-slate-500">Fake generated usernames</p>
            </div>
            <span className="rounded-full bg-violet-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-200">
              Demo only
            </span>
          </div>
          <div className="mt-4 space-y-2" aria-live="polite">
            {activity.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-violet-900/50 bg-[#1d1633] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm font-semibold text-violet-100">
                    {entry.username}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-violet-300/40">
                    synthetic · {entry.latency}ms
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                    entry.status === "Available"
                      ? "bg-emerald-400/10 text-emerald-300"
                      : "bg-rose-400/10 text-rose-300"
                  }`}
                >
                  {entry.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
              Checker bots online
            </p>
            <p className="mt-1 text-xs text-slate-500">Simulated demo activity · not real accounts</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            {bots.length}/{bots.length} active
          </span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {bots.map((bot) => (
            <div
              key={bot.handle}
              className="rounded-xl border border-violet-900/50 bg-[#1d1633] px-3 py-3"
            >
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[#5865f2]/20 text-[10px] font-bold text-[#c3d4ff]">
                  {bot.handle.slice(-2)}
                </span>
                <span className="truncate font-mono text-xs text-violet-100">{bot.handle}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-violet-300/50">
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  online
                </span>
                <span>{bot.region}</span>
              </div>
              <p className="mt-1 text-[10px] text-violet-300/40">
                {bot.checks.toLocaleString()} checks
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
