import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata = {
  title: "Privacy policy",
  description: "How LockHandle handles your data.",
};

const SECTIONS = [
  {
    heading: "What we collect",
    body: "If you create an account, we store what's needed to run it — like your email and login details. When you use the checker, we keep basic usage data such as how many checks you've run so plans and credits work correctly.",
  },
  {
    heading: "What we don't ask for",
    body: "We never ask for your Roblox password or session token, and you should never give one to a tool like this. Checking availability doesn't require access to your account.",
  },
  {
    heading: "How we use data",
    body: "We use your data to run your account, provide the checker, handle billing, and keep the service working and secure. We don't sell your personal information.",
  },
  {
    heading: "Cookies",
    body: "We use cookies for essential things like keeping you signed in. We keep this to what's needed for the site to function.",
  },
  {
    heading: "Your choices",
    body: "You can update or delete your account information. If you'd like your data removed, get in touch and we'll take care of it.",
  },
  {
    heading: "Changes",
    body: "This is a basic privacy policy and may be updated over time. Any meaningful changes will be reflected here.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <SiteHeader />

      <main>
        <section className="mx-auto w-full max-w-3xl px-5 py-16 lg:px-6 lg:py-20">
          <h1 className="text-4xl font-semibold tracking-tight">Privacy policy</h1>
          <p className="mt-3 text-sm text-violet-300/50">
            A short, plain-language summary of how we handle your data. This is a basic policy.
          </p>

          <div className="mt-10 space-y-8">
            {SECTIONS.map((section) => (
              <div key={section.heading}>
                <h2 className="text-lg font-semibold">{section.heading}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-violet-200/75">
                  {section.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
