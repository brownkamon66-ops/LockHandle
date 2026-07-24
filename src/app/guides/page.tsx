import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata = {
  title: "Guides — Roblox username hunting",
  description:
    "Short, practical guides on sniping rare Roblox usernames, hunting short 3L–5L names, and running custom keyword scans.",
};

const GUIDES = [
  {
    id: "snipe-rare",
    title: "How to snipe rare Roblox usernames",
    summary: "The basics of catching a good name before someone else does.",
    body: [
      "Rare names don't stay open for long. The trick is to be checking constantly rather than refreshing a page by hand. Set up a scan that runs in the background and let it flag anything that opens up.",
      "Start with a shortlist of names you actually want. Feed those into a single or custom scan, keep the found list open, and claim the moment something turns green. Speed is the whole game here — the gap between \"available\" and \"taken\" can be seconds.",
      "If you're chasing a specific word, run a custom keyword scan with a few filler characters so you catch close variations too.",
    ],
  },
  {
    id: "short-names",
    title: "3L / 4L / 5L short-name hunting",
    summary: "Why short names are valuable and how to find the ones still open.",
    body: [
      "Three, four, and five letter names are some of the most sought-after on Roblox because there are only so many of them. Most are long gone, but people cycle off names all the time, which means openings do happen.",
      "Use the fixed-length modes (3L through 6L) to sweep through combinations automatically instead of guessing. Let the workers grind — with a good number of them running, you'll cover a lot of ground quickly.",
      "Pronounceable combinations tend to be more valuable than random ones, so keep an eye on the found list for names that actually read well.",
    ],
  },
  {
    id: "custom-scans",
    title: "Using custom keyword scans",
    summary: "Turn one word into hundreds of checks worth grabbing.",
    body: [
      "Custom scans take a keyword and build variations around it — adding filler characters, suffixes, or numbers. It's the fastest way to find something themed around a word you like when the plain version is taken.",
      "Pick a keyword, set a total length, and choose whether filler goes at the start or end. The engine handles the combinations and shows you what's open as it goes.",
      "Export the good ones as you find them so you don't lose track, then work through the list and claim your favorites on Roblox.",
    ],
  },
];

export default function GuidesPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <SiteHeader />

      <main>
        <section className="mx-auto w-full max-w-4xl px-5 py-16 lg:px-6 lg:py-20">
          <p className="text-sm font-medium text-violet-300/70">Guides</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Get better at finding names
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-violet-200/75">
            A few short, practical guides on hunting Roblox usernames. No fluff — just what
            actually works.
          </p>

          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {GUIDES.map((guide) => (
              <a
                key={guide.id}
                href={`#${guide.id}`}
                className="flex flex-col rounded-2xl border border-white/10 bg-[#161022] p-5 transition hover:border-white/25"
              >
                <h2 className="text-base font-semibold">{guide.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-violet-200/60">{guide.summary}</p>
                <span className="mt-4 text-sm text-violet-300">Read →</span>
              </a>
            ))}
          </div>

          <div className="mt-16 space-y-14">
            {GUIDES.map((guide) => (
              <article key={guide.id} id={guide.id} className="scroll-mt-24">
                <h2 className="text-2xl font-semibold tracking-tight">{guide.title}</h2>
                <div className="mt-4 space-y-4">
                  {guide.body.map((paragraph, index) => (
                    <p
                      key={index}
                      className="text-[15px] leading-relaxed text-violet-200/75"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <div className="mt-16 rounded-2xl border border-white/10 bg-[#161022] p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Ready to try it?</h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-violet-200/65">
              Run a quick check for free, or sign up to put the full engine to work.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/free-checker"
                className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500"
              >
                Free checker
              </Link>
              <Link
                href="/signup"
                className="rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-violet-100 transition hover:border-white/30"
              >
                Sign up
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
