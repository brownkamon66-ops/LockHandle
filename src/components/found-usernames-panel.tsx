"use client";

import type { CheckerPlatform } from "@/lib/checker";

export type FoundUsername = {
  name: string;
  platform: CheckerPlatform;
  foundAt: string;
};

type FoundUsernamesPanelProps = {
  entries: FoundUsername[];
  filter: string;
  activeFilter: string;
  page: number;
  pageSize: number;
  onFilterChange: (value: string) => void;
  onSearch: () => void;
  onPageChange: (page: number) => void;
  onUse: (entry: FoundUsername) => void;
  onClaim?: (entry: FoundUsername) => void;
  onExportTxt: () => void;
  onExportCsv: () => void;
  onCopyAll: () => void;
};

export function FoundUsernamesPanel({
  entries,
  filter,
  activeFilter,
  page,
  pageSize,
  onFilterChange,
  onSearch,
  onPageChange,
  onUse,
  onClaim,
  onExportTxt,
  onExportCsv,
  onCopyAll,
}: FoundUsernamesPanelProps) {
  const panelClass =
    "rounded-2xl border border-[#4c2b6a] bg-[#0b0a18]/95 shadow-[0_0_0_1px_rgba(168,85,247,0.16),0_0_30px_rgba(244,63,94,0.12)]";

  const filtered = entries.filter((entry) =>
    entry.name.toLowerCase().includes(activeFilter.toLowerCase()),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageItems = filtered.slice(pageStart, pageStart + pageSize);

  return (
    <section className={`${panelClass} p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-violet-300">↺</span>
            <h2 className="text-2xl font-semibold text-violet-100">Found Usernames</h2>
          </div>
          <p className="mt-1 text-sm text-violet-100/65">
            View and export available usernames discovered by LockHandle.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportTxt}
            className="rounded-lg border border-violet-800 bg-[#141024] px-3 py-1.5 text-xs font-semibold text-violet-100 transition hover:border-violet-600"
          >
            Export TXT
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="rounded-lg border border-violet-800 bg-[#141024] px-3 py-1.5 text-xs font-semibold text-violet-100 transition hover:border-violet-600"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={onCopyAll}
            className="rounded-lg border border-violet-800 bg-[#141024] px-3 py-1.5 text-xs font-semibold text-violet-100 transition hover:border-violet-600"
          >
            Copy all
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <input
          value={filter}
          onChange={(event) => onFilterChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onSearch();
          }}
          placeholder="Filter by username..."
          className="flex-1 rounded-xl border border-violet-800 bg-[#12101f] px-3 py-2 text-sm outline-none ring-rose-500/40 transition focus:ring"
        />
        <button
          type="button"
          onClick={onSearch}
          className="rounded-xl border border-[var(--brand-purple)]/70 bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-6 py-2 text-sm font-semibold text-white transition hover:from-[var(--brand-violet)] hover:to-[var(--brand-purple-bright)]"
        >
          Search
        </button>
      </div>

      <p className="mt-3 text-sm text-violet-300/70">
        {filtered.length.toLocaleString()} usernames found · Page {safePage} of{" "}
        {totalPages.toLocaleString()}
      </p>

      <div className="mt-4 overflow-hidden rounded-xl border border-violet-900/70">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#141024] text-xs uppercase tracking-[0.18em] text-violet-300/60">
            <tr>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Found</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-violet-300/55" colSpan={3}>
                  No usernames match your filter yet.
                </td>
              </tr>
            ) : (
              pageItems.map((entry) => (
                <tr
                  key={`${entry.platform}-${entry.name}-${entry.foundAt}`}
                  className="border-t border-violet-900/50 bg-[#0f0d1a] hover:bg-[#151028]"
                >
                  <td className="px-4 py-3 font-mono text-base text-emerald-300">
                    {entry.name}
                  </td>
                  <td className="px-4 py-3 text-violet-200/75">{entry.foundAt}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {onClaim && entry.platform === "roblox" ? (
                        <button
                          type="button"
                          onClick={() => onClaim(entry)}
                          className="rounded border border-emerald-400/60 bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-200 transition hover:border-emerald-300"
                        >
                          Claim
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onUse(entry)}
                        className="rounded border border-fuchsia-400/50 px-2 py-1 text-xs font-semibold text-fuchsia-200 transition hover:border-fuchsia-300"
                      >
                        Use
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="rounded-lg border border-violet-800 bg-[#141024] px-4 py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="rounded-lg border border-violet-800 bg-[#141024] px-4 py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </section>
  );
}
