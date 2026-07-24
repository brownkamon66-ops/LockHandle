"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import {
  FREE_CHECKER_LIMIT,
  getFreeCheckerCount,
  isFreeCheckerLimitReached,
  syncFreeCheckerCountFromServer,
} from "@/lib/free-checker-limit";

type CheckState =
  | { phase: "idle" }
  | { phase: "checking"; username: string }
  | { phase: "done"; username: string; available: boolean }
  | { phase: "error"; username: string; message: string };

type QuotaPayload = {
  remaining?: number;
  used?: number;
  limit?: number;
  limitReached?: boolean;
  bypassed?: boolean;
  error?: string;
  status?: "available" | "taken";
  username?: string;
};

export function FreeCheckerForm() {
  const { data: session, status: authStatus } = useSession();
  const isSignedIn = authStatus === "authenticated" && Boolean(session?.user);
  const [value, setValue] = useState("");
  const [state, setState] = useState<CheckState>({ phase: "idle" });
  const [checkCount, setCheckCount] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setCheckCount(getFreeCheckerCount());
    setHydrated(true);

    let cancelled = false;
    const controller = new AbortController();

    async function hydrateFromServer() {
      if (isSignedIn) {
        setCheckCount(0);
        return;
      }
      try {
        const response = await fetch("/api/public/checker", {
          method: "GET",
          signal: controller.signal,
          cache: "no-store",
        });
        const payload = (await response.json()) as QuotaPayload;
        if (cancelled) return;
        const used = syncFreeCheckerCountFromServer(payload);
        setCheckCount(used);
      } catch {
        // keep localStorage fallback
      }
    }

    void hydrateFromServer();

    return () => {
      cancelled = true;
      controller.abort();
      abortRef.current?.abort();
    };
  }, [isSignedIn]);

  const limitReached = !isSignedIn && hydrated && isFreeCheckerLimitReached(checkCount);
  const remaining = Math.max(0, FREE_CHECKER_LIMIT - checkCount);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const username = value.trim();
    if (!username) return;
    if (!isSignedIn && isFreeCheckerLimitReached(checkCount)) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({ phase: "checking", username });

    try {
      const response = await fetch("/api/public/checker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
        signal: controller.signal,
      });

      const payload = (await response.json()) as QuotaPayload;

      if (!isSignedIn) {
        const used = syncFreeCheckerCountFromServer(payload);
        setCheckCount(used);
      }

      if (!response.ok) {
        if (payload.limitReached) {
          setState({ phase: "idle" });
          return;
        }
        setState({
          phase: "error",
          username,
          message: payload.error || "Check failed. Try again in a moment.",
        });
        return;
      }

      setState({
        phase: "done",
        username: payload.username || username,
        available: payload.status === "available",
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setState({
        phase: "error",
        username,
        message: "Could not reach the checker. Try again.",
      });
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#161022] p-6 sm:p-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-1 items-center gap-2 rounded-lg border border-white/10 bg-[#0f0a1a] px-4 py-3">
          <span className="text-sm text-violet-300/50">roblox.com/</span>
          <input
            type="text"
            value={value}
            onChange={(event) => {
              setValue(event.target.value.replace(/[^a-zA-Z0-9_]/g, ""));
              if (state.phase !== "idle") setState({ phase: "idle" });
            }}
            placeholder="username"
            maxLength={20}
            disabled={limitReached}
            className="w-full bg-transparent font-mono text-violet-50 outline-none placeholder:text-violet-300/40 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-violet-600 px-6 py-3 font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={state.phase === "checking" || limitReached}
        >
          {state.phase === "checking" ? "Checking…" : "Check"}
        </button>
      </form>

      {!limitReached && (
        <p className="mt-3 text-xs text-violet-300/50">
          {!isSignedIn && hydrated
            ? `Live Roblox lookup · ${remaining} of ${FREE_CHECKER_LIMIT} free ${
                remaining === 1 ? "check" : "checks"
              } left`
            : "Live Roblox lookup · results come from Roblox username APIs."}
        </p>
      )}

      <div className="mt-5 min-h-[68px]">
        {limitReached ? (
          <div className="rounded-lg border border-violet-500/30 bg-violet-500/[0.08] px-4 py-4">
            <p className="text-sm font-medium text-violet-50">
              You&apos;ve used your {FREE_CHECKER_LIMIT} free checks
            </p>
            <p className="mt-1.5 text-sm text-violet-200/70">
              Create an account or sign in to keep checking with live results and bulk scans.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500"
              >
                Create account
              </Link>
              <Link
                href="/login"
                className="rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-violet-100 transition hover:border-white/30"
              >
                Sign in
              </Link>
            </div>
          </div>
        ) : (
          <>
            {state.phase === "checking" && (
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0f0a1a] px-4 py-3.5 text-sm text-violet-200/70">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400" />
                Checking{" "}
                <span className="font-mono text-violet-100">{state.username}</span>…
              </div>
            )}

            {state.phase === "done" && (
              <div
                className={`rounded-lg border px-4 py-3.5 text-sm ${
                  state.available
                    ? "border-emerald-500/25 bg-emerald-500/[0.06]"
                    : "border-white/10 bg-[#0f0a1a]"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-violet-50">{state.username}</span>
                  <span
                    className={
                      state.available
                        ? "rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300"
                        : "rounded-md bg-white/5 px-2 py-0.5 text-xs font-medium text-violet-300/60"
                    }
                  >
                    {state.available ? "available" : "taken"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-violet-300/55">
                  {state.available
                    ? "This name looks claimable on Roblox right now. Sign up to run bulk scans and exports."
                    : "This name is taken or not claimable on Roblox. Try a variation or run a bulk scan."}
                </p>
              </div>
            )}

            {state.phase === "error" && (
              <div className="rounded-lg border border-rose-500/25 bg-rose-500/[0.06] px-4 py-3.5 text-sm text-rose-100/90">
                <p className="font-mono text-violet-50">{state.username}</p>
                <p className="mt-2 text-xs text-rose-200/70">{state.message}</p>
              </div>
            )}
          </>
        )}
      </div>

      {!limitReached && (
        <div className="mt-6 border-t border-white/10 pt-5">
          <p className="text-sm text-violet-200/65">
            Want to check hundreds at once with live results and exports?
          </p>
          <Link
            href="/signup"
            className="mt-3 inline-block rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-violet-100 transition hover:border-white/30"
          >
            Sign up for full scanning
          </Link>
        </div>
      )}
    </div>
  );
}
