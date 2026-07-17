"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type AdminView =
  | "overview"
  | "accounts"
  | "sessions"
  | "usage"
  | "audit"
  | "checker";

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
  role: "user" | "admin";
  status: "active" | "suspended" | "banned";
  credits: number;
  createdAt: string | Date;
  lastActiveAt: string | Date;
};

type AuditRow = {
  id: string;
  actorId: string | null;
  action: string;
  targetUserId: string | null;
  meta: string | null;
  createdAt: string | Date;
};

type UsageRow = {
  id: string;
  userId: string | null;
  platform: string;
  username: string;
  status: string;
  latencyMs: number;
  createdAt: string | Date;
  email: string | null;
};

const panelClass =
  "rounded-2xl border border-[#4c2b6a]/80 bg-[#0b0a18]/90 shadow-[0_0_24px_rgba(124,58,237,0.08)]";

function formatWhen(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

export default function AdminDashboardPage() {
  const [view, setView] = useState<AdminView>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [query, setQuery] = useState("");
  const [liveUsers, setLiveUsers] = useState<UserRow[]>([]);
  const [openSessions, setOpenSessions] = useState<
    Array<{
      sessionToken: string;
      userId: string;
      expires: string | Date;
      email: string | null;
      name: string | null;
      role: string | null;
      status: string | null;
      lastActiveAt: string | Date | null;
    }>
  >([]);
  const [recentUsage, setRecentUsage] = useState<UsageRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [checkName, setCheckName] = useState("");
  const [checkPlatform, setCheckPlatform] = useState<"roblox" | "discord">("roblox");
  const [checkResult, setCheckResult] = useState("");

  const loadOverview = useCallback(async () => {
    const response = await fetch("/api/admin");
    if (!response.ok) throw new Error("Failed to load overview");
    const data = (await response.json()) as {
      overview: OverviewData;
      recentAudit: AuditRow[];
    };
    setOverview(data.overview);
    setAudit(data.recentAudit);
  }, []);

  const loadUsers = useCallback(async (search = "") => {
    const response = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: search, limit: 150 }),
    });
    if (!response.ok) throw new Error("Failed to load users");
    const data = (await response.json()) as { users: UserRow[] };
    setUsers(data.users);
  }, []);

  const loadSessions = useCallback(async () => {
    const response = await fetch("/api/admin/sessions");
    if (!response.ok) throw new Error("Failed to load sessions");
    const data = (await response.json()) as {
      liveUsers: UserRow[];
      openSessions: typeof openSessions;
      recentUsage: UsageRow[];
    };
    setLiveUsers(data.liveUsers);
    setOpenSessions(data.openSessions);
    setRecentUsage(data.recentUsage);
  }, []);

  const loadAudit = useCallback(async () => {
    const response = await fetch("/api/admin/audit");
    if (!response.ok) throw new Error("Failed to load audit log");
    const data = (await response.json()) as { logs: AuditRow[] };
    setAudit(data.logs);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      try {
        const [overviewRes, usersRes, sessionsRes, auditRes] = await Promise.all([
          fetch("/api/admin"),
          fetch("/api/admin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: "", limit: 150 }),
          }),
          fetch("/api/admin/sessions"),
          fetch("/api/admin/audit"),
        ]);

        if (!overviewRes.ok || !usersRes.ok || !sessionsRes.ok || !auditRes.ok) {
          throw new Error("Failed to load admin data");
        }

        const overviewData = (await overviewRes.json()) as {
          overview: OverviewData;
          recentAudit: AuditRow[];
        };
        const usersData = (await usersRes.json()) as { users: UserRow[] };
        const sessionsData = (await sessionsRes.json()) as {
          liveUsers: UserRow[];
          openSessions: typeof openSessions;
          recentUsage: UsageRow[];
        };
        const auditData = (await auditRes.json()) as { logs: AuditRow[] };

        if (cancelled) return;
        setOverview(overviewData.overview);
        setUsers(usersData.users);
        setLiveUsers(sessionsData.liveUsers);
        setOpenSessions(sessionsData.openSessions);
        setRecentUsage(sessionsData.recentUsage);
        setAudit(auditData.logs);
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

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadOverview(), loadUsers(query), loadSessions(), loadAudit()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }, [loadAudit, loadOverview, loadSessions, loadUsers, query]);
  async function updateUser(
    userId: string,
    patch: { status?: string; role?: string; credits?: number },
  ) {
    const response = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    if (!response.ok) {
      setError("Could not update user.");
      return;
    }
    await loadUsers(query);
    await loadOverview();
  }

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    await loadUsers(query);
  }

  async function runAdminCheck(event: FormEvent) {
    event.preventDefault();
    setCheckResult("Checking...");
    try {
      const response = await fetch("/api/checker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: checkName, platform: checkPlatform }),
      });
      const data = await response.json();
      if (!response.ok) {
        setCheckResult(data.error || "Check failed");
        return;
      }
      setCheckResult(
        `${data.platform.toUpperCase()} ${data.username}: ${data.status} (${data.latencyMs}ms)`,
      );
      await loadSessions();
    } catch {
      setCheckResult("Check failed");
    }
  }

  const nav: Array<{ id: AdminView; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "accounts", label: "Accounts" },
    { id: "sessions", label: "Live Sessions" },
    { id: "usage", label: "Usage" },
    { id: "audit", label: "Audit Log" },
    { id: "checker", label: "Account Checker" },
  ];

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#231236_0%,#090813_55%)] text-slate-100">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 lg:px-7">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-violet-300/60">LockHandle</p>
            <h1 className="mt-1 text-3xl font-semibold text-violet-50">Admin Dashboard</h1>
            <p className="mt-1 text-sm text-violet-200/70">
              Oversee accounts, sessions, usage, and lock rare usernames.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              className="rounded-xl border border-violet-700/60 px-4 py-2 text-sm font-semibold text-violet-100 hover:border-violet-500"
            >
              Refresh
            </button>
            <Link
              href="/app"
              className="rounded-xl bg-gradient-to-r from-violet-700 to-rose-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Open Checker
            </Link>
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
                  ? "bg-violet-700 text-white"
                  : "border border-violet-700/50 text-violet-200 hover:border-violet-500"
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
        {loading ? <p className="text-sm text-violet-300/70">Loading admin data...</p> : null}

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
                <p className="text-xs uppercase tracking-[0.18em] text-violet-300/55">
                  {label}
                </p>
                <p className="mt-2 text-3xl font-semibold text-violet-50">{value}</p>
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
                className="min-w-[220px] flex-1 rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white"
              >
                Search
              </button>
            </form>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-violet-300/70">
                  <tr>
                    <th className="px-2 py-2">User</th>
                    <th className="px-2 py-2">Role</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Credits</th>
                    <th className="px-2 py-2">Last Active</th>
                    <th className="px-2 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-t border-violet-900/50">
                      <td className="px-2 py-3">
                        <p className="font-semibold text-violet-100">{user.name || "—"}</p>
                        <p className="text-violet-300/60">{user.email}</p>
                      </td>
                      <td className="px-2 py-3">{user.role}</td>
                      <td className="px-2 py-3">{user.status}</td>
                      <td className="px-2 py-3">
                        <input
                          type="number"
                          defaultValue={user.credits}
                          className="w-24 rounded-lg border border-violet-700/50 bg-[#171129] px-2 py-1"
                          onBlur={(event) => {
                            const credits = Number(event.target.value);
                            if (Number.isFinite(credits) && credits !== user.credits) {
                              void updateUser(user.id, { credits });
                            }
                          }}
                        />
                      </td>
                      <td className="px-2 py-3">{formatWhen(user.lastActiveAt)}</td>
                      <td className="px-2 py-3">
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            className="rounded-lg border border-violet-700/50 px-2 py-1 text-xs"
                            onClick={() =>
                              void updateUser(user.id, {
                                role: user.role === "admin" ? "user" : "admin",
                              })
                            }
                          >
                            {user.role === "admin" ? "Demote" : "Promote"}
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-amber-600/50 px-2 py-1 text-xs text-amber-200"
                            onClick={() => void updateUser(user.id, { status: "suspended" })}
                          >
                            Suspend
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-rose-600/50 px-2 py-1 text-xs text-rose-200"
                            onClick={() => void updateUser(user.id, { status: "banned" })}
                          >
                            Ban
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-emerald-600/50 px-2 py-1 text-xs text-emerald-200"
                            onClick={() => void updateUser(user.id, { status: "active" })}
                          >
                            Activate
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {view === "sessions" ? (
          <section className="grid gap-4">
            <div className={`${panelClass} p-4`}>
              <h2 className="text-lg font-semibold text-violet-100">Signed in recently (5 min)</h2>
              <div className="mt-3 grid gap-2">
                {liveUsers.length === 0 ? (
                  <p className="text-sm text-violet-300/60">No live users right now.</p>
                ) : (
                  liveUsers.map((user) => (
                    <div
                      key={user.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-900/50 px-3 py-2"
                    >
                      <div>
                        <p className="font-semibold">{user.name || user.email}</p>
                        <p className="text-xs text-violet-300/60">{user.email}</p>
                      </div>
                      <p className="text-xs text-violet-300/70">{formatWhen(user.lastActiveAt)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className={`${panelClass} p-4`}>
              <h2 className="text-lg font-semibold text-violet-100">Open Auth Sessions</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-violet-300/70">
                    <tr>
                      <th className="px-2 py-2">User</th>
                      <th className="px-2 py-2">Role</th>
                      <th className="px-2 py-2">Status</th>
                      <th className="px-2 py-2">Expires</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openSessions.map((session) => (
                      <tr key={session.sessionToken} className="border-t border-violet-900/50">
                        <td className="px-2 py-2">
                          {session.name || session.email || session.userId}
                        </td>
                        <td className="px-2 py-2">{session.role || "—"}</td>
                        <td className="px-2 py-2">{session.status || "—"}</td>
                        <td className="px-2 py-2">{formatWhen(session.expires)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}

        {view === "usage" ? (
          <section className={`${panelClass} p-4`}>
            <h2 className="text-lg font-semibold text-violet-100">Checks in the last 24 hours</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-violet-300/70">
                  <tr>
                    <th className="px-2 py-2">When</th>
                    <th className="px-2 py-2">User</th>
                    <th className="px-2 py-2">Platform</th>
                    <th className="px-2 py-2">Username</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {recentUsage.map((row) => (
                    <tr key={row.id} className="border-t border-violet-900/50">
                      <td className="px-2 py-2">{formatWhen(row.createdAt)}</td>
                      <td className="px-2 py-2">{row.email || row.userId || "system"}</td>
                      <td className="px-2 py-2">{row.platform}</td>
                      <td className="px-2 py-2">{row.username}</td>
                      <td className="px-2 py-2">{row.status}</td>
                      <td className="px-2 py-2">{row.latencyMs}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {view === "audit" ? (
          <section className={`${panelClass} p-4`}>
            <h2 className="text-lg font-semibold text-violet-100">Audit Log</h2>
            <div className="mt-3 grid gap-2">
              {audit.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-violet-900/50 px-3 py-2 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-violet-100">{entry.action}</p>
                    <p className="text-xs text-violet-300/60">{formatWhen(entry.createdAt)}</p>
                  </div>
                  <p className="mt-1 text-violet-300/70">
                    actor: {entry.actorId || "system"} · target: {entry.targetUserId || "—"}
                  </p>
                  {entry.meta ? (
                    <p className="mt-1 font-mono text-xs text-violet-300/55">{entry.meta}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {view === "checker" ? (
          <section className={`${panelClass} p-4`}>
            <h2 className="text-lg font-semibold text-violet-100">Admin Account Checker</h2>
            <p className="mt-1 text-sm text-violet-300/70">
              Unlimited checks for admins. Results are logged in usage.
            </p>
            <form onSubmit={runAdminCheck} className="mt-4 grid gap-3 sm:grid-cols-[1fr_160px_auto]">
              <input
                value={checkName}
                onChange={(event) => setCheckName(event.target.value)}
                placeholder="Username to check"
                required
                className="rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 outline-none"
              />
              <select
                value={checkPlatform}
                onChange={(event) =>
                  setCheckPlatform(event.target.value as "roblox" | "discord")
                }
                className="rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 outline-none"
              >
                <option value="roblox">Roblox</option>
                <option value="discord">Discord</option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-violet-700 to-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Check
              </button>
            </form>
            {checkResult ? (
              <p className="mt-4 rounded-xl border border-violet-800/60 bg-[#141024] px-3 py-2 text-sm">
                {checkResult}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
