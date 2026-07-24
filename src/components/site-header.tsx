import Image from "next/image";
import Link from "next/link";

const NAV_LINKS = [
  { label: "How it works", href: "/#how" },
  { label: "Checker", href: "/free-checker" },
  { label: "Live drops", href: "/live-drops" },
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Guides", href: "/guides" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[var(--brand-bg)]/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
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

        <nav className="hidden max-w-full items-center gap-6 overflow-x-auto text-sm text-[var(--brand-lavender)]/75 md:flex lg:gap-8">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="whitespace-nowrap hover:text-white">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-4 text-sm">
          <Link href="/login" className="text-[var(--brand-lavender)]/75 hover:text-white">
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-[var(--brand-purple)] px-4 py-2 font-medium text-white transition hover:bg-[var(--brand-purple-bright)]"
          >
            Sign up
          </Link>
        </div>
      </div>
    </header>
  );
}
