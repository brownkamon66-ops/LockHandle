"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { signOut } from "next-auth/react";

type AdminView = "overview" | "accounts" | "sessions" | "settings";

type OverviewData = {
  totalUsers: number;
  activeUsers: number;
  bannedUsers: number;
  checksToday: number;
  availableToday: number;
  signedInNow: number;
  openSessions: number;
};

type UserRow = {
  id: string;
  name: string | null;
  email: string | null;
  role: "user" | "admin" | "owner";
  status: "active" | "suspended" | "banned";
  credits: number;
  createdAt: string | Date;
  lastActiveAt: string | Date;
};

type OpenSession = {
  sessionToken: string;
  userId: string;
  expires: string | Date;
  email: string | null;
  name: string | null;
  role: string | null;
  status: string | null;
  lastActiveAt: string | Date | null;
};

const panelClass =
  "rounded-2xl border border-[#232b4d] bg-[#070c1d]/90 shadow-[0_0_40px_rgba(0,0,0,0.2)]";

const DEFAULT_WORKERS_KEY = "discordsniper-admin-default-workers";
const DEFAULT_ALERTS_KEY = "discordsniper-admin-default-alerts";

function formatWhen(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

export default function DiscordAdminPage() {
  const [view, setView] = useState<AdminView>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [query, setQuery] = useState("");
  const [liveUsers, setLiveUsers] = useState<UserRow[]>([]);
  const [openSessions, setOpenSessions] = useState<OpenSession[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [defaultWorkers, setDefaultWorkers] = useState(10);
  const [defaultAlerts, setDefaultAlerts] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    try {
      const workers = localStorage.getItem(DEFAULT_WORKERS_KEY);
      if (workers) setDefaultWorkers(Math.min(Math.max(Number(workers), 1), 10));
      const alerts = localStorage.getItem(DEFAULT_ALERTS_KEY);
      if (alerts) setDefaultAlerts(alerts === "true");
    } catch {
      // ignore
    }
  }, []);

  async function loadUsers(search = "") {
    const response = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: search, limit: 150 }),
    });
    if (!response.ok) throw new Error("Failed to load accounts");
    const data = (await response.json()) as { users: UserRow[] };
    setUsers(data.users);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      setLoading(true);
      try {
        const [overviewRes, usersRes, sessionsRes] = await Promise.all([
          fetch("/api/admin"),
          fetch("/api/admin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: "", limit: 150 }),
          }),
          fetch("/api/admin/sessions"),
        ]);

        if (!overviewRes.ok || !usersRes.ok || !sessionsRes.ok) {
          throw new Error("Failed to load admin data");
        }

        const overviewData = (await overviewRes.json()) as { overview: OverviewData };
        const usersData = (await usersRes.json()) as { users: UserRow[] };
        const sessionsData = (await sessionsRes.json()) as {
          liveUsers: UserRow[];
          openSessions: OpenSession[];
        };

        if (cancelled) return;
        setOverview(overviewData.overview);
        setUsers(usersData.users);
        setLiveUsers(sessionsData.liveUsers);
        setOpenSessions(sessionsData.openSessions);
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load admin data");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await loadUsers(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    }
  }

  function saveDiscordSettings() {
    try {
      localStorage.setItem(DEFAULT_WORKERS_KEY, String(defaultWorkers));
      localStorage.setItem(DEFAULT_ALERTS_KEY, String(defaultAlerts));
      setSettingsSaved(true);
      window.setTimeout(() => setSettingsSaved(false), 2000);
    } catch {
      setError("Could not save settings locally.");
    }
  }

  const nav: Array<{ id: AdminView; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "accounts", label: "Accounts" },
    { id: "sessions", label: "Live Sessions" },
    { id: "settings", label: "Discord Settings" },
  ];

  return (
    <div className="min-h-screen bg-[#03070f] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,_rgba(88,101,242,0.18),_transparent_34%),radial-gradient(circle_at_80%_20%,rgba(47,176,255,0.12),transparent_30%)]" />
      <div className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5865f2] to-[#2ff6ff] text-sm font-bold text-slate-950">
              DS
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.28em] text-slate-400">
                DiscordSniper
              </p>
              <h1 className="text-2xl font-semibold text-white">DiscordSniper Admin</h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/app"
              className="rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-100 transition hover:border-violet-300/50"
            >
              ← Roblox Sniper
            </Link>
            <Link
              href="/discord/panel"
              className="rounded-xl border border-[#2c3363] bg-[#0b1024] px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-[#5865f2]"
            >
              Open Panel
            </Link>
            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: "/discord/login" })}
              className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:border-rose-400"
            >
              Sign out
            </button>
          </div>
        </header>

        <nav className="flex flex-wrap gap-2">
          {nav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                view === item.id
                  ? "bg-[#5865f2] text-white"
                  : "border border-[#2c3363] text-slate-300 hover:border-[#5865f2]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {error ? (
          <p className="rounded-xl border border-rose-700/50 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </p>
        ) : null}
        {loading ? <p className="text-sm text-slate-400">Loading admin data...</p> : null}

        {view === "overview" && overview ? (
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Total Users", overview.totalUsers],
              ["Signed In Now", overview.signedInNow],
              ["Open Sessions", overview.openSessions],
              ["Checks Today", overview.checksToday],
              ["Available Hits Today", overview.availableToday],
              ["Active Accounts", overview.activeUsers],
              ["Banned", overview.bannedUsers],
            ].map(([label, value]) => (
              <div key={String(label)} className={`${panelClass} p-4`}>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{label}</p>
                <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
              </div>
            ))}
          </section>
        ) : null}

        {view === "accounts" ? (
          <section className={`${panelClass} p-4`}>
            <form onSubmit={onSearch} className="mb-4 flex flex-wrap gap-2">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search email or name..."
                className="min-w-[220px] flex-1 rounded-xl border border-[#2c3363] bg-[#0b1024] px-3 py-2 outline-none focus:border-[#5865f2]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#5865f2] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#6d7bff]"
              >
                Search
              </button>
            </form>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-slate-400">
                  <tr>
                    <th className="px-2 py-2">User</th>
                    <th className="px-2 py-2">Role</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Credits</th>
                    <th className="px-2 py-2">Last Active</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-t border-[#1a2144]">
                      <td className="px-2 py-3">
                        <p className="font-semibold text-white">{user.name || "—"}</p>
                        <p className="text-slate-400">{user.email}</p>
                      </td>
                      <td className="px-2 py-3">{user.role}</td>
                      <td className="px-2 py-3">{user.status}</td>
                      <td className="px-2 py-3">{user.credits.toLocaleString()}</td>
                      <td className="px-2 py-3">{formatWhen(user.lastActiveAt)}</td>
                    </tr>
                  ))}
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-2 py-4 text-slate-400">
                        No accounts found.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {view === "sessions" ? (
          <section className="grid gap-4">
            <div className={`${panelClass} p-4`}>
              <h2 className="text-lg font-semibold text-white">Signed in recently (5 min)</h2>
              <div className="mt-3 grid gap-2">
                {liveUsers.length === 0 ? (
                  <p className="text-sm text-slate-400">No live users right now.</p>
                ) : (
                  liveUsers.map((user) => (
                    <div
                      key={user.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1a2144] px-3 py-2"
                    >
                      <div>
                        <p className="font-semibold">{user.name || user.email}</p>
                        <p className="text-xs text-slate-400">{user.email}</p>
                      </div>
                      <p className="text-xs text-slate-400">{formatWhen(user.lastActiveAt)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className={`${panelClass} p-4`}>
              <h2 className="text-lg font-semibold text-white">Open Auth Sessions</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-slate-400">
                    <tr>
                      <th className="px-2 py-2">User</th>
                      <th className="px-2 py-2">Role</th>
                      <th className="px-2 py-2">Status</th>
                      <th className="px-2 py-2">Expires</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openSessions.map((session) => (
                      <tr key={session.sessionToken} className="border-t border-[#1a2144]">
                        <td className="px-2 py-2">
                          {session.name || session.email || session.userId}
                        </td>
                        <td className="px-2 py-2">{session.role || "—"}</td>
                        <td className="px-2 py-2">{session.status || "—"}</td>
                        <td className="px-2 py-2">{formatWhen(session.expires)}</td>
                      </tr>
                    ))}
                    {openSessions.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-2 py-4 text-slate-400">
                          No open sessions.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}

        {view === "settings" ? (
          <section className={`${panelClass} p-6`}>
            <h2 className="text-lg font-semibold text-white">Discord Panel Defaults</h2>
            <p className="mt-1 text-sm text-slate-400">
              Defaults suggested to DiscordSniper members. Stored locally for this admin.
            </p>

            <div className="mt-5">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Default AI Workers
              </label>
              <div className="mt-2 flex items-center gap-4">
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={defaultWorkers}
                  onChange={(event) =>
                    setDefaultWorkers(Math.min(Math.max(Number(event.target.value), 1), 10))
                  }
                  className="w-full accent-[#5865f2]"
                />
                <span className="min-w-[3rem] text-right text-lg font-semibold text-white">
                  {defaultWorkers}/10
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-[#232b4d] bg-[#0b1024] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-white">Default Hit Alerts</p>
                <p className="text-xs text-slate-400">Enable alert sounds by default for members.</p>
              </div>
              <button
                type="button"
                onClick={() => setDefaultAlerts((prev) => !prev)}
                className={`rounded-lg border px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
                  defaultAlerts
                    ? "border-[#5865f2] bg-[#5865f2]/20 text-[#c3d4ff]"
                    : "border-[#2c3363] bg-[#0b1024] text-slate-400"
                }`}
              >
                {defaultAlerts ? "On" : "Off"}
              </button>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={saveDiscordSettings}
                className="rounded-xl bg-[#5865f2] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6d7bff]"
              >
                Save Settings
              </button>
              {settingsSaved ? (
                <span className="text-sm text-emerald-300">Saved.</span>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
