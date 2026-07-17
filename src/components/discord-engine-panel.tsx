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
  onSelectPlatform: (platform: CheckerPlatform) => void;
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
};

const MODE_BUTTONS: Array<{
  id: string;
  label: string;
  mode: ScanMode;
  length?: number;
  hint?: string;
}> = [
  { id: "check", label: "Check", mode: "single" },
  { id: "custom", label: "Custom", mode: "custom" },
  { id: "3l", label: "3L", mode: "barcode", length: 3, hint: "Exhaustive aaa → zzz" },
  { id: "4l", label: "4L", mode: "barcode", length: 4 },
  { id: "5l", label: "5L", mode: "barcode", length: 5 },
  { id: "3c", label: "3C", mode: "custom", length: 3 },
  { id: "4c", label: "4C", mode: "custom", length: 4 },
  { id: "5c", label: "5C", mode: "custom", length: 5 },
  { id: "barcode", label: "Barcode", mode: "barcode" },
  { id: "rescan", label: "Rescan", mode: "rescan" },
];

function isModeActive(
  button: (typeof MODE_BUTTONS)[number],
  scanMode: ScanMode,
  totalLength: number,
) {
  if (button.id === "check") return scanMode === "single";
  if (button.id === "custom") return scanMode === "custom" && ![3, 4, 5].includes(totalLength);
  if (button.id === "barcode") return scanMode === "barcode" && ![3, 4, 5].includes(totalLength);
  if (button.id === "rescan") return scanMode === "rescan";
  if (button.length) {
    return scanMode === button.mode && totalLength === button.length;
  }
  return false;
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
}: DiscordEnginePanelProps) {
  const discordAvailable = availableNames.filter((entry) => entry.platform === "discord");
  const filteredAvailable = discordAvailable.filter((entry) =>
    entry.name.toLowerCase().includes(resultFilter.trim().toLowerCase()),
  );
  const statusLabel = running ? "SCANNING" : paused ? "PAUSED" : "IDLE";

  return (
    <section className="overflow-hidden rounded-2xl border border-[#2a2f45] bg-[#0d0f16] shadow-[0_0_40px_rgba(88,101,242,0.12)]">
      <div className="flex items-center justify-between border-b border-[#23283a] px-4 py-2.5">
        <p className="text-sm text-slate-300">
          LockHandle <span className="text-slate-500">•</span> Discord Checker
        </p>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
            ● Live
          </span>
          <div className="hidden gap-1.5 sm:flex">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[280px_1fr]">
        <aside className="border-b border-[#23283a] bg-[#11131c] p-4 lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#5865f2]/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#aab2ff]">
              Pro License
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                running
                  ? "bg-sky-500/15 text-sky-300"
                  : paused
                    ? "bg-amber-500/15 text-amber-300"
                    : "bg-slate-700/40 text-slate-400"
              }`}
            >
              {statusLabel}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSelectPlatform("roblox")}
              className="rounded-lg border border-[#2a2f45] bg-[#161925] px-2 py-2 text-xs font-medium text-slate-400 transition hover:border-[#3b425c] hover:text-slate-200"
            >
              Roblox
            </button>
            <button
              type="button"
              className="rounded-lg border border-[#5865f2]/60 bg-[#5865f2]/15 px-2 py-2 text-xs font-semibold text-[#c5caff]"
            >
              Discord
            </button>
          </div>

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Scan Mode
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {MODE_BUTTONS.slice(0, 5).map((button) => {
              const active = isModeActive(button, scanMode, totalLength);
              return (
                <button
                  key={button.id}
                  type="button"
                  onClick={() => {
                    onSetScanMode(button.mode);
                    if (button.length) onSetTotalLength(button.length);
                  }}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? "border-[#5865f2] bg-[#5865f2]/25 text-white"
                      : "border-[#2a2f45] bg-[#161925] text-slate-400 hover:border-[#3b425c] hover:text-slate-200"
                  }`}
                >
                  {button.label}
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {MODE_BUTTONS.slice(5, 9).map((button) => {
              const active = isModeActive(button, scanMode, totalLength);
              return (
                <button
                  key={button.id}
                  type="button"
                  onClick={() => {
                    onSetScanMode(button.mode);
                    if (button.length) onSetTotalLength(button.length);
                  }}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? "border-[#5865f2] bg-[#5865f2]/25 text-white"
                      : "border-[#2a2f45] bg-[#161925] text-slate-400 hover:border-[#3b425c] hover:text-slate-200"
                  }`}
                >
                  {button.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => onSetScanMode("rescan")}
            className={`mt-1.5 w-full rounded-lg border px-2 py-2 text-xs font-semibold transition ${
              scanMode === "rescan"
                ? "border-[#5865f2] bg-[#5865f2]/25 text-white"
                : "border-[#2a2f45] bg-[#161925] text-slate-400 hover:border-[#3b425c] hover:text-slate-200"
            }`}
          >
            Rescan
          </button>
          <p className="mt-2 text-[11px] text-slate-500">
            {scanMode === "barcode" && totalLength === 3
              ? "Exhaustive aaa → zzz."
              : scanMode === "single"
                ? "Check one username, then variants."
                : "Generate and check Discord handles."}
          </p>

          {scanMode === "single" ? (
            <input
              value={singleUsername}
              onChange={(event) => onSetSingleUsername(event.target.value)}
              placeholder="Username..."
              className="mt-3 w-full rounded-lg border border-[#2a2f45] bg-[#0d0f16] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#5865f2]"
            />
          ) : null}

          {scanMode === "custom" ? (
            <input
              value={keyword}
              onChange={(event) => onSetKeyword(event.target.value)}
              placeholder="Keyword..."
              className="mt-3 w-full rounded-lg border border-[#2a2f45] bg-[#0d0f16] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#5865f2]"
            />
          ) : null}

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Threads
          </p>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={10}
              value={threads}
              onChange={(event) => onSetThreads(Number(event.target.value) || 1)}
              className="w-20 rounded-lg border border-[#2a2f45] bg-[#0d0f16] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#5865f2]"
            />
            <span className="text-xs text-slate-500">/ 10 AI workers</span>
          </div>

          <button
            type="button"
            onClick={onStart}
            disabled={running}
            className="mt-3 w-full rounded-xl bg-[#5865f2] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(88,101,242,0.35)] transition hover:bg-[#4752c4] disabled:opacity-50"
          >
            Start Scan
          </button>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onPause}
              disabled={!running}
              className="rounded-lg border border-[#2a2f45] bg-[#161925] px-2 py-2 text-xs font-semibold text-slate-300 disabled:opacity-40"
            >
              Pause
            </button>
            <button
              type="button"
              onClick={onResume}
              disabled={!paused}
              className="rounded-lg border border-[#2a2f45] bg-[#161925] px-2 py-2 text-xs font-semibold text-slate-300 disabled:opacity-40"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={onStop}
              disabled={!running && !paused}
              className="rounded-lg border border-[#2a2f45] bg-[#161925] px-2 py-2 text-xs font-semibold text-slate-300 disabled:opacity-40"
            >
              Stop
            </button>
          </div>

          <div className="mt-5 rounded-xl border border-[#2a2f45] bg-[#0d0f16] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Checker
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Run a quick Discord check to confirm the engine is online.
            </p>
            <button
              type="button"
              onClick={onTestChecker}
              className="mt-2 rounded-lg border border-[#2a2f45] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-[#3b425c]"
            >
              Test
            </button>
            {testStatus ? (
              <p className="mt-2 text-xs text-slate-300">{testStatus}</p>
            ) : null}
          </div>
        </aside>

        <div className="flex min-h-[640px] flex-col bg-[#0b0d14]">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#23283a] px-4 py-3">
            <div className="rounded-xl border border-[#2a2f45] bg-[#11131c] px-4 py-2">
              <p className="text-2xl font-semibold text-white">{checkedCount}</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Checked</p>
            </div>
            <div className="rounded-xl border border-[#2a2f45] bg-[#11131c] px-4 py-2">
              <p className="text-2xl font-semibold text-white">{discordAvailable.length}</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Available</p>
            </div>
            <div className="rounded-xl border border-[#2a2f45] bg-[#11131c] px-4 py-2">
              <p className="text-2xl font-semibold text-white">{ratePerSec}/s</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Rate</p>
            </div>
            <div className="ml-auto flex flex-1 flex-wrap items-center justify-end gap-2">
              <input
                value={resultFilter}
                onChange={(event) => onResultFilterChange(event.target.value)}
                placeholder="Filter results..."
                className="min-w-[160px] flex-1 rounded-lg border border-[#2a2f45] bg-[#11131c] px-3 py-2 text-sm text-slate-100 outline-none focus:border-[#5865f2] sm:max-w-[220px]"
              />
              <button
                type="button"
                onClick={onCopyAvailable}
                className="rounded-lg border border-[#2a2f45] bg-[#161925] px-3 py-2 text-xs font-semibold text-slate-200"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={onExportAvailable}
                disabled={discordAvailable.length === 0}
                className="rounded-lg border border-[#2a2f45] bg-[#161925] px-3 py-2 text-xs font-semibold text-slate-200 disabled:opacity-40"
              >
                Export
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-auto p-4">
            {filteredAvailable.length === 0 ? (
              <p className="text-sm text-slate-500">No available Discord usernames yet.</p>
            ) : (
              filteredAvailable.map((entry) => (
                <div
                  key={entry.name}
                  className="rounded-xl border border-[#23283a] bg-[#12151f] px-4 py-3"
                >
                  <p className="font-mono text-lg text-slate-100">
                    <span className="mr-2 text-[#5865f2]">•</span>
                    {entry.name}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-[#23283a] bg-[#080a10] p-3">
            <div className="h-40 overflow-auto font-mono text-xs leading-6">
              {logs.length === 0 && history.length === 0 ? (
                <p className="text-slate-600">Waiting for scan output...</p>
              ) : null}
              {logs.slice(0, 40).map((line, index) => {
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
                          : "text-slate-500"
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
    </section>
  );
}
