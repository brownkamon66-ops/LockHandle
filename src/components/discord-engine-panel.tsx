"use client";

import type { CheckerPlatform, CheckerStatus } from "@/lib/checker";

type ScanMode = "single" | "custom" | "barcode" | "rescan";

type CheckRecord = {
  name: string;
  platform: CheckerPlatform;
  status: CheckerStatus;
  latencyMs: number;
  checkedAt: string;
};

type FoundName = {
  name: string;
  platform: CheckerPlatform;
  foundAt: string;
};

type DiscordEnginePanelProps = {
  running: boolean;
  paused: boolean;
  scanMode: ScanMode;
  totalLength: number;
  singleUsername: string;
  keyword: string;
  threads: number;
  checkedCount: number;
  availableNames: FoundName[];
  history: CheckRecord[];
  logs: string[];
  ratePerSec: number;
  resultFilter: string;
  onResultFilterChange: (value: string) => void;
  platform: CheckerPlatform;
  showPlatformSelector?: boolean;
  onSelectPlatform?: (platform: CheckerPlatform) => void;
  onSetScanMode: (mode: ScanMode) => void;
  onSetTotalLength: (length: number) => void;
  onSetSingleUsername: (value: string) => void;
  onSetKeyword: (value: string) => void;
  onSetThreads: (value: number) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onTestChecker: () => void;
  testStatus: string;
  onCopyAvailable: () => void;
  onExportAvailable: () => void;
  onSetKeywordPosition?: (position: "prefix" | "suffix") => void;
  keywordPosition?: "prefix" | "suffix";
  onSaveConfiguration?: () => void;
  onUseProxy?: (useProxy: boolean) => void;
  useProxy?: boolean;
  onSaveUsername?: (name: string) => void;
  onCopyUsername?: (name: string) => void;
};

const MODE_BUTTONS: Array<{
  id: string;
  label: string;
  mode: ScanMode;
  length?: number;
  hint?: string;
}> = [
  { id: "single", label: "Single Check", mode: "single" },
  { id: "custom", label: "Custom Word", mode: "custom" },
  { id: "barcode", label: "Barcode", mode: "barcode" },
  { id: "rescan", label: "Rescan", mode: "rescan" },
];

const LETTER_SCAN_BUTTONS = [
  { id: "3l", label: "3 Letters", length: 3 },
  { id: "4l", label: "4 Letters", length: 4 },
  { id: "5l", label: "5 Letters", length: 5 },
  { id: "6l", label: "6 Letters", length: 6 },
];

function isModeActive(
  button: (typeof MODE_BUTTONS)[number],
  scanMode: ScanMode,
  totalLength: number,
) {
  if (button.id === "single") return scanMode === "single";
  if (button.id === "custom") return scanMode === "custom";
  if (button.id === "barcode") return scanMode === "barcode";
  if (button.id === "rescan") return scanMode === "rescan";
  return false;
}

function isLetterScanActive(button: typeof LETTER_SCAN_BUTTONS[number], totalLength: number) {
  return totalLength === button.length;
}

export function DiscordEnginePanel({
  running,
  paused,
  scanMode,
  totalLength,
  singleUsername,
  keyword,
  threads,
  checkedCount,
  availableNames,
  history,
  logs,
  ratePerSec,
  resultFilter,
  onResultFilterChange,
  platform,
  showPlatformSelector,
  onSelectPlatform,
  onSetScanMode,
  onSetTotalLength,
  onSetSingleUsername,
  onSetKeyword,
  onSetThreads,
  onStart,
  onPause,
  onResume,
  onStop,
  onTestChecker,
  testStatus,
  onCopyAvailable,
  onExportAvailable,
  onSetKeywordPosition,
  keywordPosition = "prefix",
  onSaveConfiguration,
  onUseProxy,
  useProxy = false,
  onSaveUsername,
  onCopyUsername,
}: DiscordEnginePanelProps) {
  const discordAvailable = availableNames.filter((entry) => entry.platform === "discord");
  const filteredAvailable = discordAvailable.filter((entry) =>
    entry.name.toLowerCase().includes(resultFilter.trim().toLowerCase()),
  );
  const statusLabel = running ? "SCANNING" : paused ? "PAUSED" : "Idle";
  const enabledPlatformSelector = showPlatformSelector ?? true;

  return (
    <section className="min-h-screen bg-[var(--brand-bg)] text-slate-100">
      {/* Proxy Banner */}
      <div className="border-b border-violet-900/40 bg-gradient-to-r from-[var(--brand-indigo)]/40 to-[var(--brand-purple-deep)]/25 px-4 py-3">
        <p className="text-center text-sm text-violet-200/80">
          Proxies optional. Upload residential proxies in Proxy Manager
        </p>
      </div>

      <div className="mx-auto max-w-7xl p-4">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column - Configuration */}
          <div className="lg:col-span-2 space-y-6">
            {/* Request Routing */}
            <div className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
                Request Routing
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onUseProxy?.(false)}
                  className={`rounded-xl border p-4 text-left transition ${
                    !useProxy
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-violet-800/50 bg-[#1d1633] hover:border-violet-700"
                  }`}
                >
                  <p className={`text-sm font-semibold ${!useProxy ? "text-violet-100" : "text-violet-300/70"}`}>
                    Direct IP
                  </p>
                  <p className="mt-1 text-xs text-violet-300/50">
                    Use your connection. No proxy required.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onUseProxy?.(true)}
                  className={`rounded-xl border p-4 text-left transition ${
                    useProxy
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-violet-800/50 bg-[#1d1633] hover:border-violet-700"
                  }`}
                >
                  <p className={`text-sm font-semibold ${useProxy ? "text-violet-100" : "text-violet-300/70"}`}>
                    Use Proxies
                  </p>
                  <p className="mt-1 text-xs text-violet-300/50">
                    No proxies uploaded yet.
                  </p>
                </button>
              </div>
            </div>

            {/* Scan Configuration */}
            <div className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
                Scan Configuration
              </p>

              {/* Target Platform */}
              {enabledPlatformSelector ? (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                    Target Platform
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPlatform?.("roblox")}
                      className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                        platform === "roblox"
                          ? "border-violet-500 bg-violet-500/20 text-violet-100"
                          : "border-violet-800/50 bg-[#1d1633] text-violet-300/70 hover:border-violet-700"
                      }`}
                    >
                      Roblox Username
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectPlatform?.("discord")}
                      className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                        platform === "discord"
                          ? "border-violet-500 bg-violet-500/20 text-violet-100"
                          : "border-violet-800/50 bg-[#1d1633] text-violet-300/70 hover:border-violet-700"
                      }`}
                    >
                      Discord Username
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Scan Mode */}
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                  Scan Mode
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MODE_BUTTONS.map((button) => {
                    const active = isModeActive(button, scanMode, totalLength);
                    return (
                      <button
                        key={button.id}
                        type="button"
                        onClick={() => onSetScanMode(button.mode)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? "border-violet-500 bg-violet-500/20 text-violet-100"
                            : "border-violet-800/50 bg-[#1d1633] text-violet-300/70 hover:border-violet-700"
                        }`}
                      >
                        {button.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Letter Scans */}
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                  Letter Scans
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {LETTER_SCAN_BUTTONS.map((button) => {
                    const active = isLetterScanActive(button, totalLength);
                    return (
                      <button
                        key={button.id}
                        type="button"
                        onClick={() => onSetTotalLength(button.length)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? "border-violet-500 bg-violet-500/20 text-violet-100"
                            : "border-violet-800/50 bg-[#1d1633] text-violet-300/70 hover:border-violet-700"
                        }`}
                      >
                        {button.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Engine Controls */}
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={paused ? onResume : onStart}
                  disabled={running}
                  className="rounded-xl bg-gradient-to-r from-[var(--brand-violet)] to-[var(--brand-purple)] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(155,48,255,0.35)] transition hover:from-[var(--brand-purple)] hover:to-[var(--brand-purple-bright)] disabled:opacity-50"
                >
                  {paused ? "Resume Engine" : "Start Engine"}
                </button>
                <button
                  type="button"
                  onClick={onPause}
                  disabled={!running}
                  className="rounded-xl border border-amber-500/60 bg-amber-950/30 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Pause
                </button>
                <button
                  type="button"
                  onClick={onStop}
                  disabled={!running && !paused}
                  className="rounded-xl border border-rose-500/60 bg-rose-950/30 px-4 py-3 text-sm font-semibold text-rose-200 transition hover:border-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Stop
                </button>
              </div>

              {/* Keyword Input */}
              {scanMode === "custom" && (
                <div className="mt-5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                    Keyword(s)
                  </p>
                  <input
                    value={keyword}
                    onChange={(event) => onSetKeyword(event.target.value)}
                    placeholder="Enter keyword..."
                    className="w-full rounded-lg border border-violet-800/50 bg-[#0d0f16] px-4 py-3 text-sm text-violet-100 outline-none focus:border-violet-500"
                  />
                </div>
              )}

              {/* Keyword Position */}
              {scanMode === "custom" && (
                <div className="mt-5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                    Keyword Position
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onSetKeywordPosition?.("prefix")}
                      className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                        keywordPosition === "prefix"
                          ? "border-violet-500 bg-violet-500/20 text-violet-100"
                          : "border-violet-800/50 bg-[#1d1633] text-violet-300/70 hover:border-violet-700"
                      }`}
                    >
                      Prefix
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetKeywordPosition?.("suffix")}
                      className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                        keywordPosition === "suffix"
                          ? "border-violet-500 bg-violet-500/20 text-violet-100"
                          : "border-violet-800/50 bg-[#1d1633] text-violet-300/70 hover:border-violet-700"
                      }`}
                    >
                      Suffix
                    </button>
                  </div>
                </div>
              )}

              {/* Total Length Slider */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                    # Total Length
                  </p>
                  <p className="text-sm font-semibold text-violet-100">{totalLength}</p>
                </div>
                <input
                  type="range"
                  min={3}
                  max={32}
                  value={totalLength}
                  onChange={(event) => onSetTotalLength(Number(event.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>

              {/* Save Configuration Button */}
              <button
                type="button"
                onClick={onSaveConfiguration}
                className="mt-5 w-full rounded-xl border border-violet-800/50 bg-[#1d1633] px-6 py-3 text-sm font-semibold text-violet-100 transition hover:border-violet-700"
              >
                Save Configuration
              </button>
            </div>
          </div>

          {/* Right Column - Stats & Results */}
          <div className="space-y-6">
            {/* Stats Panel */}
            <div className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
                Status
              </p>
              <p className="mt-3 text-2xl font-semibold text-violet-100">{statusLabel}</p>

              <div className="mt-5 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                    AI Workers
                  </p>
                  <p className="mt-1 text-xl font-semibold text-violet-100">
                    {threads}/10
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                    Checked
                  </p>
                  <p className="mt-1 text-xl font-semibold text-violet-100">
                    {checkedCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/50">
                    Available
                  </p>
                  <p className="mt-1 text-xl font-semibold text-violet-100">
                    {discordAvailable.length}
                  </p>
                </div>
              </div>
            </div>

            {/* Found Available Panel */}
            <div className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
                  Found Available ({discordAvailable.length})
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onCopyAvailable}
                    className="rounded-lg border border-violet-800/50 bg-[#1d1633] px-3 py-1.5 text-xs font-semibold text-violet-300/70 transition hover:border-violet-700"
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={onExportAvailable}
                    disabled={discordAvailable.length === 0}
                    className="rounded-lg border border-violet-800/50 bg-[#1d1633] px-3 py-1.5 text-xs font-semibold text-violet-300/70 transition hover:border-violet-700 disabled:opacity-40"
                  >
                    Export
                  </button>
                </div>
              </div>

              <div className="max-h-80 space-y-2 overflow-auto">
                {filteredAvailable.length === 0 ? (
                  <p className="text-sm text-violet-300/50">No available usernames yet.</p>
                ) : (
                  filteredAvailable.map((entry) => (
                    <div
                      key={entry.name}
                      className="rounded-xl border border-violet-900/50 bg-[#1d1633] px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-sm font-semibold text-violet-100">
                            {entry.name}
                          </p>
                          <span className="mt-1 inline-block rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-300">
                            {entry.platform}
                          </span>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSaveUsername?.(entry.name)}
                            className="rounded-lg border border-violet-800/50 bg-[#2a2440] px-2 py-1.5 text-[10px] font-semibold text-violet-300 transition hover:border-violet-600"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => onCopyUsername?.(entry.name)}
                            className="rounded-lg border border-violet-800/50 bg-[#2a2440] px-2 py-1.5 text-[10px] font-semibold text-violet-300 transition hover:border-violet-600"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Engine Output Log */}
            <div className="rounded-2xl border border-violet-800/50 bg-[#120e22]/80 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300/70">
                engine-output.log
              </p>
              <div className="mt-3 h-48 overflow-auto rounded-xl border border-violet-900/50 bg-[#0d0f16] p-3 font-mono text-xs leading-6">
                {logs.length === 0 && history.length === 0 ? (
                  <p className="text-violet-300/50">Panel initialized</p>
                ) : null}
                {logs.slice(0, 30).map((line, index) => {
                  const taken = line.includes("TAKEN");
                  const available = line.includes("AVAILABLE");
                  return (
                    <p
                      key={`${line}-${index}`}
                      className={
                        taken
                          ? "text-rose-400"
                          : available
                            ? "text-emerald-300"
                            : "text-violet-300/50"
                      }
                    >
                      {taken
                        ? line.replace("[INFO]", "[ taken ]").replace("DISCORD TAKEN:", "")
                        : available
                          ? line.replace("[SUCCESS]", "[ available ]").replace("DISCORD AVAILABLE:", "")
                          : line}
                    </p>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
