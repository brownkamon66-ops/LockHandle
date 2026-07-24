import Image from "next/image";
import Link from "next/link";

const PRODUCT_LINKS = [
  { label: "Free checker", href: "/free-checker" },
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Guides", href: "/guides" },
  { label: "Live drops", href: "/live-drops" },
];

const COMMUNITY_LINKS = [{ label: "Discord", href: "/discord" }];

const LEGAL_LINKS = [
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[var(--brand-bg)]">
      <div className="mx-auto w-full max-w-6xl px-5 py-14 lg:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/lockhandle-logo.png"
                alt="LockHandle"
                width={32}
                height={32}
                className="h-8 w-8 rounded-lg object-cover"
              />
              <span className="text-base font-semibold tracking-tight text-violet-50">
                LockHandle
              </span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-violet-200/60">
              Check Roblox usernames and find what&apos;s still open. Search one name or run
              through hundreds of variations at once.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-medium text-violet-50">Product</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-violet-200/60 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-medium text-violet-50">Community</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {COMMUNITY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-violet-200/60 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-medium text-violet-50">Legal</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-violet-200/60 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-sm text-violet-300/50 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} LockHandle · Not affiliated with Roblox.</p>
          <span className="flex items-center gap-2 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            All systems operational
          </span>
        </div>
      </div>
    </footer>
  );
}
