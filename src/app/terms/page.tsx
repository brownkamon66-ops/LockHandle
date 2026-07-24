import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata = {
  title: "Terms of service",
  description: "Basic terms for using LockHandle.",
};

const SECTIONS = [
  {
    heading: "What LockHandle is",
    body: "LockHandle is an independent tool that checks whether Roblox usernames are available. We are not affiliated with, endorsed by, or connected to Roblox in any way.",
  },
  {
    heading: "Using the service",
    body: "You can use LockHandle to check and search for usernames. Please use it reasonably and don't try to abuse, overload, or break the service. We may limit or suspend accounts that do.",
  },
  {
    heading: "No guarantees",
    body: "Availability results reflect what we see at the time of a check and can change at any moment. A name showing as available doesn't guarantee you'll be able to claim it. We provide the tool as-is, without warranties.",
  },
  {
    heading: "Accounts and payment",
    body: "Some features require an account and a paid plan or credits. Starter and Pro include one 3-day free trial per account; Enterprise has no trial. After a trial ends without a subscription, paid features stop. Subscriptions bill on a normal monthly or yearly cycle only — never multiple times per day. Plans can be changed or cancelled from your account. Credits and plan terms are described on the pricing page.",
  },
  {
    heading: "Changes",
    body: "These terms are a basic starting point and may be updated as the service grows. If we make meaningful changes we'll update this page.",
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <SiteHeader />

      <main>
        <section className="mx-auto w-full max-w-3xl px-5 py-16 lg:px-6 lg:py-20">
          <h1 className="text-4xl font-semibold tracking-tight">Terms of service</h1>
          <p className="mt-3 text-sm text-violet-300/50">
            A short, plain-language summary. These are basic terms, not exhaustive legal cover.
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
