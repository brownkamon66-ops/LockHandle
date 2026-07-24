export type PanelView =
  | "overview"
  | "engine"
  | "history"
  | "proxies"
  | "api"
  | "settings";

type NavItem = {
  id: PanelView;
  label: string;
  icon: string;
};

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "engine", label: "Engine Controller", icon: "⧉" },
  { id: "history", label: "Found Usernames", icon: "↺" },
  { id: "proxies", label: "Proxy Manager", icon: "◎" },
  { id: "api", label: "API Docs", icon: "</>" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

type PanelSidebarProps = {
  activeView: PanelView;
  onNavigate: (view: PanelView) => void;
  username?: string | null;
  planLabel?: string | null;
  onSignOut?: () => void;
};

export function PanelSidebar({
  activeView,
  onNavigate,
  username,
  planLabel,
  onSignOut,
}: PanelSidebarProps) {
  const displayName = username?.trim() || "Account";
  const displayPlan = planLabel?.trim() || "Free";

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-violet-900/50 bg-[var(--brand-bg)]/90 p-3 lg:min-h-screen lg:w-60 lg:border-b-0 lg:border-r lg:p-4">
      <p className="mb-4 hidden text-xs font-semibold uppercase tracking-[0.2em] text-violet-300/50 lg:block">
        Navigation
      </p>
      <nav className="flex gap-2 overflow-x-auto lg:flex-1 lg:flex-col lg:overflow-visible">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex min-w-[148px] items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition lg:min-w-0 lg:w-full ${
                active
                  ? "border-[var(--brand-purple)]/55 bg-[var(--brand-indigo)]/70 text-violet-50 shadow-[inset_0_0_0_1px_rgba(155,48,255,0.28)]"
                  : "border-transparent text-violet-200/70 hover:border-violet-800 hover:bg-[var(--brand-surface-2)] hover:text-violet-100"
              }`}
            >
              <span className="w-5 text-center text-base">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-4 border-t border-violet-900/50 pt-4 lg:mt-auto">
        <div className="mb-3 rounded-xl border border-violet-800/50 bg-[var(--brand-surface-2)] px-3 py-3">
          <p className="truncate text-sm font-semibold text-violet-50" title={displayName}>
            {displayName}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--brand-glow)]/85">
            {displayPlan} plan
          </p>
        </div>
        {onSignOut ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full rounded-xl border border-[var(--brand-purple)]/55 bg-gradient-to-b from-[var(--brand-purple)]/90 to-[var(--brand-purple-deep)]/90 px-4 py-3.5 text-base font-semibold text-white shadow-[0_0_18px_rgba(155,48,255,0.28)] transition hover:from-[var(--brand-purple-bright)] hover:to-[var(--brand-violet)]"
          >
            Sign out
          </button>
        ) : null}
      </div>
    </aside>
  );
}

export { resolvePlanLabel } from "@/lib/plans";
