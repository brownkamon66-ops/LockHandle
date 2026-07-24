"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { DiscordEnginePanel } from "@/components/discord-engine-panel";
import type {
  CheckerLookupResult,
  CheckerStatus,
} from "@/lib/checker";

type CheckRecord = {
  name: string;
  platform: "discord";
  status: CheckerStatus;
  latencyMs: number;
  checkedAt: string;
};

type FoundName = {
  name: string;
  platform: "discord";
  foundAt: string;
};

type ScanMode = "single" | "custom" | "barcode" | "rescan";
type KeywordPosition = "prefix" | "suffix";
type PanelTab = "dashboard" | "engine" | "settings";

const AI_WORKER_COUNT = 10;
const FOUND_STORAGE_KEY = "discordsniper-found";
const SOUND_OPTIONS = ["Oh Daddy", "Classic Hit", "Soft Ping", "Air Horn"];

function formatFoundAt(date = new Date()) {
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function nowLabel() {
  return new Date().toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function sanitizeDiscordBase(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, "")
    .replace(/\.+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

function buildCandidate(
  keyword: string,
  keywordPosition: KeywordPosition,
  totalLength: number,
) {
  const source = sanitizeDiscordBase(keyword);
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const safeLength = Math.max(3, totalLength);
  const random = (count: number) =>
    Array.from({ length: count }, () => {
      return alphabet[Math.floor(Math.random() * alphabet.length)];
    }).join("");

  if (!source) return random(safeLength);
  if (source.length >= safeLength) return source.slice(0, safeLength);

  const filler = random(safeLength - source.length);
  return keywordPosition === "prefix"
    ? `${source}${filler}`.slice(0, safeLength)
    : `${filler}${source}`.slice(0, safeLength);
}

function candidateKey(username: string) {
  return `discord:${username}`;
}

function pickNextCandidate(
  scanMode: ScanMode,
  seen: Set<string>,
  singleUsername: string,
  keyword: string,
  keywordPosition: KeywordPosition,
  totalLength: number,
): string | null {
  const isUnused = (name: string) => !seen.has(candidateKey(name));

  if (scanMode === "single") {
    const base = sanitizeDiscordBase(singleUsername);
    if (!base) return null;
    if (isUnused(base)) return base;

    for (let attempt = 0; attempt < 250; attempt++) {
      const lengthBoost = Math.min(attempt % 6, 12 - base.length);
      const targetLength = Math.max(totalLength + lengthBoost, base.length + 1, 3);
      const variant = buildCandidate(base, "prefix", targetLength);
      if (isUnused(variant)) return variant;
    }
    return null;
  }

  for (let attempt = 0; attempt < 120; attempt++) {
    const candidate =
      scanMode === "custom"
        ? buildCandidate(keyword, keywordPosition, totalLength)
        : buildCandidate("", keywordPosition, totalLength);
    if (isUnused(candidate)) return candidate;
  }

  return null;
}

async function checkWithApi(name: string): Promise<CheckerLookupResult> {
  const response = await fetch("/api/checker", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: name, platform: "discord" }),
  });

  if (!response.ok) {
    throw new Error(`Checker API failed with ${response.status}`);
  }

  return (await response.json()) as CheckerLookupResult;
}

function normalizeFoundEntry(entry: unknown): FoundName | null {
  if (!entry || typeof entry !== "object") return null;
  const source = entry as { name?: unknown; foundAt?: unknown };
  if (typeof source.name !== "string") return null;
  return {
    name: source.name,
    platform: "discord",
    foundAt: typeof source.foundAt === "string" ? source.foundAt : formatFoundAt(),
  };
}

export default function DiscordPageClient() {
  const [tab, setTab] = useState<PanelTab>("dashboard");
  const [useProxy, setUseProxy] = useState(false);
  const [hitAlertsEnabled, setHitAlertsEnabled] = useState(false);
  const [alertSound, setAlertSound] = useState(SOUND_OPTIONS[0]);
  const [scanMode, setScanMode] = useState<ScanMode>("custom");
  const [singleUsername, setSingleUsername] = useState("sniper");
  const [keyword, setKeyword] = useState("krtek");
  const [keywordPosition, setKeywordPosition] = useState<KeywordPosition>("prefix");
  const [totalLength, setTotalLength] = useState(5);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [maxWorkers, setMaxWorkers] = useState(AI_WORKER_COUNT);
  const [resultFilter, setResultFilter] = useState("");
  const [testStatus, setTestStatus] = useState("");
  const [checkedCount, setCheckedCount] = useState(0);
  const [history, setHistory] = useState<CheckRecord[]>([]);
  const [availableNames, setAvailableNames] = useState<FoundName[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(FOUND_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((entry) => normalizeFoundEntry(entry))
        .filter((entry): entry is FoundName => entry !== null);
    } catch {
      return [];
    }
  });
  const [logs, setLogs] = useState<string[]>([
    `${nowLabel()} [SYSTEM] DiscordSniper panel initialized.`,
    `${nowLabel()} [SYSTEM] Discord checker ready at /api/checker.`,
    `${nowLabel()} [SYSTEM] Waiting for start command.`,
  ]);

  const seenNamesRef = useRef(new Set<string>());
  const activeWorkersRef = useRef(0);
  const maxWorkersRef = useRef(AI_WORKER_COUNT);
  const [activeWorkers, setActiveWorkers] = useState(0);

  useEffect(() => {
    maxWorkersRef.current = Math.min(Math.max(maxWorkers, 1), AI_WORKER_COUNT);
  }, [maxWorkers]);

  useEffect(() => {
    localStorage.setItem(FOUND_STORAGE_KEY, JSON.stringify(availableNames));
  }, [availableNames]);

  const appendLog = useCallback((line: string) => {
    setLogs((prev) => [line, ...prev].slice(0, 120));
  }, []);

  const performSingleCheck = useCallback(
    async (name: string) => {
      const clean = name.trim().toLowerCase();
      if (!clean) return;

      seenNamesRef.current.add(candidateKey(clean));

      try {
        const result = await checkWithApi(clean);
        const checkedAt = nowLabel();
        const record: CheckRecord = {
          name: result.username,
          platform: "discord",
          status: result.status,
          latencyMs: result.latencyMs,
          checkedAt,
        };

        seenNamesRef.current.add(candidateKey(result.username));

        setHistory((prev) => [record, ...prev].slice(0, 140));
        setCheckedCount((prev) => prev + 1);

        if (result.status === "available") {
          setAvailableNames((prev) => {
            if (prev.some((entry) => entry.name === result.username)) {
              return prev;
            }
            return [
              { name: result.username, platform: "discord", foundAt: formatFoundAt() },
              ...prev,
            ];
          });
          appendLog(
            `${checkedAt} [SUCCESS] DISCORD AVAILABLE: ${result.username} (${result.latencyMs}ms)`,
          );
          if (hitAlertsEnabled) {
            appendLog(`${checkedAt} [ALERT] Hit sound: ${alertSound}`);
          }
          return;
        }

        appendLog(
          `${checkedAt} [INFO] DISCORD TAKEN: ${result.username} (${result.latencyMs}ms)`,
        );
      } catch {
        appendLog(`${nowLabel()} [WARN] Checker API unavailable for "${clean}".`);
      } finally {
        activeWorkersRef.current = Math.max(0, activeWorkersRef.current - 1);
        setActiveWorkers(activeWorkersRef.current);
      }
    },
    [alertSound, appendLog, hitAlertsEnabled],
  );

  useEffect(() => {
    if (!running) return;

    const timer = window.setInterval(() => {
      const openSlots = maxWorkersRef.current - activeWorkersRef.current;
      if (openSlots <= 0) return;

      for (let slot = 0; slot < openSlots; slot += 1) {
        const candidate = pickNextCandidate(
          scanMode,
          seenNamesRef.current,
          singleUsername,
          keyword,
          keywordPosition,
          totalLength,
        );

        if (!candidate) {
          if (activeWorkersRef.current === 0) {
            appendLog(`${nowLabel()} [WARN] Could not generate a new unique username.`);
            setRunning(false);
          }
          break;
        }

        activeWorkersRef.current += 1;
        setActiveWorkers(activeWorkersRef.current);
        void performSingleCheck(candidate);
      }
    }, 180);

    return () => {
      window.clearInterval(timer);
    };
  }, [
    appendLog,
    keyword,
    keywordPosition,
    performSingleCheck,
    running,
    scanMode,
    singleUsername,
    totalLength,
  ]);

  function startScan() {
    if (scanMode === "single") {
      const candidate = sanitizeDiscordBase(singleUsername);
      if (!candidate) {
        appendLog(`${nowLabel()} [WARN] Enter a Discord username to check.`);
        return;
      }
    }
    setPaused(false);
    setRunning(true);
    appendLog(`${nowLabel()} [SYSTEM] Discord scan started.`);
  }

  function pauseScan() {
    if (!running) return;
    setRunning(false);
    setPaused(true);
    appendLog(`${nowLabel()} [SYSTEM] Discord scan paused.`);
  }

  function resumeScan() {
    if (!paused) return;
    setPaused(false);
    setRunning(true);
    appendLog(`${nowLabel()} [SYSTEM] Discord scan resumed.`);
  }

  function stopScan() {
    activeWorkersRef.current = 0;
    setActiveWorkers(0);
    setRunning(false);
    setPaused(false);
    appendLog(`${nowLabel()} [SYSTEM] Discord scan stopped.`);
  }

  async function testChecker() {
    setTestStatus("Testing Discord checker...");
    appendLog(`${nowLabel()} [SYSTEM] Discord checker test started.`);
    try {
      const response = await fetch("/api/checker", { credentials: "include" });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const data = (await response.json()) as {
        status?: string;
        supportedPlatforms?: string[];
      };
      const supportsDiscord = data.supportedPlatforms?.includes("discord") ?? true;
      if (data.status !== "ready" || !supportsDiscord) {
        throw new Error("Checker not ready");
      }
      setTestStatus("Checker working · Discord online");
      appendLog(`${nowLabel()} [SYSTEM] Discord checker OK.`);
    } catch {
      setTestStatus("Checker failed · API unavailable");
      appendLog(`${nowLabel()} [WARN] Discord checker test failed.`);
    }
  }

  function saveConfig() {
    appendLog(
      `${nowLabel()} [SYSTEM] Config saved: ${scanMode}, length ${totalLength}, ${maxWorkers} workers.`,
    );
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      appendLog(`${nowLabel()} [SYSTEM] Copied to clipboard.`);
    } catch {
      appendLog(`${nowLabel()} [WARN] Could not copy to clipboard.`);
    }
  }

  function copyAvailable() {
    const lines = availableNames.map((entry) => entry.name).join("\n");
    void copyText(lines || "");
  }

  function exportAvailable() {
    const lines = availableNames.map((entry) => entry.name);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "discordsniper-available.txt";
    anchor.click();
    URL.revokeObjectURL(url);
    appendLog(`${nowLabel()} [SYSTEM] Exported ${lines.length} usernames.`);
  }

  return (
    <div className="min-h-screen bg-[#03070f] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,_rgba(88,101,242,0.18),_transparent_34%),radial-gradient(circle_at_80%_20%,rgba(47,176,255,0.12),transparent_30%)]" />
      <div className="relative z-10">
        <header className="border-b border-[#20264a] bg-[#070c1c]/90 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 lg:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5865f2] to-[#2ff6ff] text-sm font-bold text-slate-950">
                DS
              </div>
              <div>
                <p className="text-lg font-semibold tracking-tight text-white">DiscordSniper</p>
                <p className="text-[11px] uppercase tracking-[0.28em] text-slate-400">
                  Discord username scanner
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full border border-[#2c3363] bg-[#0b1024] p-1">
                <button
                  type="button"
                  onClick={() => setTab("dashboard")}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    tab === "dashboard"
                      ? "bg-[#5865f2] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => setTab("engine")}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    tab === "engine"
                      ? "bg-[#5865f2] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Engine
                </button>
                <button
                  type="button"
                  onClick={() => setTab("settings")}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    tab === "settings"
                      ? "bg-[#5865f2] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Settings
                </button>
              </div>
              <Link
                href="/app"
                className="rounded-full border border-violet-400/30 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-300/50 hover:bg-violet-500/20"
              >
                ← Roblox Sniper
              </Link>
              <Link
                href="/discord"
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 transition hover:border-white/20 hover:bg-white/10"
              >
                Home
              </Link>
              <button
                type="button"
                onClick={() => void signOut({ callbackUrl: "/discord/login" })}
                className="rounded-full border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:border-rose-400"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        {tab === "dashboard" ? (
          <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-semibold text-white">Dashboard</h1>
                <p className="mt-1 text-sm text-slate-400">
                  Live overview of your DiscordSniper scanner.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab("engine")}
                className="rounded-xl bg-[#5865f2] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6d7bff]"
              >
                Open Engine
              </button>
            </div>

            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: "Status",
                  value: running ? "Scanning" : paused ? "Paused" : "Idle",
                  accent: running ? "text-emerald-300" : "text-slate-200",
                },
                {
                  label: "AI Workers",
                  value: `${running ? activeWorkers : 0}/${AI_WORKER_COUNT}`,
                  accent: "text-white",
                },
                {
                  label: "Checked",
                  value: checkedCount.toLocaleString(),
                  accent: "text-white",
                },
                {
                  label: "Available",
                  value: availableNames.length.toLocaleString(),
                  accent: "text-[#c3d4ff]",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#232b4d] bg-[#070c1d]/90 p-5"
                >
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">
                    {stat.label}
                  </p>
                  <p className={`mt-3 text-3xl font-semibold ${stat.accent}`}>{stat.value}</p>
                </div>
              ))}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-[#232b4d] bg-[#070c1d]/90 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">
                    Recent available
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={copyAvailable}
                      className="rounded-lg border border-[#2c3363] bg-[#0b1024] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-[#5865f2]"
                    >
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={exportAvailable}
                      disabled={availableNames.length === 0}
                      className="rounded-lg border border-[#2c3363] bg-[#0b1024] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-[#5865f2] disabled:opacity-40"
                    >
                      Export
                    </button>
                  </div>
                </div>
                <div className="max-h-72 space-y-2 overflow-auto pr-1">
                  {availableNames.length === 0 ? (
                    <p className="text-sm text-slate-500">No available usernames yet.</p>
                  ) : (
                    availableNames.slice(0, 10).map((entry) => (
                      <div
                        key={entry.name}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#20264a] bg-[#0b1024] px-3 py-2.5"
                      >
                        <span className="font-mono text-sm text-[#c3d4ff]">{entry.name}</span>
                        <button
                          type="button"
                          onClick={() => void copyText(entry.name)}
                          className="rounded border border-[#2c3363] px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-[#5865f2]"
                        >
                          Copy
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-[#232b4d] bg-[#070c1d]/90 p-5">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">
                  Recent checks
                </h2>
                <div className="max-h-72 space-y-1.5 overflow-auto pr-1">
                  {history.length === 0 ? (
                    <p className="text-sm text-slate-500">No checks yet.</p>
                  ) : (
                    history.slice(0, 12).map((entry) => (
                      <div
                        key={`${entry.name}-${entry.checkedAt}`}
                        className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm odd:bg-white/[0.02]"
                      >
                        <span className="truncate font-mono text-slate-200">{entry.name}</span>
                        <span
                          className={
                            entry.status === "available"
                              ? "text-xs text-emerald-300"
                              : "text-xs text-slate-500"
                          }
                        >
                          {entry.status} · {entry.latencyMs}ms
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </main>
        ) : null}

        {tab === "engine" ? (
          <DiscordEnginePanel
            running={running}
            paused={paused}
            scanMode={scanMode}
            totalLength={totalLength}
            singleUsername={singleUsername}
            keyword={keyword}
            threads={maxWorkers}
            checkedCount={checkedCount}
            availableNames={availableNames}
            history={history}
            logs={logs}
            ratePerSec={Math.max(activeWorkers, running ? 1 : 0)}
            resultFilter={resultFilter}
            onResultFilterChange={setResultFilter}
            platform="discord"
            showPlatformSelector={false}
            onSetScanMode={setScanMode}
            onSetTotalLength={setTotalLength}
            onSetSingleUsername={setSingleUsername}
            onSetKeyword={setKeyword}
            onSetThreads={(value) =>
              setMaxWorkers(Math.min(Math.max(value, 1), AI_WORKER_COUNT))
            }
            onStart={startScan}
            onPause={pauseScan}
            onResume={resumeScan}
            onStop={stopScan}
            onTestChecker={() => void testChecker()}
            testStatus={testStatus}
            onCopyAvailable={copyAvailable}
            onExportAvailable={exportAvailable}
            onSetKeywordPosition={setKeywordPosition}
            keywordPosition={keywordPosition}
            onSaveConfiguration={saveConfig}
            onUseProxy={setUseProxy}
            useProxy={useProxy}
            onSaveUsername={(name) => void copyText(name)}
            onCopyUsername={(name) => void copyText(name)}
          />
        ) : null}

        {tab === "settings" ? (
          <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 lg:px-8">
            <div>
              <h1 className="text-3xl font-semibold text-white">Panel Settings</h1>
              <p className="mt-1 text-sm text-slate-400">
                Configure your DiscordSniper scanner defaults. These apply to this panel only.
              </p>
            </div>

            <section className="rounded-2xl border border-[#232b4d] bg-[#070c1d]/90 p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-white">Hit Alerts</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Play a sound when an available username is found.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHitAlertsEnabled((prev) => !prev)}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
                    hitAlertsEnabled
                      ? "border-[#5865f2] bg-[#5865f2]/20 text-[#c3d4ff]"
                      : "border-[#2c3363] bg-[#0b1024] text-slate-400"
                  }`}
                >
                  {hitAlertsEnabled ? "On" : "Off"}
                </button>
              </div>
              <div className="mt-4">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Alert Sound
                </label>
                <select
                  value={alertSound}
                  onChange={(event) => setAlertSound(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#2c3363] bg-[#0b1024] px-3 py-2 text-sm outline-none transition focus:border-[#5865f2]"
                >
                  {SOUND_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            <section className="rounded-2xl border border-[#232b4d] bg-[#070c1d]/90 p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-white">Proxy Routing</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Route checks through residential proxies instead of your direct IP.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUseProxy((prev) => !prev)}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
                    useProxy
                      ? "border-[#5865f2] bg-[#5865f2]/20 text-[#c3d4ff]"
                      : "border-[#2c3363] bg-[#0b1024] text-slate-400"
                  }`}
                >
                  {useProxy ? "Proxies" : "Direct IP"}
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-[#232b4d] bg-[#070c1d]/90 p-6">
              <h2 className="text-lg font-semibold text-white">AI Workers</h2>
              <p className="mt-1 text-sm text-slate-400">
                Number of concurrent workers (max {AI_WORKER_COUNT}).
              </p>
              <div className="mt-4 flex items-center gap-4">
                <input
                  type="range"
                  min={1}
                  max={AI_WORKER_COUNT}
                  value={maxWorkers}
                  onChange={(event) =>
                    setMaxWorkers(
                      Math.min(Math.max(Number(event.target.value), 1), AI_WORKER_COUNT),
                    )
                  }
                  className="w-full accent-[#5865f2]"
                />
                <span className="min-w-[3rem] text-right text-lg font-semibold text-white">
                  {maxWorkers}/{AI_WORKER_COUNT}
                </span>
              </div>
              <button
                type="button"
                onClick={saveConfig}
                className="mt-5 rounded-xl bg-[#5865f2] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6d7bff]"
              >
                Save Settings
              </button>
            </section>
          </main>
        ) : null}
      </div>
    </div>
  );
}
