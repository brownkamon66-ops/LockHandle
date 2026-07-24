"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, use, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { TRIAL_DAYS, formatTrialEndDate } from "@/lib/plans";

type CheckoutSearchParams = Promise<{
  plan?: string | string[];
  package?: string | string[];
  billing?: string | string[];
  trial?: string | string[];
}>;

const PLANS = {
  Starter: { monthly: 9.99, yearly: 99.99, trialEligible: true },
  Pro: { monthly: 49.99, yearly: 249.99, trialEligible: true },
  Enterprise: { monthly: 99.99, yearly: 399.99, trialEligible: false },
} as const;

const PACKAGES = {
  "Starter Pack": { credits: 1_000, bonus: 0, price: 9.99 },
  "Standard Pack": { credits: 5_000, bonus: 500, price: 39.99 },
  "Pro Pack": { credits: 10_000, bonus: 1_500, price: 69.99 },
  "Enterprise Pack": { credits: 25_000, bonus: 5_000, price: 149.99 },
} as const;

const inputClass =
  "w-full rounded-xl border border-white/12 bg-[#12101c] px-4 py-3 text-violet-50 outline-none transition placeholder:text-violet-300/35 focus:border-violet-400/50 focus:bg-[#161322] focus:ring-2 focus:ring-violet-500/20";

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function nextPaymentDate(billing: "monthly" | "yearly") {
  const date = new Date();
  if (billing === "yearly") {
    date.setFullYear(date.getFullYear() + 1);
  } else {
    date.setMonth(date.getMonth() + 1);
  }
  return date;
}

function formatPaymentDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function CheckoutPage({
  searchParams,
}: {
  searchParams: CheckoutSearchParams;
}) {
  const query = use(searchParams);
  const router = useRouter();
  const { data: session, status, update } = useSession();
  const requestedPlan = firstValue(query.plan);
  const requestedPackage = firstValue(query.package);
  const requestedBilling = firstValue(query.billing);
  const wantsTrial = firstValue(query.trial) === "1";

  const planName =
    requestedPlan && Object.hasOwn(PLANS, requestedPlan)
      ? (requestedPlan as keyof typeof PLANS)
      : undefined;
  const packageName =
    requestedPackage && Object.hasOwn(PACKAGES, requestedPackage)
      ? (requestedPackage as keyof typeof PACKAGES)
      : undefined;
  const billing =
    planName && (requestedBilling === "monthly" || requestedBilling === "yearly")
      ? requestedBilling
      : planName
        ? "monthly"
        : "one-time";

  const selectedPlan = planName ? PLANS[planName] : undefined;
  const selectedPackage = packageName ? PACKAGES[packageName] : undefined;
  const itemName = planName ?? packageName ?? "Starter";
  const price = selectedPlan
    ? selectedPlan[billing as "monthly" | "yearly"]
    : selectedPackage?.price ?? PLANS.Starter.monthly;
  const isCreditPackage = Boolean(selectedPackage);
  const isRecurring = billing === "monthly" || billing === "yearly";
  const renewsOn = isRecurring
    ? formatPaymentDate(nextPaymentDate(billing))
    : null;
  const trialEligible = Boolean(
    wantsTrial && planName && PLANS[planName].trialEligible,
  );
  const [notice, setNotice] = useState("");
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [trialLoading, setTrialLoading] = useState(false);
  const [subscribeLoading, setSubscribeLoading] = useState(false);
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);

  async function startTrial() {
    if (!planName || !PLANS[planName].trialEligible) return;
    setTrialLoading(true);
    setNotice("");

    const trialReturn = `/checkout?plan=${encodeURIComponent(planName)}&trial=1`;

    if (status !== "authenticated") {
      router.push(`/signup?next=${encodeURIComponent(trialReturn)}`);
      setTrialLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planName }),
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
        trialEndsAt?: string;
        code?: string;
      };

      if (!response.ok) {
        if (data.code === "auth_required") {
          router.push(`/login?next=${encodeURIComponent(trialReturn)}`);
          return;
        }
        setNotice(data.error || "Could not start trial.");
        return;
      }

      setTrialEndsAt(data.trialEndsAt ?? null);
      setNotice(data.message || `${planName} ${TRIAL_DAYS}-day trial activated.`);
      await update();
      router.push("/app");
      router.refresh();
    } catch {
      setNotice("Could not start trial.");
    } finally {
      setTrialLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentConfirmed) {
      setNotice("Confirm that you want to make this payment before continuing.");
      return;
    }

    // Credit packs stay preview-only until Stripe is wired.
    if (isCreditPackage || !planName) {
      setNotice(
        "Payment processing is not configured yet. Your card was not charged and no order was created.",
      );
      return;
    }

    if (status !== "authenticated") {
      router.push(
        `/signup?next=${encodeURIComponent(
          `/checkout?plan=${encodeURIComponent(planName)}&billing=${billing}`,
        )}`,
      );
      return;
    }

    setSubscribeLoading(true);
    setNotice("");
    try {
      const response = await fetch("/api/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planName, billing }),
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
        subscriptionNextBillAt?: string;
      };
      if (!response.ok) {
        setNotice(data.error || "Could not record subscription preview.");
        return;
      }
      setNotice(
        data.message ||
          "Preview: would start normal monthly/yearly subscription billing. No charge was made.",
      );
      await update();
    } catch {
      setNotice("Could not record subscription preview.");
    } finally {
      setSubscribeLoading(false);
    }
  }

  const detailLine = trialEligible
    ? `${TRIAL_DAYS}-day free trial`
    : isCreditPackage
      ? `${selectedPackage?.credits.toLocaleString()} credits${
          selectedPackage?.bonus
            ? ` + ${selectedPackage.bonus.toLocaleString()} bonus`
            : ""
        }`
      : `${billing} plan`;

  return (
    <main className="checkout-shell relative min-h-screen overflow-hidden text-violet-50">
      <div className="checkout-glow checkout-glow--a" aria-hidden="true" />
      <div className="checkout-glow checkout-glow--b" aria-hidden="true" />
      <div className="checkout-grain" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 py-6 sm:px-8 lg:py-10">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/#pricing"
            className="text-sm text-violet-300/70 transition hover:text-violet-100"
          >
            ← Change selection
          </Link>
          <Link
            href="/"
            className="text-sm text-violet-300/50 transition hover:text-violet-200"
          >
            Home
          </Link>
        </div>

        <div className="checkout-rise flex flex-1 flex-col justify-center py-10 lg:py-14">
          <header className="max-w-2xl">
            <Link href="/" className="group inline-flex items-center gap-4">
              <Image
                src="/lockhandle-logo.png"
                alt=""
                width={72}
                height={72}
                priority
                className="h-14 w-14 rounded-2xl object-cover shadow-[0_12px_40px_rgba(91,33,182,0.35)] transition duration-500 group-hover:scale-[1.03] sm:h-16 sm:w-16"
              />
              <span>
                <span className="block text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                  LockHandle
                </span>
                <span className="mt-1 block text-sm text-violet-200/60">
                  {trialEligible ? "Start your free trial" : "Secure checkout"}
                </span>
              </span>
            </Link>
            <h1 className="sr-only">Complete your LockHandle order</h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-violet-200/70 sm:text-lg">
              {trialEligible
                ? `Activate ${itemName} for ${TRIAL_DAYS} days with full plan limits — no card required. One trial per account.`
                : planName === "Enterprise"
                  ? "Enterprise is purchase-only — no free trial. Contact us for team / reseller access, or continue to pay when payment is connected."
                  : `Pay for ${itemName} and you’re set. Card details stay on this page — nothing is charged until payment is connected.`}
            </p>
          </header>

          {trialEligible ? (
            <div className="mt-10 grid items-start gap-10 lg:mt-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
              <div className="checkout-panel space-y-6 rounded-2xl border border-white/10 bg-[#0b0a16]/75 p-5 backdrop-blur-sm sm:p-7">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/55">
                    Free trial
                  </p>
                  <p className="mt-3 text-2xl font-semibold text-white">{itemName}</p>
                  <p className="mt-2 text-sm leading-6 text-violet-200/65">
                    Full {itemName} checker access for {TRIAL_DAYS} days. After that,
                    paid features stop unless you subscribe (normal monthly/yearly
                    billing — never twice-daily charges). No card required to start.
                  </p>
                </div>

                {status === "authenticated" ? (
                  <p className="text-sm text-violet-200/55">
                    Signed in as {session?.user?.email ?? "your account"}
                  </p>
                ) : (
                  <p className="text-sm text-violet-200/55">
                    Sign in or create an account to start the trial.
                  </p>
                )}

                <button
                  type="button"
                  disabled={trialLoading}
                  onClick={() => void startTrial()}
                  className="w-full rounded-xl bg-[var(--brand-purple)] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[var(--brand-purple-bright)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-glow)] disabled:opacity-60"
                >
                  {trialLoading
                    ? "Starting trial…"
                    : status === "authenticated"
                      ? `Start ${TRIAL_DAYS}-day ${itemName} trial`
                      : "Create account to start trial"}
                </button>

                {notice ? (
                  <p
                    role="status"
                    className="rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 py-3 text-sm leading-6 text-violet-100"
                  >
                    {notice}
                    {trialEndsAt ? (
                      <> Ends {formatTrialEndDate(trialEndsAt)}.</>
                    ) : null}
                  </p>
                ) : null}

                <Link
                  href={`/checkout?plan=${encodeURIComponent(itemName)}&billing=${billing}`}
                  className="block text-center text-sm text-violet-300/65 transition hover:text-violet-100"
                >
                  Or subscribe to {itemName} instead
                </Link>
              </div>

              <aside className="checkout-rise-delay lg:sticky lg:top-10">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/50">
                  Your trial
                </p>
                <div className="mt-4 border-t border-white/10 pt-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <p className="text-2xl font-semibold tracking-tight text-white">
                        {itemName}
                      </p>
                      <p className="mt-1 text-sm capitalize text-violet-200/55">
                        {detailLine}
                      </p>
                    </div>
                    <p className="text-xl font-semibold tabular-nums text-violet-100">
                      $0.00
                    </p>
                  </div>
                </div>
                <div className="mt-6 flex items-end justify-between border-t border-white/10 pt-5">
                  <span className="text-sm text-violet-200/60">Due today</span>
                  <span className="text-3xl font-semibold tracking-tight tabular-nums text-white">
                    $0.00
                  </span>
                </div>
                <p className="mt-6 text-sm leading-6 text-violet-200/55">
                  One trial per account. Enterprise is not eligible.
                </p>
              </aside>
            </div>
          ) : (
            <div className="mt-10 grid items-start gap-10 lg:mt-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
              <form
                id="checkout-form"
                onSubmit={handleSubmit}
                className="checkout-panel space-y-7 rounded-2xl border border-white/10 bg-[#0b0a16]/75 p-5 backdrop-blur-sm sm:p-7"
              >
                <fieldset className="space-y-3">
                  <legend className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/55">
                    Contact
                  </legend>
                  <label className="block">
                    <span className="mb-2 block text-sm text-violet-100/90">Email</span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      className={inputClass}
                    />
                  </label>
                </fieldset>

                <fieldset className="space-y-3">
                  <legend className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/55">
                    Payment
                  </legend>
                  <label className="block">
                    <span className="mb-2 block text-sm text-violet-100/90">Name on card</span>
                    <input
                      type="text"
                      required
                      autoComplete="cc-name"
                      placeholder="Full name"
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm text-violet-100/90">Card number</span>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="0000 0000 0000 0000"
                      className={`${inputClass} font-mono`}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      <span className="mb-2 block text-sm text-violet-100/90">Expiry</span>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        placeholder="MM / YY"
                        className={`${inputClass} font-mono`}
                      />
                    </label>
                    <label>
                      <span className="mb-2 block text-sm text-violet-100/90">CVC</span>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        placeholder="123"
                        className={`${inputClass} font-mono`}
                      />
                    </label>
                  </div>
                </fieldset>

                <button
                  type="submit"
                  disabled={!paymentConfirmed || subscribeLoading}
                  aria-disabled={!paymentConfirmed || subscribeLoading}
                  className="w-full rounded-xl bg-[var(--brand-purple)] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[var(--brand-purple-bright)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-glow)] disabled:cursor-not-allowed disabled:bg-[var(--brand-purple)]/35 disabled:text-white/50 disabled:hover:bg-[var(--brand-purple)]/35"
                >
                  {subscribeLoading
                    ? "Saving…"
                    : `Pay $${price.toFixed(2)}`}
                </button>
                {!paymentConfirmed ? (
                  <p className="text-xs text-violet-300/45">
                    Confirm the payment below to enable submit.
                  </p>
                ) : null}

                {notice ? (
                  <p
                    role="status"
                    className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-amber-100"
                  >
                    {notice}
                  </p>
                ) : null}

                <p className="text-xs leading-5 text-violet-300/45">
                  Preview checkout — Stripe is not configured. Submitting a plan records a
                  normal monthly/yearly subscription preview (next bill date stored). Your
                  card is not charged. Twice-daily or other abusive billing is not used.
                </p>
              </form>

              <aside className="checkout-rise-delay lg:sticky lg:top-10">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/50">
                  Your order
                </p>
                <div className="mt-4 border-t border-white/10 pt-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <p className="text-2xl font-semibold tracking-tight text-white">
                        {itemName}
                      </p>
                      <p className="mt-1 text-sm capitalize text-violet-200/55">{detailLine}</p>
                    </div>
                    <p className="text-xl font-semibold tabular-nums text-violet-100">
                      ${price.toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="mt-6 flex items-end justify-between border-t border-white/10 pt-5">
                  <span className="text-sm text-violet-200/60">Total due today</span>
                  <span className="text-3xl font-semibold tracking-tight tabular-nums text-white">
                    ${price.toFixed(2)}
                  </span>
                </div>
                <div className="mt-8 flex flex-col gap-2 text-sm">
                  {planName && PLANS[planName].trialEligible ? (
                    <Link
                      href={`/checkout?plan=${encodeURIComponent(planName)}&trial=1`}
                      className="text-violet-200/80 transition hover:text-violet-100"
                    >
                      Start {TRIAL_DAYS}-day trial instead
                    </Link>
                  ) : null}
                  <Link
                    href="/#pricing"
                    className="text-violet-300/65 transition hover:text-violet-100"
                  >
                    Back to pricing
                  </Link>
                  <Link href="/" className="text-violet-300/45 transition hover:text-violet-200">
                    LockHandle home
                  </Link>
                </div>

                <div className="mt-8 space-y-5 border-t border-white/10 pt-5">
                  {isRecurring && renewsOn ? (
                    <dl className="space-y-4">
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/50">
                          Next payment
                        </dt>
                        <dd className="mt-2 text-base text-violet-50/90">{renewsOn}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/50">
                          Charged again
                        </dt>
                        <dd className="mt-2 text-base tabular-nums text-violet-50/90">
                          ${price.toFixed(2)}
                          <span className="ml-1.5 text-sm capitalize text-violet-200/45">
                            {billing}
                          </span>
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm leading-6 text-violet-200/55">
                      One-time purchase — no further charges after today.
                    </p>
                  )}

                  <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-violet-100/85">
                    <input
                      type="checkbox"
                      form="checkout-form"
                      required
                      checked={paymentConfirmed}
                      onChange={(event) => {
                        setPaymentConfirmed(event.target.checked);
                        if (event.target.checked) setNotice("");
                      }}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-white/20 bg-[#12101c] text-violet-500 accent-violet-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                    />
                    <span>I confirm I want to make this payment</span>
                  </label>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
