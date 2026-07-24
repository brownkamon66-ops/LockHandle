"use client";

import { useEffect, useRef, useState } from "react";

type Platform = "roblox" | "discord";
type Status = "available" | "taken";

type Result = {
  id: number;
  username: string;
  platform: Platform;
  status: Status;
  latencyMs: number;
};

const KEYWORDS = [
  "krtek", "sniper", "void", "lunar", "aero", "nova", "flux", "echo",
  "zen", "koda", "riot", "vex", "onyx", "pyra", "halo", "drift",
  "nyx", "quartz", "raven", "cyra", "juno", "kilo", "mika", "sol",
  "blaze", "night", "aether", "frost", "ember", "zephyr",
];
const SUFFIXES = ["", "", "x", "hq", "gg", "yt", "01", "77", "z", "_"];
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function randomChars(count: number) {
  let out = "";
  for (let i = 0; i < count; i += 1) out += pick(ALPHABET.split(""));
  return out;
}

function makeUsername() {
  const base = pick(KEYWORDS);
  const filler = Math.random() > 0.6 ? randomChars(Math.floor(Math.random() * 3) + 1) : "";
  return `${base}${filler}${pick(SUFFIXES)}`;
}

export function LiveCheckerDemo() {
  const [current, setCurrent] = useState("krtek");
  const [checking, setChecking] = useState(true);
  const [results, setResults] = useState<Result[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    let alive = true;
    let resultTimer: ReturnType<typeof setTimeout>;

    function cycle() {
      if (!alive) return;
      const name = makeUsername();
      setCurrent(name);
      setChecking(true);

      const checkDelay = 600 + Math.floor(Math.random() * 500);
      resultTimer = setTimeout(() => {
        if (!alive) return;
        const status: Status = Math.random() > 0.62 ? "available" : "taken";
        const latencyMs = 9 + Math.floor(Math.random() * 8);
        setChecking(false);
        setResults((prev) => {
          idRef.current += 1;
          const entry: Result = {
            id: idRef.current,
            username: name,
            platform: "roblox",
            status,
            latencyMs,
          };
          return [entry, ...prev].slice(0, 6);
        });
      }, checkDelay);
    }

    cycle();
    const loop = setInterval(cycle, 1800);
    return () => {
      alive = false;
      clearInterval(loop);
      clearTimeout(resultTimer);
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#161022]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 text-sm">
        <span className="flex items-center gap-2 text-violet-200/80">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Live checker
        </span>
        <span className="text-xs text-violet-300/50">demo · sample usernames</span>
      </div>

      <div className="px-5 py-5">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0f0a1a] px-4 py-3">
          <span className="text-xs uppercase tracking-wide text-violet-300/50">roblox</span>
          <span className="font-mono text-violet-50">{current}</span>
          <span className="ml-auto text-sm">
            {checking ? (
              <span className="flex items-center gap-1.5 text-violet-300/70">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400" />
                checking
              </span>
            ) : (
              <span className="text-emerald-300">done</span>
            )}
          </span>
        </div>

        <div className="mt-4 space-y-1">
          {results.length === 0 ? (
            <p className="py-6 text-center text-sm text-violet-300/40">Warming up…</p>
          ) : (
            results.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-sm odd:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-mono text-violet-100">{r.username}</span>
                  <span className="text-xs capitalize text-violet-300/45">{r.platform}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-violet-300/40">{r.latencyMs}ms</span>
                  <span
                    className={
                      r.status === "available"
                        ? "rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300"
                        : "rounded-md bg-white/5 px-2 py-0.5 text-xs font-medium text-violet-300/60"
                    }
                  >
                    {r.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
