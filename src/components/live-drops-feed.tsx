"use client";

import { useEffect, useRef, useState } from "react";

type Drop = {
  id: number;
  username: string;
  length: number;
  createdAt: number;
};

const KEYWORDS = [
  "shadow", "krtek", "sniper", "void", "lunar", "aero", "nova", "flux",
  "echo", "koda", "riot", "vex", "onyx", "pyra", "halo", "drift", "nyx",
  "raven", "cyra", "juno", "blaze", "night", "aether", "frost", "ember",
];
const SUFFIXES = ["", "", "x", "hq", "gg", "z", "v2", "fx"];
const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function shortName() {
  const len = 3 + Math.floor(Math.random() * 3);
  let out = "";
  for (let i = 0; i < len; i += 1) out += pick(ALPHABET.split(""));
  return out;
}

function makeUsername() {
  if (Math.random() > 0.5) return shortName();
  return `${pick(KEYWORDS)}${pick(SUFFIXES)}`;
}

function timeAgo(from: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - from) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function seedDrops(now: number): Drop[] {
  const drops: Drop[] = [];
  for (let i = 0; i < 8; i += 1) {
    const username = makeUsername();
    drops.push({
      id: i + 1,
      username,
      length: username.length,
      createdAt: now - (i + 1) * (5000 + Math.floor(Math.random() * 20000)),
    });
  }
  return drops;
}

export function LiveDropsFeed() {
  const [drops, setDrops] = useState<Drop[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const idRef = useRef(8);

  useEffect(() => {
    const start = Date.now();
    setNow(start);
    setDrops(seedDrops(start));

    const addLoop = setInterval(() => {
      const username = makeUsername();
      idRef.current += 1;
      setDrops((prev) => [
        { id: idRef.current, username, length: username.length, createdAt: Date.now() },
        ...prev,
      ].slice(0, 40));
    }, 3200);

    const tick = setInterval(() => setNow(Date.now()), 1000);

    return () => {
      clearInterval(addLoop);
      clearInterval(tick);
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#161022]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 text-sm">
        <span className="flex items-center gap-2 text-violet-200/80">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Recently dropped
        </span>
        <span className="text-xs text-violet-300/50">Live preview · simulated demo data</span>
      </div>

      <div className="max-h-[28rem] overflow-y-auto overscroll-contain divide-y divide-white/5">
        {drops.map((drop) => (
          <div
            key={drop.id}
            className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="font-mono text-violet-50">{drop.username}</span>
              <span className="rounded-md border border-white/10 px-1.5 py-0.5 text-xs text-violet-200/70">
                {drop.length}L
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs text-violet-300/40">{timeAgo(drop.createdAt, now)}</span>
              <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                available
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
