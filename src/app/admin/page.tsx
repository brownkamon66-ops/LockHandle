"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { AdminUsLiveMap } from "@/components/admin-us-live-map";
import { resolvePlanLabel } from "@/components/panel-sidebar";

type AdminView =
  | "overview"
  | "accounts"
  | "sessions"
  | "usage"
  | "audit"
  | "checker"
  | "whitelist"
  | "signins"
  | "iplookup";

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

type WhitelistEntry = {
  id: string;
  email: string;
  role: "admin" | "owner";
  createdAt: string | Date;
};

type SignInEntry = {
  id: string;
  userId: string | null;
  email: string;
  role: "admin" | "owner";
  signInAt: string | Date;
};

type IpEvent = {
  id: string;
  userId: string | null;
  email: string | null;
  event: "sign_in" | "sign_up" | "blocked";
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  isp: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  vpnDetected: boolean;
  vpnReason: string | null;
  createdAt: string | Date;
};

type IpLookupResult = {
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  isp: string | null;
  location: string | null;
  latitude?: number | null;
  longitude?: number | null;
  vpnDetected: boolean;
  vpnReason: string | null;
};

const panelClass =
  "rounded-2xl border border-[#4c2b6a]/80 bg-[#0b0a18]/90 shadow-[0_0_24px_rgba(124,58,237,0.08)]";

function formatWhen(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

type AuditMeta = Record<string, unknown>;

const AUDIT_ACTION_LABELS: Record<string, string> = {
  "auth.sign_in": "Signed in",
  "auth.sign_in_attempt": "Sign-in attempt",
  "auth.sign_in_blocked": "Sign-in blocked",
  "auth.sign_up": "Signed up",
  "auth.sign_up_blocked": "Sign-up blocked",
  "admin.whitelist_add": "Whitelist added",
  "admin.whitelist_remove": "Whitelist removed",
  "admin.user_update": "User updated",
  "admin.user_delete": "User deleted",
};

const AUDIT_COLLAPSE_MS = 8_000;

function parseAuditMeta(meta: string | null): AuditMeta {
  if (!meta) return {};
  try {
    const parsed = JSON.parse(meta) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as AuditMeta;
    }
  } catch {
    /* ignore malformed meta */
  }
  return {};
}

function prettyAuditMeta(meta: string | null): string {
  if (!meta) return "";
  try {
    return JSON.stringify(JSON.parse(meta), null, 2);
  } catch {
    return meta;
  }
}

function metaString(meta: AuditMeta, key: string): string | null {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value : null;
}

function formatAuditLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action.replaceAll(".", " · ");
}

function resolveAuditWho(
  entry: AuditRow,
  meta: AuditMeta,
  usersById: Map<string, UserRow>,
): string {
  const email = metaString(meta, "email");
  if (email) return email;
  const name = metaString(meta, "name");
  if (name) return name;
  for (const id of [entry.targetUserId, entry.actorId]) {
    if (!id) continue;
    const user = usersById.get(id);
    if (user?.email) return user.email;
    if (user?.name) return user.name;
  }
  return entry.actorId ? "System / unknown" : "System";
}

function formatAuditExtra(action: string, meta: AuditMeta): string | null {
  if (action === "admin.user_update") {
    const parts: string[] = [];
    if (typeof meta.status === "string") parts.push(`status → ${meta.status}`);
    if (typeof meta.role === "string") parts.push(`role → ${meta.role}`);
    if (typeof meta.credits === "number") parts.push(`credits → ${meta.credits}`);
    return parts.length ? parts.join(", ") : null;
  }
  if (action === "admin.whitelist_add" && typeof meta.role === "string") {
    return `role → ${meta.role}`;
  }
  if (
    (action === "auth.sign_in_blocked" || action === "auth.sign_up_blocked") &&
    typeof meta.reason === "string"
  ) {
    return `reason → ${meta.reason}`;
  }
  const location = metaString(meta, "location");
  if (location && (action.startsWith("auth.sign_in") || action.startsWith("auth.sign_up"))) {
    return location;
  }
  return null;
}

type DisplayAuditEntry = {
  id: string;
  label: string;
  who: string;
  ip: string | null;
  when: string | Date;
  extra: string | null;
  metaRaw: string | null;
  tone: "default" | "blocked" | "success";
};

function auditTone(action: string): DisplayAuditEntry["tone"] {
  if (action.includes("blocked")) return "blocked";
  if (action === "auth.sign_in" || action === "auth.sign_up") return "success";
  return "default";
}

function toDisplayAuditEntry(
  entry: AuditRow,
  usersById: Map<string, UserRow>,
  overrides?: Partial<DisplayAuditEntry> & { meta?: AuditMeta },
): DisplayAuditEntry {
  const meta = overrides?.meta ?? parseAuditMeta(entry.meta);
  return {
    id: entry.id,
    label: overrides?.label ?? formatAuditLabel(entry.action),
    who: overrides?.who ?? resolveAuditWho(entry, meta, usersById),
    ip: overrides?.ip ?? metaString(meta, "ip"),
    when: overrides?.when ?? entry.createdAt,
    extra: overrides?.extra ?? formatAuditExtra(entry.action, meta),
    metaRaw: overrides?.metaRaw ?? entry.meta,
    tone: overrides?.tone ?? auditTone(entry.action),
  };
}

function collapseAuditEntries(
  entries: AuditRow[],
  usersList: UserRow[],
): DisplayAuditEntry[] {
  const usersById = new Map(usersList.map((user) => [user.id, user]));
  const display: DisplayAuditEntry[] = [];

  for (let i = 0; i < entries.length; i += 1) {
    const current = entries[i];
    const next = entries[i + 1];

    // Newest-first: success often sits above the matching attempt.
    if (current.action === "auth.sign_in" && next?.action === "auth.sign_in_attempt") {
      const currentMeta = parseAuditMeta(current.meta);
      const nextMeta = parseAuditMeta(next.meta);
      const currentWho = resolveAuditWho(current, currentMeta, usersById);
      const nextWho = resolveAuditWho(next, nextMeta, usersById);
      const sameActor =
        (current.actorId && current.actorId === next.actorId) ||
        (current.targetUserId && current.targetUserId === next.targetUserId) ||
        (currentWho !== "System" &&
          currentWho !== "System / unknown" &&
          currentWho === nextWho);
      const tCurrent = new Date(current.createdAt).getTime();
      const tNext = new Date(next.createdAt).getTime();
      const closeInTime =
        Number.isFinite(tCurrent) &&
        Number.isFinite(tNext) &&
        Math.abs(tCurrent - tNext) <= AUDIT_COLLAPSE_MS;

      if (sameActor && closeInTime) {
        const mergedMeta = { ...nextMeta, ...currentMeta };
        display.push(
          toDisplayAuditEntry(current, usersById, {
            label: "Signed in",
            who: currentWho !== "System / unknown" && currentWho !== "System" ? currentWho : nextWho,
            ip: metaString(mergedMeta, "ip"),
            extra: formatAuditExtra("auth.sign_in", mergedMeta),
            metaRaw: next.meta || current.meta,
            tone: "success",
            meta: mergedMeta,
          }),
        );
        i += 1;
        continue;
      }
    }

    display.push(toDisplayAuditEntry(current, usersById));
  }

  return display;
}

function AuditDetailsToggle({ meta }: { meta: string | null }) {
  const [open, setOpen] = useState(false);
  if (!meta) return null;
  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="text-xs text-violet-400/80 underline-offset-2 hover:text-violet-200 hover:underline"
      >
        {open ? "Hide details" : "Details"}
      </button>
      {open ? (
        <pre className="mt-1.5 max-h-40 overflow-auto rounded-lg border border-violet-900/40 bg-[#141024] px-2.5 py-2 font-mono text-[11px] leading-relaxed text-violet-300/55">
          {prettyAuditMeta(meta)}
        </pre>
      ) : null}
    </div>
  );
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
  const [whitelist, setWhitelist] = useState<WhitelistEntry[]>([]);
  const [signIns, setSignIns] = useState<SignInEntry[]>([]);
  const [ipEvents, setIpEvents] = useState<IpEvent[]>([]);
  const [lookupIp, setLookupIp] = useState("");
  const [lookupResult, setLookupResult] = useState<IpLookupResult | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [newWhitelistEmail, setNewWhitelistEmail] = useState("");
  const [newWhitelistRole, setNewWhitelistRole] = useState<"admin" | "owner">("admin");
  const { data: session } = useSession();
  const [userRole, setUserRole] = useState<"user" | "admin" | "owner">("user");
  const [ownerOnlyAccessDenied, setOwnerOnlyAccessDenied] = useState(false);

  const fetchAdmin = useCallback((input: RequestInfo | URL, init?: RequestInit) => {
    return fetch(input, {
      ...init,
      cache: "no-store",
      headers: {
        ...(init?.headers ?? {}),
        "Cache-Control": "no-cache",
      },
    });
  }, []);

  const loadOverview = useCallback(async () => {
    const response = await fetchAdmin("/api/admin");
    if (!response.ok) throw new Error("Failed to load overview");
    const data = (await response.json()) as {
      overview: OverviewData;
      recentAudit: AuditRow[];
    };
    setOverview(data.overview);
    setAudit(data.recentAudit);
  }, [fetchAdmin]);

  const loadUsers = useCallback(async (search = "") => {
    const response = await fetchAdmin("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: search, limit: 150 }),
    });
    if (!response.ok) throw new Error("Failed to load users");
    const data = (await response.json()) as { users: UserRow[] };
    setUsers(data.users);
  }, [fetchAdmin]);

  const loadSessions = useCallback(async () => {
    const response = await fetchAdmin("/api/admin/sessions");
    if (!response.ok) throw new Error("Failed to load sessions");
    const data = (await response.json()) as {
      liveUsers: UserRow[];
      openSessions: typeof openSessions;
      recentUsage: UsageRow[];
    };
    setLiveUsers(data.liveUsers);
    setOpenSessions(data.openSessions);
    setRecentUsage(data.recentUsage);
  }, [fetchAdmin]);

  const loadAudit = useCallback(async () => {
    const response = await fetchAdmin("/api/admin/audit");
    if (!response.ok) throw new Error("Failed to load audit log");
    const data = (await response.json()) as { logs: AuditRow[] };
    setAudit(data.logs);
  }, [fetchAdmin]);

  const loadWhitelist = useCallback(async () => {
    const response = await fetchAdmin("/api/admin/whitelist");
    if (!response.ok) throw new Error("Failed to load whitelist");
    const data = (await response.json()) as { whitelist: WhitelistEntry[] };
    setWhitelist(data.whitelist);
  }, [fetchAdmin]);

  const loadSignIns = useCallback(async () => {
    const response = await fetchAdmin("/api/admin/signins");
    if (!response.ok) throw new Error("Failed to load sign-ins");
    const data = (await response.json()) as { signIns: SignInEntry[] };
    setSignIns(data.signIns);
  }, [fetchAdmin]);

  const loadIpEvents = useCallback(async () => {
    const response = await fetchAdmin("/api/admin/ip-lookups");
    if (!response.ok) throw new Error("Failed to load IP lookups");
    const data = (await response.json()) as { events: IpEvent[] };
    setIpEvents(data.events);
  }, [fetchAdmin]);

  const refreshAll = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoading(true);
        setError("");
      }
      try {
        const [overviewRes, usersRes, sessionsRes, auditRes, whitelistRes, signInsRes, ipRes] =
          await Promise.all([
            fetchAdmin("/api/admin"),
            fetchAdmin("/api/admin", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ query, limit: 150 }),
            }),
            fetchAdmin("/api/admin/sessions"),
            fetchAdmin("/api/admin/audit"),
            fetchAdmin("/api/admin/whitelist"),
            fetchAdmin("/api/admin/signins"),
            fetchAdmin("/api/admin/ip-lookups"),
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

        let whitelistData: { whitelist: WhitelistEntry[] } | null = null;
        let signInsData: { signIns: SignInEntry[] } | null = null;
        let ownerDenied = false;

        if (whitelistRes.ok) {
          whitelistData = await whitelistRes.json();
        } else if (whitelistRes.status === 403) {
          ownerDenied = true;
        }

        if (signInsRes.ok) {
          signInsData = await signInsRes.json();
        } else if (signInsRes.status === 403) {
          ownerDenied = true;
        }

        let ipData: { events: IpEvent[] } | null = null;
        if (ipRes.ok) {
          ipData = await ipRes.json();
        }

        setOverview(overviewData.overview);
        setUsers(usersData.users);
        setLiveUsers(sessionsData.liveUsers);
        setOpenSessions(sessionsData.openSessions);
        setRecentUsage(sessionsData.recentUsage);
        setAudit(auditData.logs);
        if (whitelistData) setWhitelist(whitelistData.whitelist);
        if (signInsData) setSignIns(signInsData.signIns);
        if (ipData) setIpEvents(ipData.events);
        setOwnerOnlyAccessDenied(ownerDenied);

        if (session?.user?.role) {
          setUserRole(session.user.role as "user" | "admin" | "owner");
        } else if (session?.user?.email) {
          const currentUser = usersData.users.find(
            (u) => u.email === session.user?.email,
          );
          if (currentUser) setUserRole(currentUser.role);
        }

        if (!silent) setError("");
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Failed to load admin data");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [fetchAdmin, query, session?.user?.email, session?.user?.role],
  );

  const refresh = useCallback(async () => {
    await refreshAll({ silent: false });
  }, [refreshAll]);

  // Full load on mount / session change, and whenever the browser tab becomes visible again.
  useEffect(() => {
    void refreshAll({ silent: false });
  }, [session?.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- full reload on identity change only

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") {
        void refreshAll({ silent: true });
      }
    }
    function onFocus() {
      void refreshAll({ silent: true });
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshAll]);

  // Constant live updates across the whole admin dashboard.
  useEffect(() => {
    const timer = window.setInterval(() => {
      void refreshAll({ silent: true });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [refreshAll]);

  useEffect(() => {
    if (session?.user?.role) {
      setUserRole(session.user.role as "user" | "admin" | "owner");
    }
  }, [session]);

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
    await refreshAll({ silent: true });
  }

  async function deleteUser(user: UserRow) {
    const confirmed = window.confirm(
      `Permanently delete ${user.email || user.name || "this account"}? This cannot be undone.`,
    );
    if (!confirmed) return;

    const response = await fetch("/api/admin", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error || "Could not delete user.");
      return;
    }

    setError("");
    await refreshAll({ silent: true });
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
        credentials: "include",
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

  async function addWhitelistEntry(event: FormEvent) {
    event.preventDefault();
    try {
      const response = await fetch("/api/admin/whitelist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newWhitelistEmail, role: newWhitelistRole }),
      });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to add email");
        return;
      }
      setNewWhitelistEmail("");
      await loadWhitelist();
    } catch {
      setError("Failed to add email to whitelist");
    }
  }

  async function removeWhitelistEntry(email: string) {
    try {
      const response = await fetch("/api/admin/whitelist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to remove email");
        return;
      }
      await loadWhitelist();
    } catch {
      setError("Failed to remove email from whitelist");
    }
  }

  async function clearSignIns() {
    try {
      const response = await fetch("/api/admin/signins", {
        method: "DELETE",
      });
      if (!response.ok) {
        setError("Failed to clear sign-ins");
        return;
      }
      await loadSignIns();
    } catch {
      setError("Failed to clear sign-ins");
    }
  }

  async function runIpLookup(event: FormEvent) {
    event.preventDefault();
    setLookupLoading(true);
    setLookupResult(null);
    setError("");
    try {
      const response = await fetch("/api/admin/ip-lookups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: lookupIp }),
      });
      const data = (await response.json()) as {
        error?: string;
        details?: IpLookupResult;
      };
      if (!response.ok || !data.details) {
        setError(data.error || "IP lookup failed");
        return;
      }
      setLookupResult(data.details);
    } catch {
      setError("IP lookup failed");
    } finally {
      setLookupLoading(false);
    }
  }

  const nav: Array<{ id: AdminView; label: string; ownerOnly?: boolean }> = [
    { id: "overview", label: "Overview" },
    { id: "accounts", label: "Accounts" },
    { id: "sessions", label: "Live Sessions" },
    { id: "usage", label: "Usage" },
    { id: "audit", label: "Audit Log" },
    { id: "checker", label: "Account Checker" },
    { id: "iplookup", label: "IP Lookup" },
    { id: "whitelist", label: "Email Whitelist", ownerOnly: true },
    { id: "signins", label: "Admin Sign-Ins", ownerOnly: true },
  ];

  const visibleNav = nav.filter((item) => !(item.ownerOnly && userRole !== "owner"));

  const totalCredits = useMemo(
    () => users.reduce((sum, user) => sum + (Number(user.credits) || 0), 0),
    [users],
  );
  const avgCredits = users.length ? Math.round(totalCredits / users.length) : 0;
  const displayAudit = useMemo(() => collapseAuditEntries(audit, users), [audit, users]);

  const displayName =
    session?.user?.name ||
    session?.user?.email?.split("@")[0] ||
    session?.user?.email ||
    "Admin";
  const planLabel = resolvePlanLabel({
    role: session?.user?.role ?? userRole,
    credits: session?.user?.credits,
    planLabel: session?.user?.planLabel,
    plan: session?.user?.plan,
    isTrial: session?.user?.isTrial,
  });

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#2e1065_0%,#050308_58%)] text-slate-100 lg:flex">
      <aside className="flex w-full shrink-0 flex-col border-b border-violet-900/50 bg-[var(--brand-bg)]/95 p-3 lg:min-h-screen lg:w-60 lg:border-b-0 lg:border-r lg:p-4">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-violet-300/50">
          LockHandle
        </p>
        <p className="mb-4 text-sm font-semibold text-violet-100">Admin Panel</p>
        <p className="mb-3 hidden text-xs font-semibold uppercase tracking-[0.2em] text-violet-300/50 lg:block">
          Navigation
        </p>
        <nav className="flex gap-2 overflow-x-auto lg:flex-1 lg:flex-col lg:overflow-visible">
          {visibleNav.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex min-w-[140px] items-center rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition lg:min-w-0 lg:w-full ${
                  active
                    ? "border-violet-500/60 bg-violet-700 text-white"
                    : "border-transparent text-violet-200/70 hover:border-violet-800 hover:bg-[#141024] hover:text-violet-100"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 border-t border-violet-900/50 pt-4 lg:mt-auto">
          <div className="mb-3 rounded-xl border border-violet-800/50 bg-[#120c1f] px-3 py-3">
            <p className="truncate text-sm font-semibold text-violet-50" title={displayName}>
              {displayName}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-fuchsia-300/80">
              {planLabel} plan
            </p>
            {typeof session?.user?.credits === "number" ? (
              <p className="mt-2 text-xs text-violet-300/65">
                {session.user.credits.toLocaleString()} credits
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/login" })}
            className="w-full rounded-xl border border-[var(--brand-purple)]/55 bg-gradient-to-b from-[var(--brand-purple)]/90 to-[var(--brand-purple-deep)]/90 px-4 py-3.5 text-base font-semibold text-white shadow-[0_0_18px_rgba(155,48,255,0.28)] transition hover:from-[var(--brand-purple-bright)] hover:to-[var(--brand-violet)]"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 px-4 py-6 lg:px-7">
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
              className="rounded-xl bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-4 py-2 text-sm font-semibold text-white"
            >
              Switch to Normal Panel
            </Link>
          </div>
        </header>

        {error ? (
          <p className="rounded-xl border border-rose-700/50 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </p>
        ) : null}
        {loading ? <p className="text-sm text-violet-300/70">Loading admin data...</p> : null}

        {view === "overview" && overview ? (
          <>
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Total Users", overview.totalUsers],
                ["Credits in circulation", totalCredits.toLocaleString()],
                ["Avg credits / user", avgCredits.toLocaleString()],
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

            <section className={`${panelClass} p-4`}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-violet-100">User credits</h2>
                  <p className="mt-1 text-sm text-violet-300/60">
                    How many credits each account currently has.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView("accounts")}
                  className="text-sm font-semibold text-fuchsia-300 hover:text-fuchsia-200"
                >
                  Manage accounts →
                </button>
              </div>
              {users.length === 0 ? (
                <p className="text-sm text-violet-300/60">No users loaded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="text-violet-300/70">
                      <tr>
                        <th className="px-2 py-2">User</th>
                        <th className="px-2 py-2">Plan</th>
                        <th className="px-2 py-2">Credits</th>
                        <th className="px-2 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...users]
                        .sort((a, b) => b.credits - a.credits)
                        .slice(0, 12)
                        .map((user) => (
                          <tr key={user.id} className="border-t border-violet-900/50">
                            <td className="px-2 py-3">
                              <p className="font-semibold text-violet-100">
                                {user.name || user.email?.split("@")[0] || "—"}
                              </p>
                              <p className="text-violet-300/60">{user.email}</p>
                            </td>
                            <td className="px-2 py-3">
                              {resolvePlanLabel({ role: user.role, credits: user.credits })}
                            </td>
                            <td className="px-2 py-3 font-semibold text-violet-50">
                              {user.credits.toLocaleString()}
                            </td>
                            <td className="px-2 py-3">{user.status}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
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
                          {user.role !== "owner" &&
                          user.id !== session?.user?.id &&
                          (user.role === "user" || session?.user?.role === "owner") ? (
                            <button
                              type="button"
                              className="rounded-lg border border-rose-500 bg-rose-950/40 px-2 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
                              onClick={() => void deleteUser(user)}
                            >
                              Delete
                            </button>
                          ) : null}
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
            <p className="mt-1 text-sm text-violet-300/60">
              Recent account activity — email, IP, and time.
            </p>
            <div className="mt-3 grid gap-2">
              {displayAudit.length === 0 ? (
                <p className="text-sm text-violet-300/60">No audit events yet.</p>
              ) : (
                displayAudit.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-violet-900/50 px-3 py-2.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p
                        className={
                          entry.tone === "blocked"
                            ? "font-semibold text-rose-200"
                            : entry.tone === "success"
                              ? "font-semibold text-emerald-200"
                              : "font-semibold text-violet-100"
                        }
                      >
                        {entry.label}
                      </p>
                      <p className="text-xs text-violet-300/60">{formatWhen(entry.when)}</p>
                    </div>
                    <p className="mt-1 text-violet-200/80">
                      {entry.who}
                      {entry.ip ? (
                        <span className="text-violet-300/55"> · {entry.ip}</span>
                      ) : null}
                    </p>
                    {entry.extra ? (
                      <p className="mt-0.5 text-xs text-violet-300/55">{entry.extra}</p>
                    ) : null}
                    <AuditDetailsToggle meta={entry.metaRaw} />
                  </div>
                ))
              )}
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
                className="rounded-xl bg-gradient-to-r from-[var(--brand-purple-deep)] to-[var(--brand-purple)] px-4 py-2 text-sm font-semibold text-white"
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

        {view === "whitelist" ? (
          <section className={`${panelClass} p-4`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-violet-100">Email Whitelist Management</h2>
            </div>
            <form onSubmit={addWhitelistEntry} className="mb-6 grid gap-3 sm:grid-cols-[1fr_140px_auto]">
              <input
                value={newWhitelistEmail}
                onChange={(event) => setNewWhitelistEmail(event.target.value)}
                placeholder="Add email to whitelist"
                className="rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 outline-none"
              />
              <select
                value={newWhitelistRole}
                onChange={(event) =>
                  setNewWhitelistRole(event.target.value as "admin" | "owner")
                }
                className="rounded-xl border border-violet-700/60 bg-[#171129] px-3 py-2 outline-none"
              >
                <option value="admin">Admin</option>
                <option value="owner">Owner</option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white"
              >
                Add
              </button>
            </form>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-violet-300/70">
                  <tr>
                    <th className="px-2 py-2">Email</th>
                    <th className="px-2 py-2">Role</th>
                    <th className="px-2 py-2">Added</th>
                    <th className="px-2 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {whitelist.map((entry) => (
                    <tr key={entry.id} className="border-t border-violet-900/50">
                      <td className="px-2 py-3">{entry.email}</td>
                      <td className="px-2 py-3">{entry.role}</td>
                      <td className="px-2 py-3">{formatWhen(entry.createdAt)}</td>
                      <td className="px-2 py-3">
                        <button
                          type="button"
                          className="rounded-lg border border-rose-600/50 px-2 py-1 text-xs text-rose-200"
                          onClick={() => void removeWhitelistEntry(entry.email)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {view === "signins" ? (
          <section className={`${panelClass} p-4`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-violet-100">Admin Sign-In Activity</h2>
              {signIns.length > 0 && (
                <button
                  type="button"
                  onClick={() => void clearSignIns()}
                  className="rounded-xl border border-rose-700/50 px-4 py-2 text-sm font-semibold text-rose-200 hover:border-rose-500"
                >
                  Clear History
                </button>
              )}
            </div>
            {ownerOnlyAccessDenied && userRole !== "owner" ? (
              <p className="rounded-xl border border-amber-600/50 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
                Admin sign-in history is only available to the owner. If you believe this is an error, sign in with an owner account.
              </p>
            ) : signIns.length === 0 ? (
              <p className="text-sm text-violet-300/60">No admin sign-ins recorded yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-violet-300/70">
                    <tr>
                      <th className="px-2 py-2">Email</th>
                      <th className="px-2 py-2">Role</th>
                      <th className="px-2 py-2">Signed In</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signIns.map((entry) => (
                      <tr key={entry.id} className="border-t border-violet-900/50">
                        <td className="px-2 py-3">{entry.email}</td>
                        <td className="px-2 py-3">{entry.role}</td>
                        <td className="px-2 py-3">{formatWhen(entry.signInAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}

        {view === "iplookup" ? (
          <section className={`${panelClass} space-y-6 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-violet-100">IP Lookup</h2>
                <p className="mt-1 text-sm text-violet-300/60">
                  Live United States map of sign-ins and signups, plus country / state / city logs.
                  VPNs and proxies are blocked site-wide.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadIpEvents()}
                className="rounded-xl border border-violet-700/60 px-4 py-2 text-sm font-semibold text-violet-100 hover:border-violet-500"
              >
                Refresh log
              </button>
            </div>

            <AdminUsLiveMap events={ipEvents} live />

            <form
              onSubmit={(event) => void runIpLookup(event)}
              className="flex flex-wrap items-end gap-3 rounded-xl border border-violet-900/50 bg-[#120c1f] p-4"
            >
              <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm">
                <span className="text-violet-300/70">Lookup an IP</span>
                <input
                  value={lookupIp}
                  onChange={(event) => setLookupIp(event.target.value)}
                  placeholder="e.g. 8.8.8.8"
                  className="rounded-lg border border-violet-800/60 bg-[#0b0a18] px-3 py-2 font-mono text-violet-50 outline-none focus:border-violet-500"
                />
              </label>
              <button
                type="submit"
                disabled={lookupLoading || !lookupIp.trim()}
                className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {lookupLoading ? "Looking up…" : "Lookup"}
              </button>
            </form>

            {lookupResult ? (
              <div className="grid gap-3 rounded-xl border border-violet-800/50 bg-[#120c1f] p-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">IP</p>
                  <p className="mt-1 font-mono text-violet-50">{lookupResult.ip}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">Country</p>
                  <p className="mt-1 text-violet-50">{lookupResult.country || "Unknown"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">State / Region</p>
                  <p className="mt-1 text-violet-50">{lookupResult.region || "Unknown"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">City</p>
                  <p className="mt-1 text-violet-50">{lookupResult.city || "Unknown"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">ISP</p>
                  <p className="mt-1 text-violet-50">{lookupResult.isp || "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">VPN / Proxy</p>
                  <p
                    className={`mt-1 font-semibold ${
                      lookupResult.vpnDetected ? "text-rose-300" : "text-emerald-300"
                    }`}
                  >
                    {lookupResult.vpnDetected
                      ? `Yes (${lookupResult.vpnReason || "detected"})`
                      : "No"}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">Lat / Lon</p>
                  <p className="mt-1 font-mono text-violet-50">
                    {typeof lookupResult.latitude === "number" &&
                    typeof lookupResult.longitude === "number"
                      ? `${lookupResult.latitude.toFixed(4)}, ${lookupResult.longitude.toFixed(4)}`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-violet-300/50">Summary</p>
                  <p className="mt-1 text-violet-50">
                    {lookupResult.location ||
                      [lookupResult.city, lookupResult.region, lookupResult.country]
                        .filter(Boolean)
                        .join(", ") ||
                      "Unknown"}
                  </p>
                </div>
              </div>
            ) : null}

            {ipEvents.length === 0 ? (
              <p className="text-sm text-violet-300/60">
                No sign-in or sign-up IP events recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-violet-300/70">
                    <tr>
                      <th className="px-2 py-2">When</th>
                      <th className="px-2 py-2">Event</th>
                      <th className="px-2 py-2">Email</th>
                      <th className="px-2 py-2">IP</th>
                      <th className="px-2 py-2">Country</th>
                      <th className="px-2 py-2">State / Region</th>
                      <th className="px-2 py-2">City</th>
                      <th className="px-2 py-2">Lat / Lon</th>
                      <th className="px-2 py-2">VPN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ipEvents.map((entry) => (
                      <tr key={entry.id} className="border-t border-violet-900/50">
                        <td className="px-2 py-3 whitespace-nowrap">{formatWhen(entry.createdAt)}</td>
                        <td className="px-2 py-3">{entry.event}</td>
                        <td className="px-2 py-3">{entry.email || "—"}</td>
                        <td className="px-2 py-3 font-mono">{entry.ip}</td>
                        <td className="px-2 py-3">{entry.country || "Unknown"}</td>
                        <td className="px-2 py-3">{entry.region || "Unknown"}</td>
                        <td className="px-2 py-3">{entry.city || "Unknown"}</td>
                        <td className="px-2 py-3 font-mono text-xs text-violet-200/80">
                          {typeof entry.latitude === "number" &&
                          typeof entry.longitude === "number"
                            ? `${entry.latitude.toFixed(3)}, ${entry.longitude.toFixed(3)}`
                            : "—"}
                        </td>
                        <td className="px-2 py-3">
                          {entry.vpnDetected ? (
                            <span className="text-rose-300">
                              Yes{entry.vpnReason ? ` (${entry.vpnReason})` : ""}
                            </span>
                          ) : (
                            <span className="text-emerald-300/80">No</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
