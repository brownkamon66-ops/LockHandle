import { getSqlite } from "./index";

const MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT,
  email TEXT UNIQUE,
  emailVerified INTEGER,
  image TEXT,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'user',
  status TEXT NOT NULL DEFAULT 'active',
  credits INTEGER NOT NULL DEFAULT 1000,
  plan TEXT NOT NULL DEFAULT 'free',
  trial_plan TEXT,
  trial_started_at INTEGER,
  trial_ends_at INTEGER,
  subscription_status TEXT NOT NULL DEFAULT 'none',
  subscription_billing TEXT,
  subscription_next_bill_at INTEGER,
  created_at INTEGER NOT NULL,
  last_active_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS accounts (
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  provider TEXT NOT NULL,
  providerAccountId TEXT NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at INTEGER,
  token_type TEXT,
  scope TEXT,
  id_token TEXT,
  session_state TEXT,
  PRIMARY KEY (provider, providerAccountId)
);

CREATE TABLE IF NOT EXISTS sessions (
  sessionToken TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_tokens (
  identifier TEXT NOT NULL,
  token TEXT NOT NULL,
  expires INTEGER NOT NULL,
  PRIMARY KEY (identifier, token)
);

CREATE TABLE IF NOT EXISTS found_usernames (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  platform TEXT NOT NULL,
  found_at TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS found_usernames_user_idx ON found_usernames(user_id);

CREATE TABLE IF NOT EXISTS usage_events (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  platform TEXT NOT NULL,
  username TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS usage_events_user_idx ON usage_events(user_id);
CREATE INDEX IF NOT EXISTS usage_events_created_idx ON usage_events(created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  meta TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS email_whitelists (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS email_whitelists_role_idx ON email_whitelists(role);

CREATE TABLE IF NOT EXISTS admin_sign_ins (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  sign_in_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_sign_ins_user_idx ON admin_sign_ins(user_id);
CREATE INDEX IF NOT EXISTS admin_sign_ins_created_idx ON admin_sign_ins(sign_in_at);

CREATE TABLE IF NOT EXISTS auth_ip_events (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT,
  event TEXT NOT NULL,
  ip TEXT NOT NULL,
  country TEXT,
  region TEXT,
  city TEXT,
  isp TEXT,
  location TEXT,
  latitude REAL,
  longitude REAL,
  vpn_detected INTEGER NOT NULL DEFAULT 0,
  vpn_reason TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_ip_events_created_idx ON auth_ip_events(created_at);
CREATE INDEX IF NOT EXISTS auth_ip_events_ip_idx ON auth_ip_events(ip);

CREATE TABLE IF NOT EXISTS free_checker_usage (
  identity_key TEXT PRIMARY KEY NOT NULL,
  check_count INTEGER NOT NULL DEFAULT 0,
  first_check_at INTEGER NOT NULL,
  last_check_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS free_checker_usage_last_idx ON free_checker_usage(last_check_at);
`;

export function ensureDatabase() {
  const sqlite = getSqlite();
  sqlite.exec(MIGRATION_SQL);

  // Additive columns for existing installs
  const alterStatements = [
    "ALTER TABLE auth_ip_events ADD COLUMN latitude REAL",
    "ALTER TABLE auth_ip_events ADD COLUMN longitude REAL",
    "ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free'",
    "ALTER TABLE users ADD COLUMN trial_plan TEXT",
    "ALTER TABLE users ADD COLUMN trial_started_at INTEGER",
    "ALTER TABLE users ADD COLUMN trial_ends_at INTEGER",
    "ALTER TABLE users ADD COLUMN subscription_status TEXT NOT NULL DEFAULT 'none'",
    "ALTER TABLE users ADD COLUMN subscription_billing TEXT",
    "ALTER TABLE users ADD COLUMN subscription_next_bill_at INTEGER",
  ];
  for (const sql of alterStatements) {
    try {
      sqlite.exec(sql);
    } catch {
      // Column already exists
    }
  }

  // Seed owner email whitelist
  const ownerEmail = "brownkamon66@gmail.com";
  const existing = sqlite.prepare("SELECT * FROM email_whitelists WHERE email = ?").get(ownerEmail);
  if (!existing) {
    sqlite.prepare("INSERT INTO email_whitelists (id, email, role, created_at) VALUES (?, ?, ?, ?)")
      .run(crypto.randomUUID(), ownerEmail, "owner", Date.now());
    console.log(`Added ${ownerEmail} to owner whitelist`);
  }
}
