import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LiveDropsFeed } from "@/components/live-drops-feed";

export const metadata = {
  title: "Live drops — recently available Roblox usernames",
  description:
    "A live feed of Roblox usernames that have recently opened up, including short 3L–5L names. Simulated demo data.",
};

export default function LiveDropsPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <SiteHeader />

      <main>
        <section className="mx-auto w-full max-w-4xl px-5 py-16 lg:px-6 lg:py-20">
          <p className="text-sm font-medium text-violet-300/70">Live drops</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Names opening up, in real time
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-violet-200/75">
            Roblox usernames free up all the time. Here&apos;s a running feed of ones that have
            recently come available — short names get snapped up fast, so speed matters.
          </p>
          <p className="mt-3 text-sm text-violet-300/50">
            This feed shows simulated demo data. Sign up to run the real engine on live Roblox
            names.
          </p>

          <div className="mt-8">
            <LiveDropsFeed />
          </div>

          <div className="mt-10 rounded-2xl border border-white/10 bg-[#161022] p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Want the real thing?</h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-violet-200/65">
              Set up a scan, let the workers run, and grab names the moment they open. Available
              names collect in your found list ready to claim.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500"
              >
                Sign up
              </Link>
              <Link
                href="/features"
                className="rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-violet-100 transition hover:border-white/30"
              >
                See the engine
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
