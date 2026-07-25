"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { FoundUsernamesPanel, type FoundUsername } from "@/components/found-usernames-panel";
import { PanelSidebar, resolvePlanLabel, type PanelView } from "@/components/panel-sidebar";
import type {
  CheckerLookupResult,
  CheckerPlatform,
  CheckerStatus,
} from "@/lib/checker";
import {
  PLAN_ENTITLEMENTS,
  TRIAL_DAYS,
  formatTrialEndDate,
  resolveSessionPlanId,
  type PlanId,
} from "@/lib/plans";

type CheckRecord = {
  name: string;
  platform: CheckerPlatform;
  status: CheckerStatus;
  latencyMs: number;
  checkedAt: string;
};

type SavedName = {
  name: string;
  platform: CheckerPlatform;
  savedAt: string;
};

type FoundName = FoundUsername;

type RoutingMode = "direct" | "proxy";
type ScanMode = "single" | "custom" | "barcode" | "rescan";
type KeywordPosition = "prefix" | "suffix";

const AI_WORKER_COUNT = 40;

const STORAGE_KEY = "sniper-panel-saved";
const FOUND_STORAGE_KEY = "sniper-panel-found";
const FOUND_PAGE_SIZE = 50;
const SOUND_OPTIONS = ["Oh Daddy", "Classic Hit", "Soft Ping", "Air Horn"];
const LETTER_OPTIONS = [3, 4, 5, 6];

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

function platformLabel(platform: CheckerPlatform) {
  return platform === "discord" ? "Discord" : "Roblox";
}

function scanModeLabel(mode: ScanMode) {
  const labels: Record<ScanMode, string> = {
    single: "Single",
    custom: "Custom",
    barcode: "Barcode",
    rescan: "Rescan",
  };
  return labels[mode];
}

function sanitizeBase(raw: string, selectedPlatform: CheckerPlatform) {
  const lower = raw.trim().toLowerCase();
  if (selectedPlatform === "discord") {
    return lower
      .replace(/[^a-z0-9._]/g, "")
      .replace(/\.+/g, ".")
      .replace(/^\.+|\.+$/g, "");
  }
  return lower.replace(/[^a-z0-9_]/g, "");
}

function buildCandidate(
  keyword: string,
  keywordPosition: KeywordPosition,
  totalLength: number,
  selectedPlatform: CheckerPlatform = "roblox",
) {
  const source = sanitizeBase(keyword, selectedPlatform);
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

function candidateKey(selectedPlatform: CheckerPlatform, username: string) {
  return `${selectedPlatform}:${username}`;
}

function pickNextCandidate(
  scanMode: ScanMode,
  seen: Set<string>,
  selectedPlatform: CheckerPlatform,
  singleUsername: string,
  keyword: string,
  keywordPosition: KeywordPosition,
  totalLength: number,
): string | null {
  const isUnused = (name: string) => !seen.has(candidateKey(selectedPlatform, name));

  if (scanMode === "single") {
    const base = sanitizeBase(singleUsername, selectedPlatform);
    if (!base) return null;

    if (isUnused(base)) return base;

    for (let attempt = 0; attempt < 250; attempt++) {
      const lengthBoost = Math.min(attempt % 6, 12 - base.length);
      const targetLength = Math.max(totalLength + lengthBoost, base.length + 1, 3);
      const variant = buildCandidate(base, "prefix", targetLength, selectedPlatform);
      if (isUnused(variant)) return variant;
    }

    return null;
  }

  for (let attempt = 0; attempt < 120; attempt++) {
    const candidate =
      scanMode === "custom"
        ? buildCandidate(keyword, keywordPosition, totalLength, selectedPlatform)
        : buildCandidate("", keywordPosition, totalLength, selectedPlatform);

    if (isUnused(candidate)) return candidate;
  }

  return null;
}

async function checkWithApi(
  name: string,
  platform: CheckerPlatform,
): Promise<CheckerLookupResult> {
  const response = await fetch("/api/checker", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: name, platform }),
  });

  if (!response.ok) {
    throw new Error(`Checker API failed with ${response.status}`);
  }

  return (await response.json()) as CheckerLookupResult;
}

function normalizeFoundEntry(entry: unknown): FoundName | null {
  if (!entry || typeof entry !== "object") return null;
  const source = entry as Partial<FoundName> & { name?: unknown; foundAt?: unknown };

  if (typeof source.name !== "string") return null;

  const platform: CheckerPlatform =
    source.platform === "discord" || source.platform === "roblox"
      ? source.platform
      : "roblox";

  return {
    name: source.name,
    platform,
    foundAt:
      typeof source.foundAt === "string"
        ? source.foundAt
        : new Date().toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }),
  };
}

function normalizeSavedEntry(entry: unknown): SavedName | null {
  if (!entry || typeof entry !== "object") return null;
  const source = entry as Partial<SavedName> & { name?: unknown; savedAt?: unknown };

  if (typeof source.name !== "string" || typeof source.savedAt !== "string") {
    return null;
  }

  const platform: CheckerPlatform =
    source.platform === "discord" || source.platform === "roblox"
      ? source.platform
      : "roblox";

  return {
    name: source.name,
    platform,
    savedAt: source.savedAt,
  };
}

export default function Home() {
  const panelClass =
    "rounded-2xl border border-[#4c2b6a] bg-[#0b0a18]/95 shadow-[0_0_0_1px_rgba(168,85,247,0.16),0_0_30px_rgba(244,63,94,0.12)]";
  const activeChoiceClass = "border-fuchsia-500/70 bg-fuchsia-900/35 text-slate-100";
  const inactiveChoiceClass = "border-slate-800 bg-[#101022] text-slate-400";
  const credits = 3_000_000;

  const [routingMode, setRoutingMode] = useState<RoutingMode>("direct");
  const [platform, setPlatform] = useState<CheckerPlatform>("roblox");
  const [hitAlertsEnabled, setHitAlertsEnabled] = useState(false);
  const [alertSound, setAlertSound] = useState(SOUND_OPTIONS[0]);
  const [scanMode, setScanMode] = useState<ScanMode>("custom");
  const [singleUsername, setSingleUsername] = useState("sniper");
  const [keyword, setKeyword] = useState("krtek");
  const [keywordPosition, setKeywordPosition] = useState<KeywordPosition>("prefix");
  const [totalLength, setTotalLength] = useState(7);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const { data: session } = useSession();
  const sessionPlanId = resolveSessionPlanId({
    role: session?.user?.role,
    plan: session?.user?.plan,
  });
  const planWorkerCap = Math.min(
    Math.max(
      session?.user?.role === "owner" || session?.user?.role === "admin"
        ? PLAN_ENTITLEMENTS.enterprise.maxWorkers
        : (session?.user?.maxWorkers ??
            PLAN_ENTITLEMENTS[sessionPlanId]?.maxWorkers ??
            1),
      1,
    ),
    AI_WORKER_COUNT,
  );
  const [maxWorkers, setMaxWorkers] = useState(() => {
    if (typeof window === "undefined") return planWorkerCap;
    try {
      const raw = localStorage.getItem("lockhandle:max-workers");
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 1) {
        return Math.min(Math.floor(parsed), planWorkerCap);
      }
    } catch {
      // ignore
    }
    return planWorkerCap;
  });
  const [activeView, setActiveView] = useState<PanelView>("overview");
  const [checkedCount, setCheckedCount] = useState(0);
  const [totalLatencyMs, setTotalLatencyMs] = useState(0);
  const [bandwidthBytes, setBandwidthBytes] = useState(0);
  const [proxyRequestsToday, setProxyRequestsToday] = useState(0);
  const [proxyList, setProxyList] = useState("");
  const [showBuyCredits, setShowBuyCredits] = useState(false);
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
  const [foundFilter, setFoundFilter] = useState("");
  const [foundActiveFilter, setFoundActiveFilter] = useState("");
  const [foundPage, setFoundPage] = useState(1);
  const [logs, setLogs] = useState<string[]>([
    `${nowLabel()} [SYSTEM] Panel initialized.`,
    `${nowLabel()} [SYSTEM] Local API access enabled at /api/checker.`,
    `${nowLabel()} [SYSTEM] Waiting for start command.`,
  ]);
  const [saved, setSaved] = useState<SavedName[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((entry) => normalizeSavedEntry(entry))
        .filter((entry): entry is SavedName => entry !== null);
    } catch {
      return [];
    }
  });

  const seenNamesRef = useRef(new Set<string>());
  const activeWorkersRef = useRef(0);
  const maxWorkersRef = useRef(AI_WORKER_COUNT);
  const fillWorkerSlotsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    maxWorkersRef.current = Math.min(Math.max(maxWorkers, 1), planWorkerCap);
  }, [maxWorkers, planWorkerCap]);

  useEffect(() => {
    setMaxWorkers((current) => Math.min(Math.max(current, 1), planWorkerCap));
  }, [planWorkerCap]);

  useEffect(() => {
    try {
      localStorage.setItem("lockhandle:max-workers", String(maxWorkers));
    } catch {
      // ignore
    }
  }, [maxWorkers]);

  useEffect(() => {
    const planId = resolveSessionPlanId({
      role: session?.user?.role,
      plan: session?.user?.plan,
    });
    const modes = PLAN_ENTITLEMENTS[planId]?.scanModes ?? PLAN_ENTITLEMENTS.free.scanModes;
    const lengths = PLAN_ENTITLEMENTS[planId]?.lengths ?? PLAN_ENTITLEMENTS.free.lengths;
    setScanMode((current) =>
      modes.includes(current) ? current : (modes[0] ?? "single"),
    );
    setTotalLength((current) =>
      lengths.includes(current) ? current : (lengths[0] ?? 5),
    );
  }, [session?.user?.plan, session?.user?.role]);

  const selectPlatform = useCallback((next: CheckerPlatform) => {
    setPlatform(next);
    seenNamesRef.current = new Set();
    activeWorkersRef.current = 0;
    setPaused(false);
  }, []);

  useEffect(() => {
    localStorage.setItem(FOUND_STORAGE_KEY, JSON.stringify(availableNames));
  }, [availableNames]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }, [saved]);

  const appendLog = useCallback((line: string) => {
    setLogs((prev) => [line, ...prev].slice(0, 120));
  }, []);

  const performSingleCheck = useCallback(
    async (name: string, selectedPlatform: CheckerPlatform) => {
      const clean = name.trim().toLowerCase();
      if (!clean) {
        return;
      }

      const key = candidateKey(selectedPlatform, clean);
      seenNamesRef.current.add(key);

      try {
        const result = await checkWithApi(clean, selectedPlatform);
        const checkedAt = nowLabel();
        const record: CheckRecord = {
          name: result.username,
          platform: result.platform,
          status: result.status,
          latencyMs: result.latencyMs,
          checkedAt,
        };

        seenNamesRef.current.add(candidateKey(result.platform, result.username));

        setHistory((prev) => [record, ...prev].slice(0, 140));
        setCheckedCount((prev) => prev + 1);
        setTotalLatencyMs((prev) => prev + result.latencyMs);
        setBandwidthBytes((prev) => prev + 1024);
        if (routingMode === "proxy") {
          setProxyRequestsToday((prev) => prev + 1);
        }

        if (result.status === "available") {
          setAvailableNames((prev) => {
            if (
              prev.some(
                (entry) =>
                  entry.name === result.username && entry.platform === result.platform,
              )
            ) {
              return prev;
            }
            return [
              {
                name: result.username,
                platform: result.platform,
                foundAt: formatFoundAt(),
              },
              ...prev,
            ];
          });
          appendLog(
            `${checkedAt} [SUCCESS] ${result.platform.toUpperCase()} AVAILABLE: ${result.username} (${result.latencyMs}ms)`,
          );

          if (hitAlertsEnabled) {
            appendLog(`${checkedAt} [ALERT] Hit sound: ${alertSound}`);
          }
          return;
        }

        appendLog(
          `${checkedAt} [INFO] ${result.platform.toUpperCase()} TAKEN: ${result.username} (${result.latencyMs}ms)`,
        );
      } catch {
        appendLog(
          `${nowLabel()} [WARN] Checker API unavailable for "${clean}" on ${selectedPlatform}.`,
        );
      } finally {
        activeWorkersRef.current = Math.max(0, activeWorkersRef.current - 1);
        // Keep pool topped up immediately so concurrency stays at the set amount.
        fillWorkerSlotsRef.current?.();
      }
    },
    [alertSound, appendLog, hitAlertsEnabled, routingMode],
  );

  useEffect(() => {
    if (!running) {
      fillWorkerSlotsRef.current = null;
      return;
    }

    const fillWorkerSlots = () => {
      const openSlots = maxWorkersRef.current - activeWorkersRef.current;
      if (openSlots <= 0) return;

      for (let slot = 0; slot < openSlots; slot += 1) {
        const candidate = pickNextCandidate(
          scanMode,
          seenNamesRef.current,
          platform,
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
        void performSingleCheck(candidate, platform);
      }
    };

    fillWorkerSlotsRef.current = fillWorkerSlots;
    fillWorkerSlots();
    const timer = window.setInterval(fillWorkerSlots, 120);

    return () => {
      window.clearInterval(timer);
      fillWorkerSlotsRef.current = null;
    };
  }, [
    appendLog,
    keyword,
    keywordPosition,
    performSingleCheck,
    platform,
    running,
    scanMode,
    singleUsername,
    totalLength,
  ]);

  function toggleEngine() {
    if (scanMode === "single" && !running) {
      const candidate = sanitizeBase(singleUsername, platform);
      if (!candidate) {
        appendLog(`${nowLabel()} [WARN] Enter a username for single check.`);
        return;
      }
    }

    if (running) {
      activeWorkersRef.current = 0;
      fillWorkerSlotsRef.current = null;
      setPaused(false);
    } else {
      setPaused(false);
    }

    setRunning((prev) => !prev);
    appendLog(
      `${nowLabel()} [SYSTEM] ${
        scanMode === "single" ? "Single check" : "Engine"
      } ${running ? "stopped" : "started"}.`,
    );
  }

  function saveConfig() {
    appendLog(
      `${nowLabel()} [SYSTEM] Config saved: ${scanMode}, platform ${platform}, length ${totalLength}, ${maxWorkers} workers.`,
    );
  }

  function saveName(entry: FoundName) {
    if (
      saved.some(
        (savedEntry) =>
          savedEntry.name === entry.name && savedEntry.platform === entry.platform,
      )
    ) {
      return;
    }

    const next: SavedName = {
      name: entry.name,
      platform: entry.platform,
      savedAt: new Date().toLocaleString(),
    };
    setSaved((prev) => [next, ...prev].slice(0, 80));
    appendLog(
      `${nowLabel()} [SYSTEM] Saved ${entry.name} (${platformLabel(entry.platform)}).`,
    );
  }

  function removeSaved(name: string, selectedPlatform: CheckerPlatform) {
    setSaved((prev) =>
      prev.filter(
        (entry) => !(entry.name === name && entry.platform === selectedPlatform),
      ),
    );
  }

  function loadUsernameIntoEngine(entry: FoundName | SavedName) {
    selectPlatform("roblox");
    setSingleUsername(entry.name);
    setScanMode("single");
    setActiveView("engine");
    appendLog(`${nowLabel()} [SYSTEM] Loaded ${entry.name} into engine.`);
  }

  async function copyUsername(name: string) {
    try {
      await navigator.clipboard.writeText(name);
      appendLog(`${nowLabel()} [SYSTEM] Copied ${name} to clipboard.`);
    } catch {
      appendLog(`${nowLabel()} [WARN] Could not copy ${name} to clipboard.`);
    }
  }

  async function claimRoblox(name: string) {
    try {
      await navigator.clipboard.writeText(name);
    } catch {
      // clipboard may be unavailable; continue to open signup regardless
    }
    window.open("https://www.roblox.com/CreateAccount", "_blank", "noopener,noreferrer");
    appendLog(
      `${nowLabel()} [SYSTEM] Claiming ${name}: copied to clipboard and opened Roblox sign up.`,
    );
  }

  function getFilteredFoundNames() {
    return availableNames.filter((entry) =>
      entry.name.toLowerCase().includes(foundActiveFilter.toLowerCase()),
    );
  }

  function exportFoundTxt() {
    const lines = getFilteredFoundNames().map((entry) => entry.name);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "found-usernames.txt";
    link.click();
    URL.revokeObjectURL(url);
    appendLog(`${nowLabel()} [SYSTEM] Exported ${lines.length} usernames to TXT.`);
  }

  function exportFoundCsv() {
    const rows = getFilteredFoundNames().map(
      (entry) => `${entry.name},${entry.platform},${entry.foundAt}`,
    );
    const blob = new Blob([`username,platform,found\n${rows.join("\n")}`], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "found-usernames.csv";
    link.click();
    URL.revokeObjectURL(url);
    appendLog(`${nowLabel()} [SYSTEM] Exported ${rows.length} usernames to CSV.`);
  }

  async function copyAllFound() {
    const lines = getFilteredFoundNames().map((entry) => entry.name).join("\n");
    await copyUsername(lines || "");
  }

  const statusLabel = running ? "Running" : "Idle";
  // Show the configured worker count while running (not the in-flight count),
  // so the UI stays at e.g. 5/5 instead of bouncing 2→5→3→5.
  const workerCapacityLabel = `${running ? maxWorkers : 0}/${maxWorkers}`;
  const effectivePlanId = resolveSessionPlanId({
    role: session?.user?.role,
    plan: session?.user?.plan,
  });
  const entitlements =
    PLAN_ENTITLEMENTS[effectivePlanId] ?? PLAN_ENTITLEMENTS.free;
  const allowedScanModes = new Set(entitlements.scanModes);
  const allowedLengths = new Set(entitlements.lengths);
  const availableCount = availableNames.length;
  const sortedSaved = [...saved].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  const avgResponseMs =
    checkedCount > 0 ? (totalLatencyMs / checkedCount).toFixed(1) : "0.0";
  const bandwidthLabel = `${(bandwidthBytes / (1024 * 1024)).toFixed(2)} MB`;
  const systemStatus = running ? "RUNNING" : "OPERATIONAL";
  const proxyCount = proxyList
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean).length;

  const viewTitle: Record<PanelView, string> = {
    overview: "Overview",
    engine: "Engine Controller",
    history: "Found Usernames",
    proxies: "Proxy Manager",
    api: "API Docs",
    settings: "Settings",
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#2e1065_0%,#050308_58%)] text-slate-100 lg:flex">
      <PanelSidebar
        activeView={activeView}
        onNavigate={setActiveView}
        username={
          session?.user?.name ||
          session?.user?.email?.split("@")[0] ||
          session?.user?.email ||
          null
        }
        planLabel={resolvePlanLabel({
          role: session?.user?.role,
          credits: session?.user?.credits,
          planLabel: session?.user?.planLabel,
          plan: session?.user?.plan,
          isTrial: session?.user?.isTrial,
        })}
        onSignOut={() => void signOut({ callbackUrl: "/" })}
      />

      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-5 px-4 py-6 lg:px-7">
        <header className="flex flex-wrap items-start justify-between gap-3 pb-1">
          <div>
            {activeView === "overview" ? (
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.3em] text-fuchsia-300/80">
                LockHandle
              </p>
            ) : null}
            <h1 className="bg-gradient-to-r from-[var(--brand-lavender)] via-[var(--brand-glow)] to-[var(--brand-purple-bright)] bg-clip-text text-[34px] font-semibold tracking-tight text-transparent">
              {viewTitle[activeView]}
            </h1>
            <p className="mt-1 text-sm text-violet-200/70">
              {activeView === "overview"
                ? "Real-time overview of your LockHandle engine."
                : "Lock rare Roblox usernames before someone else does."}
            </p>
          </div>
          {session?.user?.role === "admin" || session?.user?.role === "owner" ? (
            <Link
              href="/admin"
              className="rounded-xl border border-violet-700/60 px-3 py-2 text-sm font-semibold text-violet-100 hover:border-violet-500"
            >
              Switch to Admin Panel
            </Link>
          ) : null}
        </header>

        {activeView === "overview" ? (
          <>
            <section className={`${panelClass} flex flex-wrap items-center justify-between gap-4 p-4`}>
              <div className="flex items-start gap-3">
                <span className="text-2xl text-amber-300">⌂</span>
                <div>
                  <p className="text-sm font-semibold text-violet-100">
                    Residential Proxies (optional)
                  </p>
                  <p className="mt-1 text-sm text-violet-100/65">
                    Upload residential proxies here if you want requests spread across IPs.
                    {proxyCount > 0 ? ` ${proxyCount} proxies loaded.` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveView("proxies")}
                className="rounded-xl border border-[var(--brand-purple)]/70 bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-5 py-2 text-sm font-semibold text-white shadow-[0_0_16px_rgba(155,48,255,0.32)] transition hover:from-[var(--brand-violet)] hover:to-[var(--brand-purple-bright)]"
              >
                Upload Proxies
              </button>
            </section>

            <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
              <div className={`${panelClass} p-4`}>
                <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                  System Status
                </p>
                <span
                  className={`mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${
                    running
                      ? "border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-200"
                      : "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                  }`}
                >
                  {systemStatus}
                </span>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                  Active AI Workers
                </p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">
                  {workerCapacityLabel}
                </p>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                  Successful Operations
                </p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">
                  {checkedCount.toLocaleString()}
                </p>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                  Avg Response
                </p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">{avgResponseMs}ms</p>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                  Bandwidth Used
                </p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">{bandwidthLabel}</p>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                  Proxy Requests Today
                </p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">
                  {proxyRequestsToday.toLocaleString()}
                </p>
              </div>
            </section>

            <section className={`${panelClass} p-4`}>
              <div className="flex items-center justify-between gap-3 border-b border-violet-900/60 pb-3">
                <p className="text-sm font-semibold text-violet-100">Engine Status</p>
                <span className="flex items-center gap-2 text-sm text-violet-300/70">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      running ? "bg-fuchsia-400 animate-pulse" : "bg-slate-500"
                    }`}
                  />
                  {statusLabel.toUpperCase()}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                    Scan Mode
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-violet-100">
                    {scanModeLabel(scanMode)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                    Found Usernames
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-emerald-300">
                    {availableCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">Checked</p>
                  <p className="mt-2 text-2xl font-semibold text-violet-100">
                    {checkedCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                    Available Hits
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-rose-300">
                    {availableCount.toLocaleString()}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-violet-300/55">
                {session?.user
                  ? session.user.role === "admin" || session.user.role === "owner"
                    ? "Unlimited admin credits — checks enabled."
                    : `${session.user.credits.toLocaleString()} credits available on your account.`
                  : `${credits.toLocaleString()} credits available.`}
              </p>
            </section>

            <section className={`${panelClass} p-4`}>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold text-violet-100">Recent Available Usernames</p>
                <button
                  type="button"
                  onClick={() => setActiveView("history")}
                  className="text-xs font-semibold text-rose-300 transition hover:text-rose-200"
                >
                  View all {"->"}
                </button>
              </div>
              <div className="space-y-2">
                {availableNames.length === 0 ? (
                  <p className="text-sm text-violet-300/55">No available usernames yet.</p>
                ) : (
                  availableNames.slice(0, 8).map((entry) => (
                    <div
                      key={`${entry.platform}-${entry.name}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-900/70 bg-[#151028] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-fuchsia-200">{entry.name}</span>
                        <span className="rounded-full bg-violet-900/70 px-2 py-0.5 text-[10px] uppercase tracking-wide text-violet-200">
                          {platformLabel(entry.platform)}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        {entry.platform === "roblox" ? (
                          <button
                            type="button"
                            onClick={() => void claimRoblox(entry.name)}
                            className="rounded border border-emerald-400/60 bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-200 transition hover:border-emerald-300"
                          >
                            Claim
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => loadUsernameIntoEngine(entry)}
                          className="rounded border border-fuchsia-400/50 px-2 py-1 text-xs font-semibold text-fuchsia-200 transition hover:border-fuchsia-300"
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyUsername(entry.name)}
                          className="rounded border border-violet-700/60 px-2 py-1 text-xs font-semibold text-violet-200 transition hover:border-violet-500"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <button
              type="button"
              onClick={() => setActiveView("engine")}
              className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-4 py-3 text-lg font-semibold text-white shadow-[0_0_20px_rgba(155,48,255,0.34)] transition hover:from-[var(--brand-violet)] hover:to-[var(--brand-purple-bright)]"
            >
              Open Engine Controller
            </button>
          </>
        ) : null}

        {activeView === "engine" ? (
          <>
        <section className={`${panelClass} flex items-center justify-between px-4 py-3`}>
          <p className="text-sm text-violet-100/75">
            <span className="mr-2 text-fuchsia-300">◎</span>
            <span className="font-semibold text-fuchsia-200">Proxies optional.</span> Upload
            residential proxies in{" "}
            <button
              type="button"
              onClick={() => setActiveView("proxies")}
              className="font-semibold text-rose-300 transition hover:text-rose-200"
            >
              Proxy Manager
            </button>
          </p>
        </section>

        <section className={`${panelClass} p-4`}>
          <h2 className="text-lg font-semibold text-violet-100">Request Routing</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setRoutingMode("direct")}
              className={`rounded-xl border p-4 text-left transition ${
                routingMode === "direct"
                  ? "border-fuchsia-500/70 bg-fuchsia-900/30"
                  : inactiveChoiceClass
              }`}
            >
              <p className="text-xl text-violet-100">⌂ Direct IP</p>
              <p className="mt-1 text-sm text-violet-100/60">
                Use your connection. No proxy required.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setRoutingMode("proxy")}
              className={`rounded-xl border p-4 text-left transition ${
                routingMode === "proxy"
                  ? "border-fuchsia-500/70 bg-fuchsia-900/30"
                  : inactiveChoiceClass
              }`}
            >
              <p className="text-xl text-violet-100">◎ Use Proxies</p>
              <p className="mt-1 text-sm text-violet-100/60">
                {proxyCount > 0
                  ? `${proxyCount} proxies loaded and ready.`
                  : "No proxies uploaded yet."}
              </p>
            </button>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
          <div className={`${panelClass} p-4`}>
            <h2 className="text-2xl font-semibold text-violet-100">Scan Configuration</h2>

            <div className="mt-5">
              <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                Target platform
              </label>
              <div className="mt-2">
                <div
                  className={`rounded-xl border px-3 py-2 text-sm font-medium ${activeChoiceClass}`}
                >
                  Roblox Username
                </div>
              </div>
            </div>

            <div className="mt-5">
              <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                Scan mode
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
                {[
                  { id: "single" as const, label: "Single Check" },
                  { id: "custom" as const, label: "Custom Word" },
                  { id: "barcode" as const, label: "Barcode" },
                  { id: "rescan" as const, label: "Rescan" },
                ].map((option) => {
                  const locked = !allowedScanModes.has(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={locked}
                      title={
                        locked
                          ? `${entitlements.label} plan does not include ${option.label}`
                          : undefined
                      }
                      onClick={() => setScanMode(option.id)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                        locked
                          ? "cursor-not-allowed border-violet-950 bg-[#0d0b16] text-violet-500/45"
                          : scanMode === option.id
                            ? activeChoiceClass
                            : inactiveChoiceClass
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {session?.user?.isTrial ? (
                <p className="mt-2 text-xs text-[var(--brand-glow)]/80">
                  Trial active
                  {session.user.trialEndsAt
                    ? ` until ${new Date(session.user.trialEndsAt).toLocaleDateString()}`
                    : ""}
                  .
                </p>
              ) : null}
            </div>

            <div className="mt-4">
              <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                Letter scans
              </label>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {LETTER_OPTIONS.map((length) => {
                  const locked = !allowedLengths.has(length);
                  return (
                    <button
                      key={length}
                      type="button"
                      disabled={locked}
                      title={
                        locked
                          ? `${entitlements.label} plan does not include ${length}L scans`
                          : undefined
                      }
                      onClick={() => setTotalLength(length)}
                      className={`rounded-xl border px-3 py-2 text-sm transition ${
                        locked
                          ? "cursor-not-allowed border-violet-950 bg-[#0d0b16] text-violet-500/45"
                          : totalLength === length
                            ? activeChoiceClass
                            : inactiveChoiceClass
                      }`}
                    >
                      {length} Letters
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={toggleEngine}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-4 py-3 text-lg font-semibold text-white shadow-[0_0_20px_rgba(155,48,255,0.34)] transition hover:from-[var(--brand-violet)] hover:to-[var(--brand-purple-bright)]"
            >
              ▶{" "}
              {running
                ? scanMode === "single"
                  ? "Stop Single Check"
                  : "Stop Engine"
                : scanMode === "single"
                  ? "Run Single Check"
                  : "Start Engine"}
            </button>

            {scanMode === "single" ? (
              <div className="mt-5">
                <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                  Username
                </label>
                <input
                  value={singleUsername}
                  onChange={(event) => setSingleUsername(event.target.value)}
                  placeholder="Enter username..."
                  className="mt-2 w-full rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 text-base outline-none ring-fuchsia-500/40 transition focus:ring"
                />
              </div>
            ) : null}

            {scanMode === "custom" ? (
              <>
                <div className="mt-5">
                  <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                    Keyword(s)
                  </label>
                  <input
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder="Enter keyword..."
                    className="mt-2 w-full rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 text-base outline-none ring-fuchsia-500/40 transition focus:ring"
                  />
                </div>

                <div className="mt-4">
                  <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                    Keyword position
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setKeywordPosition("prefix")}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                        keywordPosition === "prefix" ? activeChoiceClass : inactiveChoiceClass
                      }`}
                    >
                      Prefix
                    </button>
                    <button
                      type="button"
                      onClick={() => setKeywordPosition("suffix")}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                        keywordPosition === "suffix" ? activeChoiceClass : inactiveChoiceClass
                      }`}
                    >
                      Suffix
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            <div className="mt-4">
              <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                # Total length: {totalLength}
              </label>
              <input
                type="range"
                min={3}
                max={12}
                value={totalLength}
                onChange={(event) => setTotalLength(Number(event.target.value))}
                className="mt-2 h-2 w-full accent-fuchsia-500"
              />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                  AI workers
                </label>
                <span className="font-mono text-sm font-semibold text-violet-100">
                  {maxWorkers}/{planWorkerCap}
                </span>
              </div>
              <p className="mt-1 text-xs text-violet-300/55">
                Concurrent checkers for your plan (max {planWorkerCap} on{" "}
                {session?.user?.planLabel ?? entitlements.label}).
              </p>
              <input
                type="range"
                min={1}
                max={Math.max(planWorkerCap, 1)}
                value={Math.min(maxWorkers, planWorkerCap)}
                disabled={planWorkerCap <= 1}
                onChange={(event) =>
                  setMaxWorkers(
                    Math.min(
                      Math.max(Number(event.target.value) || 1, 1),
                      planWorkerCap,
                    ),
                  )
                }
                className="mt-2 h-2 w-full accent-fuchsia-500 disabled:opacity-50"
              />
              {planWorkerCap <= 1 ? (
                <p className="mt-1 text-xs text-violet-400/70">
                  Free plan is limited to 1 worker. Upgrade for more.
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={saveConfig}
              className="mt-4 w-full rounded-xl border border-violet-700/60 bg-[#141024] py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-500"
            >
              Save Configuration
            </button>
          </div>

          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className={`${panelClass} p-4`}>
                <p className="text-sm text-violet-300/60">Status</p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">{statusLabel}</p>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-sm text-violet-300/60">AI Workers</p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">
                  {workerCapacityLabel}
                </p>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-sm text-violet-300/60">Checked</p>
                <p className="mt-2 text-4xl font-semibold text-violet-100">{checkedCount}</p>
              </div>
              <div className={`${panelClass} p-4`}>
                <p className="text-sm text-violet-300/60">Available</p>
                <p className="mt-2 text-4xl font-semibold text-fuchsia-200">{availableCount}</p>
              </div>
            </div>

            <div className={`${panelClass} p-4`}>
              <p className="font-mono text-sm uppercase tracking-[0.22em] text-violet-200/70">
                Found available ({availableCount})
              </p>
              <div className="mt-3 max-h-52 space-y-2 overflow-auto pr-1">
                {availableNames.length === 0 ? (
                  <p className="text-sm text-violet-300/55">No available names yet.</p>
                ) : (
                  availableNames.map((entry) => (
                    <div
                      key={`${entry.platform}-${entry.name}`}
                      className="flex items-center justify-between gap-2 rounded bg-[#140f24] px-2 py-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-lg text-fuchsia-200">{entry.name}</span>
                        <span className="rounded-full bg-violet-900/70 px-2 py-0.5 text-[10px] uppercase tracking-wide text-violet-200">
                          {platformLabel(entry.platform)}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        {entry.platform === "roblox" ? (
                          <button
                            type="button"
                            onClick={() => void claimRoblox(entry.name)}
                            className="rounded border border-emerald-400/60 bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-200 transition hover:border-emerald-300"
                          >
                            Claim
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => saveName(entry)}
                          className="rounded border border-fuchsia-400/50 px-2 py-1 text-xs font-semibold text-fuchsia-200 transition hover:border-fuchsia-300"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => loadUsernameIntoEngine(entry)}
                          className="rounded border border-violet-700/60 px-2 py-1 text-xs font-semibold text-violet-200 transition hover:border-violet-500"
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyUsername(entry.name)}
                          className="rounded border border-violet-700/60 px-2 py-1 text-xs font-semibold text-violet-200 transition hover:border-violet-500"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className={`${panelClass} p-4`}>
              <div className="mb-3 flex items-center justify-between">
                <p className="font-mono text-lg text-violet-100">engine-output.log</p>
                <p className="text-xs text-violet-300/60">{logs.length} lines</p>
              </div>
              <div className="h-64 overflow-auto rounded-lg border border-violet-900/70 bg-[#0b0916] p-3">
                {logs.map((line, index) => (
                  <p
                    key={`${line}-${index}`}
                    className={`font-mono text-sm ${
                      line.includes("AVAILABLE")
                        ? "text-fuchsia-200"
                        : line.includes("[WARN]")
                          ? "text-rose-300"
                          : "text-violet-200/75"
                    }`}
                  >
                    {line}
                  </p>
                ))}
              </div>
            </div>

            <div className={`${panelClass} p-4`}>
              <p className="text-sm text-violet-300/60">Last checks</p>
              <div className="mt-3 space-y-1.5">
                {history.slice(0, 5).map((entry) => (
                  <div
                    key={`${entry.platform}-${entry.name}-${entry.checkedAt}`}
                    className="flex items-center justify-between rounded-lg border border-violet-900/70 bg-[#151028] px-2 py-1.5 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-violet-100">{entry.name}</span>
                      <span className="rounded-full bg-violet-900/70 px-2 py-0.5 text-[10px] uppercase tracking-wide text-violet-200">
                        {platformLabel(entry.platform)}
                      </span>
                    </div>
                    <span
                      className={
                        entry.status === "available" ? "text-fuchsia-200" : "text-violet-300/65"
                      }
                    >
                      {entry.status} ({entry.latencyMs}ms)
                    </span>
                  </div>
                ))}
                {history.length === 0 ? (
                  <p className="text-sm text-violet-300/55">No checks yet.</p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
          </>
        ) : null}

        {activeView === "history" ? (
          <FoundUsernamesPanel
            entries={availableNames}
            filter={foundFilter}
            activeFilter={foundActiveFilter}
            page={foundPage}
            pageSize={FOUND_PAGE_SIZE}
            onFilterChange={setFoundFilter}
            onSearch={() => {
              setFoundActiveFilter(foundFilter.trim());
              setFoundPage(1);
            }}
            onPageChange={setFoundPage}
            onUse={loadUsernameIntoEngine}
            onClaim={(entry) => void claimRoblox(entry.name)}
            onExportTxt={exportFoundTxt}
            onExportCsv={exportFoundCsv}
            onCopyAll={() => void copyAllFound()}
          />
        ) : null}

        {activeView === "proxies" ? (
          <section className={`${panelClass} p-4`}>
            <h2 className="text-lg font-semibold text-violet-100">Upload Proxies</h2>
            <p className="mt-1 text-sm text-violet-100/65">
              Paste residential proxies one per line. Format: host:port or user:pass@host:port
            </p>
            <textarea
              rows={10}
              value={proxyList}
              onChange={(event) => setProxyList(event.target.value)}
              placeholder="127.0.0.1:8080"
              className="mt-4 w-full rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 font-mono text-sm outline-none ring-fuchsia-500/40 transition focus:ring"
            />
            <button
              type="button"
              onClick={() =>
                appendLog(
                  `${nowLabel()} [SYSTEM] Saved ${proxyCount} proxies locally.`,
                )
              }
              className="mt-3 rounded-xl border border-violet-700/60 bg-[#141024] px-4 py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-500"
            >
              Save Proxies
            </button>
          </section>
        ) : null}

        {activeView === "api" ? (
          <section className={`${panelClass} space-y-4 p-4 font-mono text-sm text-violet-100/80`}>
            <p>GET /api/checker?username=exampleName&platform=roblox</p>
            <p>POST /api/checker</p>
            <pre className="overflow-auto rounded-lg border border-violet-900/70 bg-[#0b0916] p-3 text-violet-200">
{`{
  "username": "exampleName",
  "platform": "roblox"
}`}
            </pre>
            <p className="text-violet-300/65">
              Local: http://localhost:3000/api/checker
            </p>
            <p className="text-violet-300/65">
              Auth: signed-in session, panel password, or checker API key.
            </p>
            <pre className="overflow-auto rounded-lg border border-violet-900/70 bg-[#0b0916] p-3 text-violet-200">
{`Authorization: Bearer <CHECKER_API_KEY>
# or
X-Checker-Api-Key: <CHECKER_API_KEY>`}
            </pre>
            <p className="text-violet-300/65">
              Set <span className="text-violet-200">CHECKER_API_KEY</span> in{" "}
              <span className="text-violet-200">.env.local</span>. Keep it secret.
              Use HTTPS in production; never put the key in client-side code.
            </p>
          </section>
        ) : null}

        {activeView === "settings" ? (
          <>
          {/* Subscription & Credits Section */}
          <section className={`${panelClass} p-4`}>
            <h2 className="text-lg font-semibold text-violet-100">Subscription & Credits</h2>
            
            {/* Current Plan */}
            <div className="mt-4 rounded-xl border border-violet-800/50 bg-[#120e22]/80 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-violet-300/60">Current Plan</p>
                  <p className="mt-1 text-xl font-semibold text-violet-100">
                    {session?.user?.planLabel ?? entitlements.label}
                  </p>
                  <p className="mt-1 text-sm text-violet-300/70">
                    {session?.user?.isTrial
                      ? `Trial ends ${
                          formatTrialEndDate(session.user.trialEndsAt) ?? "soon"
                        } · ${entitlements.monthlyCredits.toLocaleString()} credits`
                      : entitlements.monthlyPrice > 0
                        ? `$${entitlements.monthlyPrice}/month · ${entitlements.monthlyCredits.toLocaleString()} credits`
                        : `Free · ${session?.user?.credits?.toLocaleString() ?? entitlements.monthlyCredits.toLocaleString()} credits`}
                  </p>
                </div>
                <Link
                  href={
                    session?.user?.hasUsedTrial || session?.user?.isTrial
                      ? "/checkout?plan=Pro&billing=monthly"
                      : "/checkout?plan=Pro&trial=1"
                  }
                  className="rounded-xl bg-gradient-to-r from-[var(--brand-violet)] to-[var(--brand-purple)] px-4 py-2 text-sm font-semibold text-white transition hover:from-[var(--brand-purple)] hover:to-[var(--brand-purple-bright)]"
                >
                  {session?.user?.isTrial
                    ? "Upgrade"
                    : session?.user?.hasUsedTrial
                      ? "Subscribe"
                      : "Start trial"}
                </Link>
              </div>
            </div>

            {/* Credit Balance */}
            <div className="mt-4 rounded-xl border border-violet-800/50 bg-[#120e22]/80 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-violet-300/60">Credit Balance</p>
                  <p className="mt-1 text-2xl font-semibold text-violet-100">
                    {(session?.user?.credits ?? 0).toLocaleString()}
                  </p>
                  <p className="mt-1 text-sm text-violet-300/70">credits remaining</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBuyCredits(true)}
                  className="rounded-xl border border-violet-700/60 bg-[#141024] px-4 py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-500"
                >
                  Buy Credits
                </button>
              </div>
            </div>

            {/* Available Plans */}
            <div className="mt-4">
              <p className="text-xs uppercase tracking-[0.2em] text-violet-300/60">Available Plans</p>
              <div className="mt-3 space-y-3">
                <div
                  className={`rounded-xl border p-4 ${
                    effectivePlanId === "starter"
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-violet-800/50 bg-[#120e22]/80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-lg font-semibold text-violet-100">Starter</p>
                      <p className="mt-1 text-sm text-violet-300/70">$9.99/month · 5,000 credits</p>
                    </div>
                    {effectivePlanId === "starter" ? (
                      <span className="rounded-full bg-violet-500 px-2 py-0.5 text-xs font-semibold text-white">
                        {session?.user?.isTrial ? "Trial" : "Current"}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-violet-300/60">
                    <p>• 2 AI workers</p>
                    <p>• Single & barcode scan modes</p>
                    <p>• Base support</p>
                    <p>• Roblox checker only</p>
                  </div>
                  {effectivePlanId !== "starter" && !session?.user?.hasUsedTrial ? (
                    <Link
                      href="/checkout?plan=Starter&trial=1"
                      className="mt-3 block w-full rounded-xl border border-violet-700/60 bg-[#141024] px-4 py-2 text-center text-sm font-semibold text-violet-100 transition hover:border-violet-500"
                    >
                      {`Start ${TRIAL_DAYS}-day trial`}
                    </Link>
                  ) : null}
                </div>

                <div
                  className={`rounded-xl border p-4 ${
                    effectivePlanId === "pro"
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-violet-800/50 bg-[#120e22]/80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-lg font-semibold text-violet-100">Pro</p>
                      <p className="mt-1 text-sm text-violet-300/70">$49.99/month · 15,000 credits</p>
                    </div>
                    {effectivePlanId === "pro" ? (
                      <span className="rounded-full bg-violet-500 px-2 py-0.5 text-xs font-semibold text-white">
                        {session?.user?.isTrial ? "Trial" : "Current"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-semibold text-white">
                        Popular
                      </span>
                    )}
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-violet-300/60">
                    <p>• 15 AI workers</p>
                    <p>• Single, barcode, 4L & 5L scan modes</p>
                    <p>• Priority support</p>
                    <p>• Roblox checker only</p>
                  </div>
                  {effectivePlanId !== "pro" ? (
                    <Link
                      href={
                        session?.user?.hasUsedTrial
                          ? "/checkout?plan=Pro&billing=monthly"
                          : "/checkout?plan=Pro&trial=1"
                      }
                      className="mt-3 block w-full rounded-xl border border-violet-700/60 bg-[#141024] px-4 py-2 text-center text-sm font-semibold text-violet-100 transition hover:border-violet-500"
                    >
                      {session?.user?.hasUsedTrial ? "Upgrade to Pro" : `Start ${TRIAL_DAYS}-day trial`}
                    </Link>
                  ) : null}
                </div>

                <div className="rounded-xl border border-violet-800/50 bg-[#120e22]/80 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-lg font-semibold text-violet-100">Enterprise</p>
                      <p className="mt-1 text-sm text-violet-300/70">$99.99/month · 200,000 credits</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-violet-300/60">
                    <p>• All AI workers</p>
                    <p>• All scan modes</p>
                    <p>• 24/7 support</p>
                    <p>• Roblox & Discord checkers</p>
                    <p>• No free trial</p>
                    <p>• Team / reseller access — contact us</p>
                  </div>
                  <Link
                    href="/checkout?plan=Enterprise&billing=monthly"
                    className="mt-3 block w-full rounded-xl border border-violet-700/60 bg-[#141024] px-4 py-2 text-center text-sm font-semibold text-violet-100 transition hover:border-violet-500"
                  >
                    Upgrade to Enterprise
                  </Link>
                </div>
              </div>
            </div>

            {/* Credit Packages */}
            <div id="credit-top-up" className="mt-4 scroll-mt-6">
              <p className="text-xs uppercase tracking-[0.2em] text-violet-300/60">Credit Top-Up</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Link
                  href="/checkout?package=Starter%20Pack&billing=one-time"
                  className="rounded-lg border border-violet-800/50 bg-[#1d1633] px-3 py-3 text-center transition hover:border-violet-700"
                >
                  <p className="text-sm font-semibold text-violet-100">1,000 credits</p>
                  <p className="text-xs text-violet-300/70">$9.99</p>
                </Link>
                <Link
                  href="/checkout?package=Standard%20Pack&billing=one-time"
                  className="rounded-lg border border-violet-800/50 bg-[#1d1633] px-3 py-3 text-center transition hover:border-violet-700"
                >
                  <p className="text-sm font-semibold text-violet-100">5,500 credits</p>
                  <p className="text-xs text-violet-300/70">$39.99</p>
                </Link>
                <Link
                  href="/checkout?package=Pro%20Pack&billing=one-time"
                  className="rounded-lg border border-violet-800/50 bg-[#1d1633] px-3 py-3 text-center transition hover:border-violet-700"
                >
                  <p className="text-sm font-semibold text-violet-100">11,500 credits</p>
                  <p className="text-xs text-violet-300/70">$69.99</p>
                </Link>
                <Link
                  href="/checkout?package=Enterprise%20Pack&billing=one-time"
                  className="rounded-lg border border-violet-800/50 bg-[#1d1633] px-3 py-3 text-center transition hover:border-violet-700"
                >
                  <p className="text-sm font-semibold text-violet-100">30,000 credits</p>
                  <p className="text-xs text-violet-300/70">$149.99</p>
                </Link>
              </div>
            </div>
          </section>

          <section className={`${panelClass} p-4`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-violet-100">Hit Alerts</h2>
                <p className="text-sm text-violet-100/65">
                  Play a sound when an available username is found.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHitAlertsEnabled((prev) => !prev)}
                className={`rounded-lg border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
                  hitAlertsEnabled
                    ? "border-fuchsia-500/70 bg-fuchsia-500/20 text-fuchsia-200"
                    : "border-violet-800 bg-violet-950/60 text-violet-300/50"
                }`}
              >
                {hitAlertsEnabled ? "On" : "Off"}
              </button>
            </div>
            <div className="mt-4">
              <label className="text-xs uppercase tracking-[0.2em] text-violet-300/60">
                Alert Sound
              </label>
              <div className="mt-2 flex gap-2">
                <select
                  value={alertSound}
                  onChange={(event) => setAlertSound(event.target.value)}
                  className="flex-1 rounded-xl border border-violet-700/60 bg-[#18122c] px-3 py-2 text-sm outline-none ring-fuchsia-500/40 transition focus:ring"
                >
                  {SOUND_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="rounded-xl border border-violet-700/60 bg-[#18122c] px-3 text-sm text-violet-100"
                >
                  ▶
                </button>
              </div>
            </div>
          </section>

          <section className={`${panelClass} p-4`}>
            <p className="text-sm font-semibold text-violet-100">Saved Names</p>
            <div className="mt-3 max-h-72 space-y-2 overflow-auto pr-1">
              {sortedSaved.length === 0 ? (
                <p className="text-sm text-violet-300/55">No saved names yet.</p>
              ) : (
                sortedSaved.map((entry) => (
                  <div
                    key={`${entry.platform}-${entry.name}-${entry.savedAt}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-violet-900/70 bg-[#161129] px-2 py-2"
                  >
                    <div>
                      <p className="font-mono text-sm text-fuchsia-200">{entry.name}</p>
                      <p className="text-[11px] text-violet-300/55">{entry.savedAt}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => loadUsernameIntoEngine(entry)}
                        className="text-xs text-fuchsia-200 transition hover:text-fuchsia-100"
                      >
                        Use
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSaved(entry.name, entry.platform)}
                        className="text-xs text-rose-300 transition hover:text-rose-200"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
          </>
        ) : null}
      </main>

      {showBuyCredits ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowBuyCredits(false)}
        >
          <div
            className={`${panelClass} w-full max-w-lg p-5`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-violet-100">Buy credits</h3>
                <p className="mt-1 text-sm text-violet-300/70">
                  Top up your balance. One-time purchase, credits never expire.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBuyCredits(false)}
                className="rounded-lg border border-violet-800 px-2 py-1 text-sm text-violet-200 transition hover:border-violet-500"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                { name: "Starter Pack", credits: "1,000", price: "$9.99" },
                { name: "Standard Pack", credits: "5,000 +500", price: "$39.99" },
                { name: "Pro Pack", credits: "10,000 +1,500", price: "$69.99" },
                { name: "Enterprise Pack", credits: "25,000 +5,000", price: "$149.99" },
              ].map((pkg) => (
                <a
                  key={pkg.name}
                  href={`/checkout?package=${encodeURIComponent(pkg.name)}&billing=one-time`}
                  className="flex flex-col rounded-xl border border-violet-800/60 bg-[#141024] p-4 transition hover:border-fuchsia-500/70"
                >
                  <span className="text-xs uppercase tracking-[0.16em] text-violet-300/60">
                    {pkg.name}
                  </span>
                  <span className="mt-2 text-lg font-semibold text-violet-100">
                    {pkg.credits} credits
                  </span>
                  <span className="mt-1 text-sm text-fuchsia-200">{pkg.price}</span>
                </a>
              ))}
            </div>

            <a
              href="/pricing"
              className="mt-4 block rounded-xl border border-violet-700/60 bg-[#141024] px-4 py-2 text-center text-sm font-semibold text-violet-100 transition hover:border-violet-500"
            >
              See subscription plans
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
