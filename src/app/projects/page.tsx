"use client";

import Image from "next/image";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";

type Project = {
  name: string;
  description: string;
  href: string;
  tag: string;
  external?: boolean;
};

const PROJECTS: Project[] = [
  {
    name: "LockHandle",
    description: "Roblox & Discord username checker with bulk scan modes, found list, and exports.",
    href: "/app",
    tag: "Live",
  },
  {
    name: "LockHandle Admin",
    description: "Accounts, live sessions, usage, audit log, and owner-only whitelist.",
    href: "/admin",
    tag: "Admin",
  },
  {
    name: "DiscordSniper",
    description: "Discord-only scanner with its own dashboard, 10 AI workers, and settings.",
    href: "/discord/panel",
    tag: "Live",
  },
  {
    name: "DiscordSniper Admin",
    description: "Separate DiscordSniper admin dashboard: overview, accounts, sessions.",
    href: "/discord/admin",
    tag: "Admin",
  },
  {
    name: "Public Site",
    description: "Marketing landing page, live checker demo, and FAQ.",
    href: "/",
    tag: "Public",
  },
  {
    name: "Pricing",
    description: "Standalone pricing screen with plans and credit packages.",
    href: "/pricing",
    tag: "Public",
  },
];

export default function ProjectsPage() {
  const { data: session, status } = useSession();
  const role = session?.user?.role;
  const isOwner = role === "owner";

  if (status === "loading") {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--brand-bg)] text-violet-200/70">
        Loading…
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--brand-bg)] px-6 text-center text-violet-100">
        <div>
          <h1 className="text-2xl font-semibold">Private</h1>
          <p className="mt-2 text-sm text-violet-300/70">
            This page is only available to the owner account.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium hover:border-white/30"
          >
            Back to site
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-violet-50">
      <header className="border-b border-white/10">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-6">
          <div className="flex items-center gap-2.5">
            <Image
              src="/lockhandle-logo.png"
              alt="LockHandle"
              width={36}
              height={36}
              priority
              className="h-9 w-9 rounded-lg object-cover"
            />
            <div>
              <p className="text-lg font-semibold tracking-tight">My Projects</p>
              <p className="text-xs text-violet-300/60">
                Signed in as {session?.user?.email || session?.user?.name} · owner
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/login" })}
            className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-sm font-medium text-rose-200 transition hover:border-rose-400"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 py-10 lg:px-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Owner-only workspace
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">All my projects</h1>
        <p className="mt-2 max-w-2xl text-violet-200/70">
          Everything in one place. Only your owner account can see this page.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROJECTS.map((project) => (
            <Link
              key={project.name}
              href={project.href}
              className="group flex flex-col rounded-2xl border border-white/10 bg-[#161022] p-5 transition hover:border-violet-500/60"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">{project.name}</h2>
                <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-violet-200/70">
                  {project.tag}
                </span>
              </div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-violet-200/65">
                {project.description}
              </p>
              <span className="mt-4 text-sm font-medium text-violet-300 transition group-hover:text-white">
                Open →
              </span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
