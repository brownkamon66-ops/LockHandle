"use client";

import { FormEvent, Suspense, useMemo, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/app";
  const blocked = searchParams.get("error") === "blocked";
  const vpnBlocked = searchParams.get("error") === "vpn";

  const [mode, setMode] = useState<"account" | "admin">("account");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState(
    vpnBlocked
      ? "VPNs and proxies are not allowed. Turn off your VPN and try again."
      : blocked
        ? "Your account is suspended or banned."
        : "",
  );
  const [loading, setLoading] = useState(false);

  const googleEnabled = useMemo(
    () => process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === "1",
    [],
  );
  const appleEnabled = useMemo(
    () => process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED === "1",
    [],
  );

  async function onAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const ipProbe = await fetch("/api/ip");
      if (ipProbe.ok) {
        const ipPayload = (await ipProbe.json()) as { vpnDetected?: boolean };
        if (ipPayload.vpnDetected) {
          setError("VPNs and proxies are not allowed. Turn off your VPN and try again.");
          return;
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email or password.");
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Could not sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function onAdminSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/panel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });

      if (!response.ok) {
        setError("Invalid admin password.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Could not unlock admin access.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-surface)]/95 p-6 shadow-[0_0_36px_rgba(155,48,255,0.18)]">
      <p className="text-xs uppercase tracking-[0.22em] text-[var(--brand-glow)]/70">LockHandle</p>
      <h1 className="mt-2 text-2xl font-semibold text-violet-100">Sign in</h1>
      <p className="mt-2 text-sm text-violet-200/70">
        Use Google, Apple, or email to unlock LockHandle. Admins can also use the panel password.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode("account")}
          className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
            mode === "account"
              ? "bg-[var(--brand-purple)] text-white"
              : "border border-violet-700/50 text-violet-200"
          }`}
        >
          Account
        </button>
        <button
          type="button"
          onClick={() => setMode("admin")}
          className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
            mode === "admin"
              ? "bg-[var(--brand-purple-deep)] text-white"
              : "border border-violet-700/50 text-violet-200"
          }`}
        >
          Admin unlock
        </button>
      </div>

      {mode === "account" ? (
        <>
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              disabled={!googleEnabled || loading}
              onClick={() => signIn("google", { callbackUrl: nextPath })}
              className="rounded-xl border border-violet-700/60 bg-[var(--brand-surface-2)] px-4 py-2.5 text-sm font-semibold text-violet-100 transition hover:border-[var(--brand-purple)] disabled:opacity-40"
            >
              {googleEnabled ? "Continue with Google" : "Google (add keys in .env)"}
            </button>
            <button
              type="button"
              disabled={!appleEnabled || loading}
              onClick={() => signIn("apple", { callbackUrl: nextPath })}
              className="rounded-xl border border-violet-700/60 bg-[var(--brand-surface-2)] px-4 py-2.5 text-sm font-semibold text-violet-100 transition hover:border-[var(--brand-purple)] disabled:opacity-40"
            >
              {appleEnabled ? "Continue with Apple" : "Apple (add keys in .env)"}
            </button>
          </div>

          <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-violet-300/50">
            <div className="h-px flex-1 bg-violet-800/50" />
            or email
            <div className="h-px flex-1 bg-violet-800/50" />
          </div>

          <form onSubmit={onAccountSubmit} className="grid gap-3">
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
              placeholder="Password"
              required
              className="w-full rounded-xl border border-violet-700/60 bg-[var(--brand-surface-2)] px-3 py-2 text-base outline-none ring-[var(--brand-purple)]/40 transition focus:ring"
            />
            {error ? <p className="text-sm text-[var(--brand-glow)]">{error}</p> : null}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(155,48,255,0.35)] transition hover:from-[var(--brand-violet)] hover:to-[var(--brand-purple-bright)] disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-4 text-sm text-violet-300/70">
            No account?{" "}
            <Link
              href={`/signup?next=${encodeURIComponent(nextPath)}`}
              className="font-semibold text-[var(--brand-glow)] hover:text-[var(--brand-lavender)]"
            >
              Create one
            </Link>
          </p>
          <Link
            href="/"
            className="mt-4 block text-center text-sm font-semibold text-violet-300/60 transition hover:text-violet-200"
          >
            Back to main page
          </Link>
        </>
      ) : (
        <form onSubmit={onAdminSubmit} className="mt-4 grid gap-3">
          <p className="text-sm text-violet-200/70">
            Emergency admin unlock with your panel password.
          </p>
          <input
            type="password"
            value={adminPassword}
            onChange={(event) => setAdminPassword(event.target.value)}
            placeholder="Panel password"
            required
            className="w-full rounded-xl border border-violet-700/60 bg-[var(--brand-surface-2)] px-3 py-2 text-base outline-none ring-[var(--brand-purple)]/40 transition focus:ring"
          />
          {error ? <p className="text-sm text-[var(--brand-glow)]">{error}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(155,48,255,0.35)] transition hover:from-[var(--brand-violet)] hover:to-[var(--brand-purple-bright)] disabled:opacity-60"
          >
            {loading ? "Unlocking..." : "Unlock Admin"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#2e1065_0%,#050308_58%)] px-4 text-slate-100">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-surface)]/95 p-6 text-sm text-violet-200/70">
            Loading sign in...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
