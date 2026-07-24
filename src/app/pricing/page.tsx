import Image from "next/image";
import Link from "next/link";
import { PricingSection } from "@/components/pricing-section";

export const metadata = {
  title: "Pricing",
  description: "LockHandle plans and credit packages.",
};

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[var(--brand-bg)]/90 backdrop-blur">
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
            <span className="text-lg font-semibold tracking-tight">LockHandle</span>
          </Link>
          <Link href="/" className="text-sm text-[var(--brand-lavender)]/75 hover:text-white">
            ← Back to site
          </Link>
        </div>
      </header>

      <main>
        <PricingSection />
      </main>
    </div>
  );
}
