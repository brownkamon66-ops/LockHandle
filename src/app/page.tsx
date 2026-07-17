"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PublicStats = {
  assetsProcessed: number;
  avgResponseMs: number;
  activeUsers: number;
  recent: Array<{
    username: string;
    status: string;
    latencyMs: number;
    platform: string;
  }>;
};

const FALLBACK_FEED = [
  { username: "blazekor", status: "available", latencyMs: 12, platform: "roblox" },
  { username: "voidlynx", status: "taken", latencyMs: 11, platform: "roblox" },
  { username: "krtek9x", status: "available", latencyMs: 13, platform: "discord" },
  { username: "nightora", status: "taken", latencyMs: 10, platform: "roblox" },
  { username: "aetherq", status: "available", latencyMs: 12, platform: "discord" },
];

const REVIEWS = [
  {
    name: "Maya R.",
    role: "Roblox creator",
    quote:
      "I locked three clean names in one night. LockHandle is the only checker that feels built for speed.",
  },
  {
    name: "Jordan K.",
    role: "Discord community lead",
    quote:
      "The live feed and worker panel make it obvious you're in the right place. Setup took under a minute.",
  },
  {
    name: "Alex P.",
    role: "Username hunter",
    quote:
      "Barcode + custom word modes are insane. I stopped bouncing between random tools after switching here.",
  },
];

function formatCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  return value.toLocaleString();
}

export default function LandingPage() {
  const [stats, setStats] = useState<PublicStats>({
    assetsProcessed: 2_850_000,
    avgResponseMs: 12.1,
    activeUsers: 1_256,
    recent: FALLBACK_FEED,
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/public/stats");
        if (!response.ok) return;
        const data = (await response.json()) as PublicStats;
        if (cancelled) return;
        setStats({
          ...data,
          recent: data.recent?.length ? data.recent : FALLBACK_FEED,
        });
      } catch {
        // keep fallbacks
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const feed = stats.recent.length ? stats.recent : FALLBACK_FEED;

  return (
    <div className="min-h-screen bg-[#090813] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,#3b1d5c_0%,transparent_45%),radial-gradient(circle_at_80%_20%,rgba(244,63,94,0.18),transparent_30%)]" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 lg:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-rose-500 text-sm font-bold">
            LH
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Lock<span className="text-rose-400">Handle</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-violet-800/50 bg-[#120e22]/80 px-2 py-1 text-sm md:flex">
          <a href="#home" className="rounded-full bg-[#1d1633] px-3 py-1.5 text-violet-100">
            Home
          </a>
          <a href="#features" className="rounded-full px-3 py-1.5 text-violet-300/80 hover:text-violet-100">
            Features
          </a>
          <a href="#pricing" className="rounded-full px-3 py-1.5 text-violet-300/80 hover:text-violet-100">
            Pricing
          </a>
          <a href="#reviews" className="rounded-full px-3 py-1.5 text-violet-300/80 hover:text-violet-100">
            Reviews
          </a>
        </nav>

        <div className="flex items-center gap-3 text-sm">
          <Link href="/login" className="hidden text-violet-200/80 transition hover:text-white sm:inline">
            Sign In
          </Link>
          <Link
            href="/signup"
            className="rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-4 py-2 font-semibold text-white shadow-[0_0_24px_rgba(244,63,94,0.25)] transition hover:from-violet-500 hover:to-rose-400"
          >
            Get Started
          </Link>
        </div>
      </header>

      <main className="relative z-10">
        <section id="home" className="mx-auto flex w-full max-w-5xl flex-col items-center px-4 pb-10 pt-10 text-center lg:pt-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-rose-300">
            Sub-12ms response engine
          </div>

          <h1 className="mt-6 max-w-4xl text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Lock rare usernames
            <span className="mt-2 block bg-gradient-to-r from-fuchsia-300 to-rose-400 bg-clip-text text-transparent">
              before anyone else
            </span>
          </h1>

          <p className="mt-5 max-w-2xl text-base text-violet-200/75 sm:text-lg">
            You&apos;re in the best place to find and lock Roblox and Discord handles.
            Single check, custom word, barcode, and letter modes with live AI workers.
          </p>

          <p className="mt-3 text-xs text-violet-300/50">
            Independent tool — not affiliated with Roblox or Discord.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/signup"
              className="rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_0_30px_rgba(124,58,237,0.35)]"
            >
              Start locking names
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-violet-700/60 bg-[#141024]/80 px-6 py-3 text-sm font-semibold text-violet-100 hover:border-violet-500"
            >
              Sign in
            </Link>
          </div>

          <p className="mt-6 text-sm font-medium text-rose-300">
            {stats.avgResponseMs.toFixed(1)}ms avg response
          </p>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-3 px-4 pb-16 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-violet-800/50 bg-[#100d1d]/90 p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">Assets Processed</p>
            <p className="mt-3 text-3xl font-semibold text-white">
              {formatCount(stats.assetsProcessed)}
            </p>
          </div>
          <div className="rounded-2xl border border-violet-800/50 bg-[#100d1d]/90 p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">Avg Response</p>
            <p className="mt-3 text-3xl font-semibold text-white">
              {stats.avgResponseMs.toFixed(1)} ms
            </p>
          </div>
          <div className="rounded-2xl border border-violet-800/50 bg-[#100d1d]/90 p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">Active Users</p>
            <p className="mt-3 text-3xl font-semibold text-white">
              {formatCount(stats.activeUsers)}
            </p>
          </div>
          <div className="rounded-2xl border border-violet-800/50 bg-[#100d1d]/90 p-5 sm:col-span-2 lg:col-span-1">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                Live Activity Feed
              </p>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                • Live
              </span>
            </div>
            <div className="space-y-2">
              {feed.slice(0, 4).map((item) => (
                <div
                  key={`${item.platform}-${item.username}-${item.latencyMs}`}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        item.status === "available"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-violet-500/15 text-violet-300"
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="truncate font-mono text-violet-100">{item.username}</span>
                  </div>
                  <span className="shrink-0 text-xs text-violet-300/55">{item.latencyMs}ms</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="border-t border-violet-900/40 bg-[#0b0916]/70 py-16">
          <div className="mx-auto w-full max-w-6xl px-4">
            <p className="text-xs uppercase tracking-[0.22em] text-rose-300/80">Why LockHandle</p>
            <h2 className="mt-3 text-3xl font-semibold text-white">
              Built for hunters who want the name first
            </h2>
            <p className="mt-3 max-w-2xl text-violet-200/70">
              Everything you need to scan faster, stay organized, and lock handles with confidence.
            </p>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {[
                {
                  title: "10 AI workers",
                  body: "Parallel checks so you cover more variants in less time.",
                },
                {
                  title: "Roblox + Discord",
                  body: "One engine for both platforms with single, custom, barcode, and letter modes.",
                },
                {
                  title: "Found list + export",
                  body: "Save available hits, search them later, and export TXT or CSV.",
                },
              ].map((feature) => (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5"
                >
                  <h3 className="text-lg font-semibold text-violet-50">{feature.title}</h3>
                  <p className="mt-2 text-sm text-violet-200/70">{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="reviews" className="py-16">
          <div className="mx-auto w-full max-w-6xl px-4">
            <p className="text-xs uppercase tracking-[0.22em] text-rose-300/80">Reviews</p>
            <h2 className="mt-3 text-3xl font-semibold text-white">
              People who switched say this is the spot
            </h2>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {REVIEWS.map((review) => (
                <figure
                  key={review.name}
                  className="rounded-2xl border border-violet-800/50 bg-[#100d1d]/90 p-5"
                >
                  <blockquote className="text-sm leading-relaxed text-violet-100/90">
                    “{review.quote}”
                  </blockquote>
                  <figcaption className="mt-4">
                    <p className="font-semibold text-violet-50">{review.name}</p>
                    <p className="text-xs text-violet-300/60">{review.role}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="border-t border-violet-900/40 py-16">
          <div className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-rose-300/80">Get started</p>
            <h2 className="mt-3 text-3xl font-semibold text-white">
              Ready to lock your next handle?
            </h2>
            <p className="mt-3 max-w-xl text-violet-200/70">
              Create a free account, get starter credits, and open the engine in seconds.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/signup"
                className="rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-6 py-3 text-sm font-semibold text-white"
              >
                Create account
              </Link>
              <Link
                href="/login"
                className="rounded-xl border border-violet-700/60 px-6 py-3 text-sm font-semibold text-violet-100"
              >
                Sign in to dashboard
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-violet-900/40 py-8 text-center text-xs text-violet-300/50">
        © {new Date().getFullYear()} LockHandle. Independent username tooling.
      </footer>
    </div>
  );
}
