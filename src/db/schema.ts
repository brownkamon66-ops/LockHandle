import {
  integer,
  sqliteTable,
  text,
  primaryKey,
  index,
  real,
} from "drizzle-orm/sqlite-core";
import type { AdapterAccountType } from "next-auth/adapters";

export const users = sqliteTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: integer("emailVerified", { mode: "timestamp_ms" }),
  image: text("image"),
  passwordHash: text("password_hash"),
  role: text("role", { enum: ["user", "admin", "owner"] })
    .notNull()
    .default("user"),
  status: text("status", { enum: ["active", "suspended", "banned"] })
    .notNull()
    .default("active"),
  credits: integer("credits").notNull().default(1000),
  /** Paid/base plan. Trials use trial_* fields and do not permanently set this. */
  plan: text("plan", { enum: ["free", "starter", "pro", "enterprise"] })
    .notNull()
    .default("free"),
  /** Set once when a Starter/Pro trial starts; kept after expiry to block restarts. */
  trialPlan: text("trial_plan", { enum: ["starter", "pro"] }),
  trialStartedAt: integer("trial_started_at", { mode: "timestamp_ms" }),
  trialEndsAt: integer("trial_ends_at", { mode: "timestamp_ms" }),
  /**
   * Paid subscription state. Preview path only until Stripe is wired.
   * Never used for twice-daily or other abusive charge schedules.
   */
  subscriptionStatus: text("subscription_status", {
    enum: ["none", "preview_pending", "active", "canceled"],
  })
    .notNull()
    .default("none"),
  subscriptionBilling: text("subscription_billing", {
    enum: ["monthly", "yearly"],
  }),
  subscriptionNextBillAt: integer("subscription_next_bill_at", {
    mode: "timestamp_ms",
  }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  lastActiveAt: integer("last_active_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const accounts = sqliteTable(
  "accounts",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [
    primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  ],
);

export const sessions = sqliteTable("sessions", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
});

export const verificationTokens = sqliteTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
  },
  (verificationToken) => [
    primaryKey({
      columns: [verificationToken.identifier, verificationToken.token],
    }),
  ],
);

export const foundUsernames = sqliteTable(
  "found_usernames",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    platform: text("platform", { enum: ["roblox", "discord"] }).notNull(),
    foundAt: text("found_at").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("found_usernames_user_idx").on(table.userId),
  ],
);

export const usageEvents = sqliteTable(
  "usage_events",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    platform: text("platform", { enum: ["roblox", "discord"] }).notNull(),
    username: text("username").notNull(),
    status: text("status", { enum: ["available", "taken"] }).notNull(),
    latencyMs: integer("latency_ms").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("usage_events_user_idx").on(table.userId),
    index("usage_events_created_idx").on(table.createdAt),
  ],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetUserId: text("target_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    meta: text("meta"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)],
);

export const emailWhitelists = sqliteTable(
  "email_whitelists",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    email: text("email").notNull().unique(),
    role: text("role", { enum: ["admin", "owner"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("email_whitelists_role_idx").on(table.role),
  ],
);

export const adminSignIns = sqliteTable(
  "admin_sign_ins",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    role: text("role", { enum: ["admin", "owner"] }).notNull(),
    signInAt: integer("sign_in_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("admin_sign_ins_user_idx").on(table.userId),
    index("admin_sign_ins_created_idx").on(table.signInAt),
  ],
);

export const authIpEvents = sqliteTable(
  "auth_ip_events",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    email: text("email"),
    event: text("event", {
      enum: ["sign_in", "sign_up", "blocked"],
    }).notNull(),
    ip: text("ip").notNull(),
    country: text("country"),
    region: text("region"),
    city: text("city"),
    isp: text("isp"),
    location: text("location"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    vpnDetected: integer("vpn_detected", { mode: "boolean" }).notNull().default(false),
    vpnReason: text("vpn_reason"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("auth_ip_events_created_idx").on(table.createdAt),
    index("auth_ip_events_ip_idx").on(table.ip),
  ],
);

/** Durable free-tier public checker usage keyed by IP (+ optional fingerprint). */
export const freeCheckerUsage = sqliteTable(
  "free_checker_usage",
  {
    identityKey: text("identity_key").primaryKey(),
    checkCount: integer("check_count").notNull().default(0),
    firstCheckAt: integer("first_check_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    lastCheckAt: integer("last_check_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("free_checker_usage_last_idx").on(table.lastCheckAt)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
