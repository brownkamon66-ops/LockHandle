"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { TRIAL_DAYS } from "@/lib/plans";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/app";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(data.error || "Could not create account.");
        return;
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Account created, but sign-in failed. Try logging in.");
        router.push(`/login?next=${encodeURIComponent(nextPath)}`);
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Could not create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="w-full max-w-md rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-surface)]/95 p-6 shadow-[0_0_36px_rgba(155,48,255,0.18)]"
    >
      <p className="text-xs uppercase tracking-[0.22em] text-[var(--brand-glow)]/70">LockHandle</p>
      <h1 className="mt-2 text-2xl font-semibold text-violet-100">Create account</h1>
      <p className="mt-2 text-sm text-violet-200/70">
        {nextPath.includes("trial=1")
          ? `Create an account, then we’ll take you back to start your ${TRIAL_DAYS}-day trial.`
          : "Join LockHandle with email. Google and Apple are available on the sign-in page once configured."}
      </p>

      <div className="mt-5 grid gap-3">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Display name"
          className="w-full rounded-xl border border-violet-700/60 bg-[var(--brand-surface-2)] px-3 py-2 text-base outline-none ring-[var(--brand-purple)]/40 transition focus:ring"
        />
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email"
          required
          className="w-full rounded-xl border border-violet-700/60 bg-[var(--brand-surface-2)] px-3 py-2 text-base outline-none ring-[var(--brand-purple)]/40 transition focus:ring"
        />
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password (min 8 characters)"
          required
          minLength={8}
          className="w-full rounded-xl border border-violet-700/60 bg-[var(--brand-surface-2)] px-3 py-2 text-base outline-none ring-[var(--brand-purple)]/40 transition focus:ring"
        />
      </div>

      {error ? <p className="mt-2 text-sm text-[var(--brand-glow)]">{error}</p> : null}

      <button
        type="submit"
        disabled={loading}
        className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(155,48,255,0.35)] transition hover:from-[var(--brand-violet)] hover:to-[var(--brand-purple-bright)] disabled:opacity-60"
      >
        {loading ? "Creating..." : "Create Account"}
      </button>

      <p className="mt-4 text-sm text-violet-300/70">
        Already have an account?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          className="font-semibold text-[var(--brand-glow)] hover:text-[var(--brand-lavender)]"
        >
          Sign in
        </Link>
      </p>

      <div className="mt-5 flex flex-col gap-2 border-t border-violet-900/50 pt-4">
        <Link
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          className="text-center text-sm font-semibold text-violet-200/80 transition hover:text-violet-100"
        >
          ← Back to sign in
        </Link>
        <Link
          href="/"
          className="text-center text-sm font-semibold text-violet-300/60 transition hover:text-violet-200"
        >
          Back to main page
        </Link>
      </div>
    </form>
  );
}

export default function SignupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#2e1065_0%,#050308_58%)] px-4 text-slate-100">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-surface)]/95 p-6 text-sm text-violet-200/70">
            Loading signup...
          </div>
        }
      >
        <SignupForm />
      </Suspense>
    </div>
  );
}
