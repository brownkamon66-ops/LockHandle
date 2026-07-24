"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function DiscordLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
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
      router.replace("/discord/panel");
      router.refresh();
    } catch {
      setError("Could not sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#252c74_0%,#080b1b_48%,#03050c_100%)] px-4 text-slate-100">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-[2rem] border border-[#5865f2]/40 bg-[#080d20]/95 p-7 shadow-[0_0_60px_rgba(88,101,242,0.2)]"
      >
        <Link href="/discord" className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#5865f2] to-[#2ff6ff] font-black text-slate-950">
            DS
          </span>
          <span>
            <span className="block text-xl font-semibold text-white">DiscordSniper</span>
            <span className="text-xs uppercase tracking-[0.2em] text-[#9da8ff]">Member access</span>
          </span>
        </Link>

        <h1 className="mt-8 text-3xl font-semibold text-white">Sign in</h1>
        <p className="mt-2 text-sm text-slate-400">
          Access your Discord username scanner and saved results.
        </p>

        <div className="mt-6 grid gap-3">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email"
            required
            className="rounded-xl border border-[#5865f2]/35 bg-[#11162d] px-4 py-3 outline-none transition placeholder:text-slate-600 focus:border-[#7c8cff] focus:ring-2 focus:ring-[#5865f2]/20"
          />
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            required
            className="rounded-xl border border-[#5865f2]/35 bg-[#11162d] px-4 py-3 outline-none transition placeholder:text-slate-600 focus:border-[#7c8cff] focus:ring-2 focus:ring-[#5865f2]/20"
          />
        </div>

        {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}

        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full rounded-xl bg-[#5865f2] px-4 py-3 font-semibold text-white transition hover:bg-[#6d7bff] disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in to DiscordSniper"}
        </button>

        <p className="mt-5 text-sm text-slate-400">
          Need an account?{" "}
          <Link href="/discord/signup" className="font-semibold text-[#9da8ff] hover:text-white">
            Sign up
          </Link>
        </p>

        <div className="mt-4 flex flex-col items-center gap-2 text-sm font-semibold">
          <Link
            href="/discord"
            className="text-slate-400 transition hover:text-white"
          >
            ← Back to DiscordSniper
          </Link>
          <Link
            href="/app"
            className="text-violet-300 transition hover:text-white"
          >
            ← Back to Roblox Sniper
          </Link>
        </div>
      </form>
    </main>
  );
}
