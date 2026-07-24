import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FreeCheckerForm } from "@/components/free-checker-form";

export const metadata = {
  title: "Free Roblox username checker",
  description:
    "Check whether a Roblox username is available with a live Roblox lookup, then sign up for full multi-threaded scanning.",
};

export default function FreeCheckerPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <SiteHeader />

      <main>
        <section className="mx-auto w-full max-w-2xl px-5 py-16 lg:px-6 lg:py-24">
          <p className="text-sm font-medium text-violet-300/70">Free checker</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Check a Roblox username
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-violet-200/75">
            Type a name and we&apos;ll check it against Roblox. Sign up to run bulk scans and
            exports with the full engine.
          </p>

          <div className="mt-8">
            <FreeCheckerForm />
          </div>

          <p className="mt-6 text-sm text-violet-300/50">
            Independent tool. No password or login token needed. Not affiliated with Roblox.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
