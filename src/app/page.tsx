"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LiveCheckerDemo } from "@/components/live-checker-demo";
import { SiteFooter } from "@/components/site-footer";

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
  { username: "krtek9x", status: "available", latencyMs: 13, platform: "roblox" },
  { username: "nightora", status: "taken", latencyMs: 10, platform: "roblox" },
  { username: "aetherq", status: "available", latencyMs: 12, platform: "roblox" },
];

const FAQS = [
  {
    q: "Do I need my Roblox password?",
    a: "No. LockHandle only checks whether a name is available on the public side. We never ask for your password or session token, and you should never give one to a tool like this.",
  },
  {
    q: "How does the checking actually work?",
    a: "You pick a pattern — a single name, a keyword with random filler, a barcode, or a fixed letter count. LockHandle runs a batch of Roblox checks and shows you what's open as it goes.",
  },
  {
    q: "What happens when I find a name?",
    a: "It shows up in your found list. You can copy it, save it for later, or export the whole list as TXT or CSV. Grabbing the name itself still happens on Roblox.",
  },
  {
    q: "Is this affiliated with Roblox?",
    a: "No, it's an independent tool. We're not connected to Roblox.",
  },
];

function formatCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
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
    <div className="min-h-screen bg-[var(--brand-bg)] text-[var(--foreground)]">
      <header className="absolute inset-x-0 top-0 z-30 border-b border-white/5 bg-black/25 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/lockhandle-logo.png"
              alt="LockHandle"
              width={36}
              height={36}
              priority
              className="h-9 w-9 rounded-lg object-cover"
            />
            <span className="text-lg font-semibold tracking-tight text-white">LockHandle</span>
          </Link>

          <nav className="hidden max-w-full items-center gap-6 overflow-x-auto text-sm text-[var(--brand-lavender)]/80 md:flex lg:gap-8">
            <a href="#how" className="whitespace-nowrap hover:text-white">How it works</a>
            <Link href="/free-checker" className="whitespace-nowrap hover:text-white">Checker</Link>
            <Link href="/live-drops" className="whitespace-nowrap hover:text-white">Live drops</Link>
            <Link href="/features" className="whitespace-nowrap hover:text-white">Features</Link>
            <Link href="/pricing" className="whitespace-nowrap hover:text-white">Pricing</Link>
            <Link href="/guides" className="whitespace-nowrap hover:text-white">Guides</Link>
          </nav>

          <div className="flex items-center gap-4 text-sm">
            <Link href="/login" className="text-[var(--brand-lavender)]/80 hover:text-white">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-[var(--brand-purple)] px-4 py-2 font-medium text-white transition hover:bg-[var(--brand-purple-bright)]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="lh-hero" aria-label="LockHandle">
          <Image
            src="/brand/lockhandle-hero.png"
            alt="LockHandle"
            fill
            priority
            sizes="100vw"
            className="lh-hero__media"
          />
          <div className="lh-hero__scrim" aria-hidden="true" />

          <div className="lh-hero__content relative z-10 mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-end px-5 pb-14 pt-28 sm:pb-20 lg:px-6">
            <h1 className="max-w-xl text-3xl font-semibold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl">
              Grab the username before someone else does.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-[var(--brand-lavender)]/85 sm:text-lg">
              LockHandle checks Roblox usernames for you and tells you what&apos;s still open.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/signup"
                className="lh-hero__cta-primary rounded-lg bg-[var(--brand-purple)] px-6 py-3 font-medium text-white hover:bg-[var(--brand-purple-bright)]"
              >
                Get started
              </Link>
              <a
                href="#how"
                className="rounded-lg border border-white/20 bg-black/30 px-6 py-3 font-medium text-white/95 backdrop-blur-sm transition hover:border-[var(--brand-glow)]/50 hover:bg-black/45"
              >
                See how it works
              </a>
            </div>
          </div>
        </section>

        <section className="border-t border-white/10 bg-[var(--brand-surface)] py-16">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 lg:grid-cols-[1.05fr_0.95fr] lg:px-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Live on the wire</h2>
              <p className="mt-3 max-w-lg text-violet-200/70">
                Independent tool. No password or login token needed. Search one name, or let it run
                through hundreds of variations while you do something else.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-surface-2)] p-5 sm:p-6">
              <div className="flex items-center justify-between text-sm text-violet-300/70">
                <span>Live activity</span>
                <span className="flex items-center gap-2 text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  running
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-4 border-y border-white/10 py-5">
                <div>
                  <p className="text-2xl font-semibold">{stats.avgResponseMs.toFixed(0)}ms</p>
                  <p className="mt-1 text-xs text-violet-300/60">avg check</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold">{formatCount(stats.activeUsers)}</p>
                  <p className="mt-1 text-xs text-violet-300/60">people online</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold">{formatCount(stats.assetsProcessed)}</p>
                  <p className="mt-1 text-xs text-violet-300/60">names checked</p>
                </div>
              </div>

              <div className="mt-5 space-y-1">
                {feed.slice(0, 5).map((item, index) => (
                  <div
                    key={`${item.platform}-${item.username}-${item.latencyMs}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-sm odd:bg-white/[0.03]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-violet-100">{item.username}</span>
                      <span className="text-xs capitalize text-violet-300/50">{item.platform}</span>
                    </div>
                    <span
                      className={
                        item.status === "available"
                          ? "text-sm text-emerald-300"
                          : "text-sm text-violet-300/50"
                      }
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="how" className="border-t border-white/10 bg-[var(--brand-surface-2)] py-20">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-6">
            <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
            <p className="mt-3 max-w-2xl text-violet-200/70">
              You pick a name or a pattern, and LockHandle runs the checks. Here&apos;s the
              same thing you&apos;d see inside — running live below with sample usernames.
            </p>

            <div className="mt-12 grid items-start gap-12 lg:grid-cols-2">
              <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
                <div>
                  <h3 className="text-lg font-semibold">Check any name, fast</h3>
                  <p className="mt-2 text-sm leading-relaxed text-violet-200/65">
                    Type a Roblox username and get an answer right away. Most
                    checks come back in around a tenth of a second.
                  </p>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Scan in bulk</h3>
                  <p className="mt-2 text-sm leading-relaxed text-violet-200/65">
                    Single, custom keyword, barcode, and 3–6 letter modes. Set it running
                    and let the workers churn through variations for you.
                  </p>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Keep what you find</h3>
                  <p className="mt-2 text-sm leading-relaxed text-violet-200/65">
                    Available names collect in one list. Save the good ones, copy them, or
                    export everything as TXT or CSV.
                  </p>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Watch it live</h3>
                  <p className="mt-2 text-sm leading-relaxed text-violet-200/65">
                    A running log shows every check as it happens, so you always know what
                    the engine is doing and how it&apos;s going.
                  </p>
                </div>
              </div>

              <LiveCheckerDemo />
            </div>
          </div>
        </section>

        <section id="faq" className="border-t border-white/10 bg-[var(--brand-bg)] py-20">
          <div className="mx-auto w-full max-w-3xl px-5 lg:px-6">
            <h2 className="text-3xl font-semibold tracking-tight">Questions people ask</h2>
            <div className="mt-8 divide-y divide-white/10">
              {FAQS.map((item) => (
                <div key={item.q} className="py-6">
                  <h3 className="font-medium text-violet-50">{item.q}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-violet-200/65">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
