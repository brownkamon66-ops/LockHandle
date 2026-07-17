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
};

export function PanelSidebar({ activeView, onNavigate }: PanelSidebarProps) {
  return (
    <aside className="w-full shrink-0 border-b border-violet-900/50 bg-[#0a0814]/90 p-3 lg:w-56 lg:border-b-0 lg:border-r lg:p-4">
      <p className="mb-4 hidden text-xs font-semibold uppercase tracking-[0.2em] text-violet-300/50 lg:block">
        Navigation
      </p>
      <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex min-w-[148px] items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition lg:min-w-0 lg:w-full ${
                active
                  ? "border-rose-500/50 bg-[#2a1218] text-violet-50 shadow-[inset_0_0_0_1px_rgba(244,63,94,0.25)]"
                  : "border-transparent text-violet-200/70 hover:border-violet-800 hover:bg-[#141024] hover:text-violet-100"
              }`}
            >
              <span className="w-5 text-center text-base">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
