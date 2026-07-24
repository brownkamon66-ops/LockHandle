"use client";

import { useState } from "react";
import { TRIAL_DAYS } from "@/lib/plans";
import Link from "next/link";

type BillingPeriod = "monthly" | "yearly";

const SUBSCRIPTION_TIERS = [
  {
    name: "Starter",
    description: "For casual name hunting",
    monthlyPrice: 9.99,
    yearlyPrice: 99.99,
    features: [
      "5,000 credits/month",
      "2 AI workers",
      "Single & barcode scan modes",
      "Base support",
      "Roblox checker only",
    ],
    popular: false,
    trialEligible: true,
  },
  {
    name: "Pro",
    description: "For people hunting seriously",
    monthlyPrice: 49.99,
    yearlyPrice: 249.99,
    features: [
      "15,000 credits/month",
      "15 AI workers",
      "Single, barcode, 4L & 5L scan modes",
      "Priority support",
      "Roblox checker only",
    ],
    popular: true,
    trialEligible: true,
  },
  {
    name: "Enterprise",
    description: "For teams and heavy use",
    monthlyPrice: 99.99,
    yearlyPrice: 399.99,
    features: [
      "200,000 credits/month",
      "All AI workers",
      "All scan modes",
      "24/7 support",
      "Roblox & Discord checkers",
      "No API access or team management",
      "Team / reseller access — contact us",
    ],
    popular: false,
    trialEligible: false,
  },
];

const CREDIT_PACKAGES = [
  { name: "Starter Pack", credits: 1000, price: 9.99, bonus: 0 },
  { name: "Standard Pack", credits: 5000, price: 39.99, bonus: 500 },
  { name: "Pro Pack", credits: 10000, price: 69.99, bonus: 1500 },
  { name: "Enterprise Pack", credits: 25000, price: 149.99, bonus: 5000 },
];

function Check() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="mt-0.5 h-4 w-4 shrink-0 text-violet-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PricingSection() {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>("monthly");

  return (
    <section id="pricing" className="border-t border-white/10 bg-[var(--brand-surface-2)] py-20 text-violet-50">
      <div className="mx-auto w-full max-w-6xl px-5 lg:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Simple pricing</h2>
            <p className="mt-3 max-w-md text-violet-200/70">
              Try Starter or Pro free for {TRIAL_DAYS} days. Enterprise is purchase-only — no
              trial.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 self-start rounded-lg border border-white/10 p-1 text-sm">
            <button
              type="button"
              onClick={() => setBillingPeriod("monthly")}
              className={`rounded-md px-3 py-1.5 transition ${
                billingPeriod === "monthly"
                  ? "bg-[var(--brand-purple)] text-white"
                  : "text-violet-300/70 hover:text-violet-100"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingPeriod("yearly")}
              className={`rounded-md px-3 py-1.5 transition ${
                billingPeriod === "yearly"
                  ? "bg-[var(--brand-purple)] text-white"
                  : "text-violet-300/70 hover:text-violet-100"
              }`}
            >
              Yearly <span className="text-xs opacity-80">(save ~17%)</span>
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {SUBSCRIPTION_TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`relative flex flex-col rounded-2xl border bg-[var(--brand-surface-3)] p-6 ${
                tier.popular ? "border-[var(--brand-purple)]" : "border-white/10"
              }`}
            >
              {tier.popular && (
                <span className="absolute right-5 top-6 rounded-full bg-[var(--brand-purple)]/20 px-2.5 py-1 text-xs font-medium text-[var(--brand-lavender)]">
                  Most popular
                </span>
              )}
              <h3 className="text-lg font-semibold">{tier.name}</h3>
              <p className="mt-1 text-sm text-violet-200/60">{tier.description}</p>
              <div className="mt-5">
                <span className="text-4xl font-semibold">
                  ${billingPeriod === "monthly" ? tier.monthlyPrice : tier.yearlyPrice}
                </span>
                <span className="text-violet-300/60">
                  /{billingPeriod === "monthly" ? "mo" : "yr"}
                </span>
              </div>

              <ul className="mt-6 space-y-3 text-sm text-violet-100/80">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check />
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="mt-7 space-y-2">
                {tier.trialEligible ? (
                  <Link
                    href={`/checkout?plan=${encodeURIComponent(tier.name)}&trial=1`}
                    className={`block rounded-lg px-4 py-3 text-center text-sm font-medium transition ${
                      tier.popular
                        ? "bg-[var(--brand-purple)] text-white hover:bg-[var(--brand-purple-bright)]"
                        : "border border-white/15 text-violet-100 hover:border-white/30"
                    }`}
                  >
                    Start {TRIAL_DAYS}-day trial
                  </Link>
                ) : (
                  <p className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-center text-xs leading-5 text-violet-200/55">
                    No free trial on Enterprise. Contact us for team / reseller access.
                  </p>
                )}
                <Link
                  href={`/checkout?plan=${encodeURIComponent(tier.name)}&billing=${billingPeriod}`}
                  className={`block rounded-lg px-4 py-2.5 text-center text-sm font-medium transition ${
                    tier.trialEligible
                      ? "text-violet-200/70 hover:text-violet-100"
                      : "border border-white/15 text-violet-100 hover:border-white/30"
                  }`}
                >
                  {tier.trialEligible ? `Or subscribe to ${tier.name}` : `Choose ${tier.name}`}
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-16">
          <h3 className="text-xl font-semibold">Or just buy credits</h3>
          <p className="mt-2 text-sm text-violet-200/60">
            One-time top-ups if you don&apos;t want a subscription. They don&apos;t expire.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CREDIT_PACKAGES.map((pkg) => (
              <div
                key={pkg.name}
                className="flex flex-col rounded-2xl border border-white/10 bg-[var(--brand-surface-3)] p-5"
              >
                <p className="text-sm text-violet-200/60">{pkg.name}</p>
                <p className="mt-2">
                  <span className="text-2xl font-semibold">{pkg.credits.toLocaleString()}</span>
                  <span className="text-violet-300/60"> credits</span>
                </p>
                {pkg.bonus > 0 && (
                  <p className="mt-1 text-sm text-emerald-300">
                    +{pkg.bonus.toLocaleString()} free
                  </p>
                )}
                <p className="mt-4 text-lg font-semibold">${pkg.price}</p>
                <Link
                  href={`/checkout?package=${encodeURIComponent(pkg.name)}&billing=one-time`}
                  className="mt-4 block rounded-lg border border-white/15 px-4 py-2 text-center text-sm font-medium text-violet-100 transition hover:border-white/30"
                >
                  Buy
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 grid gap-x-10 gap-y-6 text-sm sm:grid-cols-2">
          <div>
            <h4 className="font-medium">What&apos;s a credit?</h4>
            <p className="mt-1.5 text-violet-200/60">
              One credit covers one username check. Plans refill each month; top-up credits
              stick around until you use them.
            </p>
          </div>
          <div>
            <h4 className="font-medium">Can I try before paying?</h4>
            <p className="mt-1.5 text-violet-200/60">
              Yes — one {TRIAL_DAYS}-day Starter or Pro trial per account. After it ends
              without a subscription, paid features fall back to Free. If you subscribe,
              billing is a normal monthly or yearly cycle only.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
