"use client";

import { useEffect, useRef, useState } from "react";

type Status = "available" | "taken";

type Result = {
  id: number;
  username: string;
  status: Status;
};

type LogLine = {
  id: number;
  time: string;
  status: Status;
  username: string;
};

const KEYWORDS = [
  "shadow", "krtek", "sniper", "void", "lunar", "aero", "nova", "flux",
  "echo", "koda", "riot", "vex", "onyx", "pyra", "halo", "drift", "nyx",
  "raven", "cyra", "juno", "blaze", "night", "aether", "frost", "ember",
];
const SUFFIXES = ["", "", "x", "hq", "gg", "yt", "2", "v2", "fx", "z"];
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

const SCAN_MODES = ["Single", "Custom", "Barcode", "3L", "4L", "5L", "6L"] as const;
type ScanMode = (typeof SCAN_MODES)[number];

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function randomChars(count: number) {
  let out = "";
  for (let i = 0; i < count; i += 1) out += pick(ALPHABET.split(""));
  return out;
}

function makeUsername(keyword: string, length: number) {
  const base = keyword.trim() ? keyword.trim().toLowerCase() : pick(KEYWORDS);
  if (length <= 6 && !keyword.trim()) {
    return randomChars(length);
  }
  const filler = Math.random() > 0.55 ? randomChars(Math.floor(Math.random() * 3) + 1) : "";
  const raw = `${base}${filler}${pick(SUFFIXES)}`;
  return raw.slice(0, Math.max(length, 3));
}

function timeLabel() {
  return new Date().toLocaleTimeString("en-GB", { hour12: false });
}

export function LiveEnginePreview() {
  const [scanMode, setScanMode] = useState<ScanMode>("Single");
  const [keyword, setKeyword] = useState("shadow");
  const [totalLength, setTotalLength] = useState(7);
  const [threads, setThreads] = useState(40);
  const [position, setPosition] = useState("start");

  const [checked, setChecked] = useState(3216);
  const [available, setAvailable] = useState(104);
  const [rate, setRate] = useState(875);
  const [results, setResults] = useState<Result[]>([]);
  const [log, setLog] = useState<LogLine[]>([]);
  const [filter, setFilter] = useState("");
  const idRef = useRef(0);
  const keywordRef = useRef(keyword);
  const lengthRef = useRef(totalLength);
  const modeRef = useRef(scanMode);

  useEffect(() => {
    keywordRef.current = keyword;
  }, [keyword]);

  useEffect(() => {
    lengthRef.current = totalLength;
  }, [totalLength]);

  useEffect(() => {
    modeRef.current = scanMode;
  }, [scanMode]);

  useEffect(() => {
    let alive = true;

    const loop = setInterval(() => {
      if (!alive) return;
      const batch = 6 + Math.floor(Math.random() * 8);
      const newLogs: LogLine[] = [];
      const newAvailable: Result[] = [];
      const mode = modeRef.current;
      const kw = mode === "Single" || mode === "Custom" ? keywordRef.current : "";

      for (let i = 0; i < batch; i += 1) {
        const name = makeUsername(kw, lengthRef.current);
        const status: Status = Math.random() > 0.82 ? "available" : "taken";
        idRef.current += 1;
        newLogs.push({ id: idRef.current, time: timeLabel(), status, username: name });
        if (status === "available") {
          newAvailable.push({ id: idRef.current, username: name, status });
        }
      }

      setChecked((prev) => prev + batch);
      setAvailable((prev) => prev + newAvailable.length);
      setRate(820 + Math.floor(Math.random() * 220));
      if (newAvailable.length) {
        setResults((prev) => [...newAvailable, ...prev].slice(0, 40));
      }
      setLog((prev) => [...newLogs.reverse(), ...prev].slice(0, 30));
    }, 1400);

    return () => {
      alive = false;
      clearInterval(loop);
    };
  }, []);

  const visibleResults = filter
    ? results.filter((r) => r.username.toLowerCase().includes(filter.toLowerCase()))
    : results;

  const copyResults = () => {
    const text = visibleResults.map((r) => r.username).join("\n");
    void navigator.clipboard?.writeText(text).catch(() => {});
  };

  const exportResults = () => {
    const text = visibleResults.map((r) => r.username).join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "lockhandle-available.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#161022]">
      {/* Console title bar */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#120c1f] px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-fuchsia-500/70" />
            <span className="h-3 w-3 rounded-full bg-violet-500/70" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/70" />
          </span>
          <span className="text-sm font-semibold">
            LockHandle <span className="font-normal text-violet-300/60">· Username Engine</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-200">
            Pro license
          </span>
          <span className="flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            Scanning
          </span>
        </div>
      </div>

      <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,240px)_1fr]">
        {/* Left controls */}
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-violet-300/50">
              Scan mode
            </p>
            <div className="flex flex-wrap gap-2">
              {SCAN_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setScanMode(mode);
                    if (mode === "3L") setTotalLength(3);
                    if (mode === "4L") setTotalLength(4);
                    if (mode === "5L") setTotalLength(5);
                    if (mode === "6L") setTotalLength(6);
                    if (mode === "Barcode") setTotalLength(14);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    scanMode === mode
                      ? "border-violet-500 bg-violet-600/25 text-violet-50"
                      : "border-white/15 bg-[#0f0a1a] text-violet-200/70 hover:border-white/30 hover:text-violet-100"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-violet-300/50">
              Keyword
            </p>
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0f0a1a] px-3 py-2 text-sm text-violet-50 outline-none focus:border-violet-500/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-violet-300/50">
                Total length
              </p>
              <input
                type="number"
                min={3}
                max={20}
                value={totalLength}
                onChange={(event) => setTotalLength(Number(event.target.value))}
                className="w-full rounded-lg border border-white/10 bg-[#0f0a1a] px-3 py-2 text-sm text-violet-50 outline-none focus:border-violet-500/60"
              />
            </div>
            <div>
              <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-violet-300/50">
                Threads
              </p>
              <input
                type="number"
                min={1}
                max={40}
                value={threads}
                onChange={(event) => setThreads(Number(event.target.value))}
                className="w-full rounded-lg border border-white/10 bg-[#0f0a1a] px-3 py-2 text-sm text-violet-50 outline-none focus:border-violet-500/60"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-violet-300/50">
              Position
            </p>
            <select
              value={position}
              onChange={(event) => setPosition(event.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0f0a1a] px-3 py-2 text-sm text-violet-50 outline-none focus:border-violet-500/60"
            >
              <option value="start">start</option>
              <option value="end">end</option>
            </select>
          </div>

          <button
            type="button"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            Scanning…
          </button>
        </div>

        {/* Right: stats + results + log */}
        <div>
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-[#0f0a1a] p-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-violet-300/50">Checked</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{checked.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-violet-300/50">Available</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-300">
                {available.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-violet-300/50">Rate</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{rate}/s</p>
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter results…"
              className="flex-1 rounded-lg border border-white/10 bg-[#0f0a1a] px-3.5 py-2 text-sm text-violet-50 outline-none placeholder:text-violet-300/40 focus:border-violet-500/60"
            />
            <button
              type="button"
              onClick={copyResults}
              className="rounded-lg border border-white/10 bg-[#0f0a1a] px-3 py-2 text-sm text-violet-200/80 transition hover:border-white/25"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={exportResults}
              className="rounded-lg border border-white/10 bg-[#0f0a1a] px-3 py-2 text-sm text-violet-200/80 transition hover:border-white/25"
            >
              Export
            </button>
          </div>

          <div className="mt-3 h-44 space-y-1 overflow-y-auto pr-1">
            {visibleResults.length === 0 ? (
              <p className="py-6 text-center text-sm text-violet-300/40">
                {filter ? "No matches yet…" : "Warming up…"}
              </p>
            ) : (
              visibleResults.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm odd:bg-white/[0.03]"
                >
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span className="font-mono text-violet-100">{r.username}</span>
                  </span>
                  <span className="text-xs font-medium uppercase tracking-wide text-emerald-300">
                    available
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 h-36 overflow-y-auto rounded-lg border border-white/10 bg-[#0b0714] p-3 font-mono text-xs leading-relaxed">
            {log.length === 0 ? (
              <p className="text-violet-300/40">Starting engine…</p>
            ) : (
              log.map((line) => (
                <div key={line.id} className="flex gap-2">
                  <span className="text-violet-300/40">{line.time}</span>
                  <span
                    className={
                      line.status === "available" ? "text-emerald-300" : "text-violet-300/45"
                    }
                  >
                    [ {line.status} ]
                  </span>
                  <span className="text-violet-200/70">{line.username}</span>
                </div>
              ))
            )}
          </div>
          <p className="mt-2 text-center text-[11px] text-violet-300/40">
            Live preview · simulated scan data for demonstration
          </p>
        </div>
      </div>
    </div>
  );
}
