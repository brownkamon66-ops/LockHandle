import Link from "next/link";
import { DiscordPreviewPanel } from "@/components/discord-preview-panel";

export function DiscordMarketingPage() {
  return (
    <div className="min-h-screen bg-[#03070f] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,_rgba(96,72,255,0.22),_transparent_32%),radial-gradient(circle_at_80%_20%,rgba(47,176,255,0.14),transparent_30%)]" />
      <main className="relative z-10 mx-auto flex max-w-7xl flex-col gap-10 px-4 py-8 lg:px-8">
        <header className="flex flex-col gap-6 rounded-[2rem] border border-[#2c3150] bg-[#070c1c]/90 p-6 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-3xl bg-gradient-to-br from-[#5c6fff] to-[#2ff6ff] text-sm font-bold text-slate-950">
              DS
            </div>
            <div>
              <p className="text-xl font-semibold tracking-tight text-white">DiscordSniper</p>
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                Discord username intelligence
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
            <a href="#dashboard" className="transition hover:text-white">Preview</a>
            <Link href="/discord/panel" className="transition hover:text-white">
              Open real panel
            </Link>
            <Link href="/app" className="font-semibold text-violet-200 transition hover:text-white">
              ← Roblox Sniper
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/discord/login"
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 transition hover:bg-white/10"
            >
              Sign in
            </Link>
            <Link
              href="/discord/signup"
              className="rounded-full bg-[#4f5af8] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#6d7bff]"
            >
              Get access
            </Link>
          </div>
        </header>

        <section
          id="product"
          className="rounded-[2rem] border border-[#232b4d] bg-[#070c1d]/90 px-8 py-12 shadow-[0_0_60px_rgba(0,0,0,0.22)]"
        >
          <div className="max-w-3xl">
            <span className="inline-flex rounded-full border border-[#5865f2]/30 bg-[#5865f2]/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.32em] text-[#c3d4ff]">
              Discord username intelligence
            </span>
            <h1 className="mt-6 text-5xl font-semibold tracking-tight text-white sm:text-6xl">
              Explore the workflow. Unlock the real panel.
            </h1>
            <p className="mt-5 text-lg leading-8 text-slate-300">
              Preview DiscordSniper&apos;s scan controls, statistics, and activity experience
              with clearly labeled synthetic demo data.
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              href="/discord/signup"
              className="inline-flex items-center justify-center rounded-full bg-[#5865f2] px-6 py-4 text-base font-semibold text-white transition hover:bg-[#4b5efc]"
            >
              Get access
            </Link>
            <a
              href="#dashboard"
              className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-6 py-4 text-base font-semibold text-white transition hover:bg-white/10"
            >
              Open dashboard preview
            </a>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {[
              ["40", "parallel threads"],
              ["10", "scan modes"],
              ["<50ms", "target latency"],
            ].map(([value, label]) => (
              <div
                key={label}
                className="rounded-[1.5rem] border border-[#2f3a63] bg-[#0f1632]/80 px-6 py-5 text-center"
              >
                <p className="text-4xl font-semibold text-white">{value}</p>
                <p className="mt-2 text-sm uppercase tracking-[0.22em] text-slate-400">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="dashboard"
          className="overflow-hidden rounded-[2rem] border border-[#232b4d] bg-[#07111f]/90 shadow-[0_0_50px_rgba(0,0,0,0.2)]"
        >
          <div className="flex flex-col gap-4 border-b border-[#232b4d] px-8 py-7 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.28em] text-[#8e9cff]">
                Product preview
              </p>
              <h2 className="mt-3 text-3xl font-semibold text-white">
                DiscordSniper dashboard demo
              </h2>
            </div>
            <Link
              href="/discord/panel"
              className="w-fit rounded-full border border-[#5865f2]/50 bg-[#5865f2]/10 px-5 py-2 text-sm font-semibold text-[#c3d4ff] transition hover:bg-[#5865f2]/20"
            >
              Open real panel
            </Link>
          </div>
          <DiscordPreviewPanel />
        </section>
      </main>
    </div>
  );
}
