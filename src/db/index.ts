import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

const globalForDb = globalThis as typeof globalThis & {
  __panelSqlite?: Database.Database;
  __panelDb?: ReturnType<typeof drizzle<typeof schema>>;
};

function resolveDbPath() {
  const configured = process.env.DATABASE_URL?.trim();
  if (configured && configured !== ":memory:") {
    return configured.startsWith("file:")
      ? configured.replace(/^file:/, "")
      : configured;
  }
  return path.join(process.cwd(), "data", "panel.db");
}

function createSqlite() {
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return sqlite;
}

export function getSqlite() {
  if (!globalForDb.__panelSqlite) {
    globalForDb.__panelSqlite = createSqlite();
  }
  return globalForDb.__panelSqlite;
}

export function getDb() {
  if (!globalForDb.__panelDb) {
    globalForDb.__panelDb = drizzle(getSqlite(), { schema });
  }
  return globalForDb.__panelDb;
}

/** Prefer getDb() in new code. Kept for convenience. */
export const db = getDb();
