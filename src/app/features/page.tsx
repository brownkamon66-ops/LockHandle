import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LiveEnginePreview } from "@/components/live-engine-preview";

export const metadata = {
  title: "Features — Roblox username sniper",
  description:
    "See what the LockHandle engine does: multi-threaded workers, live results, scan modes, exports, and one-click claim for Roblox usernames.",
};

const FEATURES = [
  {
    title: "Multi-threaded workers",
    body: "Run up to 40 workers at once so the engine churns through variations instead of checking one name at a time.",
  },
  {
    title: "Real-time results and log",
    body: "Every check shows up live. Watch the running log and see available names collect as they come in.",
  },
  {
    title: "Scan modes",
    body: "Single, custom keyword, barcode, and fixed-length 3L through 6L. Pick a pattern and let it run.",
  },
  {
    title: "Found list and export",
    body: "Available names land in one list. Copy them, save the good ones, or export everything as TXT or CSV.",
  },
  {
    title: "Optional proxy rotation",
    body: "Add your own proxies if you want checks spread across more addresses. It's optional and off by default.",
  },
  {
    title: "One-click claim",
    body: "When a name is open, jump straight to it. Grabbing the name still happens on Roblox — we just point you there fast.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <SiteHeader />

      <main>
        <section className="mx-auto w-full max-w-6xl px-5 py-16 lg:px-6 lg:py-20">
          <p className="text-sm font-medium text-[var(--brand-glow)]/80">Engine</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Roblox username sniper — features
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-violet-200/75">
            A multi-threaded Roblox username scanner with single, custom, barcode, and 3L–6L
            modes. Built for finding rare and short names, with a live log and an optional
            proxy setup. Roblox only.
          </p>
        </section>

        <section className="border-t border-white/10 bg-[var(--brand-surface-2)] py-16 lg:py-20">
          <div className="mx-auto w-full max-w-6xl px-5 lg:px-6">
            <h2 className="text-2xl font-semibold tracking-tight">See the engine in action</h2>
            <p className="mt-2 max-w-2xl text-violet-200/70">
              This is the same view you get inside — running below with simulated data so you
              know exactly what to expect.
            </p>
            <div className="mt-8">
              <LiveEnginePreview />
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-16 lg:px-6 lg:py-20">
          <h2 className="text-2xl font-semibold tracking-tight">What&apos;s inside</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-white/10 bg-[var(--brand-surface-3)] p-6"
              >
                <h3 className="text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-violet-200/65">{feature.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap items-center gap-4">
            <Link
              href="/signup"
              className="rounded-lg bg-[var(--brand-purple)] px-6 py-3 font-medium text-white transition hover:bg-[var(--brand-purple-bright)]"
            >
              Start scanning
            </Link>
            <Link
              href="/free-checker"
              className="rounded-lg border border-white/15 px-6 py-3 font-medium text-violet-100 transition hover:border-white/30"
            >
              Try the free checker
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
