import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export type Row = Record<string, any>;

export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Db extends Queryable {
  /** Runs one or more statements with no parameters. */
  exec(sql: string): Promise<void>;
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  kind: "postgres" | "pglite";
}

/**
 * Connection settings for real Postgres.
 *
 * DATABASE_SSL controls TLS:
 *   "require" (default for any non-local host) encrypts the connection without verifying the
 *             server certificate, which is what hosted poolers such as Supabase need out of the box;
 *   "verify"  encrypts and verifies, using DATABASE_CA_CERT (PEM text) when provided;
 *   "disable" (default for localhost) uses no TLS.
 */
export function pgPoolConfig(
  databaseUrl: string,
  sslMode: string | undefined = process.env.DATABASE_SSL,
  caCert: string | undefined = process.env.DATABASE_CA_CERT,
): pg.PoolConfig {
  let connectionString = databaseUrl;
  let local = false;
  try {
    const url = new URL(databaseUrl);
    local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    // TLS is set explicitly below; a leftover sslmode in the URL would override it.
    url.searchParams.delete("sslmode");
    url.searchParams.delete("ssl");
    connectionString = url.toString();
  } catch {
    // Not URL-shaped (for example a key=value string): pass it through untouched.
  }
  const mode = sslMode ?? (local ? "disable" : "require");
  const ssl =
    mode === "disable" ? false : mode === "verify" ? { rejectUnauthorized: true, ca: caCert } : { rejectUnauthorized: false };
  // Free hosted databases allow few connections; this app needs very few.
  // Connections are kept open between requests: opening one (TCP, TLS, login) costs
  // several round trips, which dominates response time when the database is far away.
  return { connectionString, ssl, max: 6, idleTimeoutMillis: 10 * 60_000, keepAlive: true };
}

function pgDb(connectionString: string): Db {
  const pool = new pg.Pool(pgPoolConfig(connectionString));
  // Without a listener, an idle-connection error (the host closing it) would crash the process.
  pool.on("error", (err) => console.error("postgres pool error:", err.message));
  return {
    kind: "postgres",
    async query(sql, params) {
      return (await pool.query(sql, params as any[])).rows;
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({
          query: async (sql, params) => (await client.query(sql, params as any[])).rows,
        });
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

function pgliteDb(dataDir?: string): Db {
  const lite = dataDir ? new PGlite(dataDir) : new PGlite();
  return {
    kind: "pglite",
    async query(sql, params) {
      return (await lite.query<Row>(sql, params as any[])).rows;
    },
    async exec(sql) {
      await lite.exec(sql);
    },
    tx(fn) {
      return lite.transaction((t) =>
        fn({ query: async (sql, params) => (await t.query<Row>(sql, params as any[])).rows }),
      ) as Promise<any>;
    },
    close: () => lite.close(),
  };
}

export interface DbOptions {
  /** Real Postgres connection string. Takes priority. */
  databaseUrl?: string;
  /** Directory for embedded Postgres (PGlite). Omit both for an in-memory database. */
  dataDir?: string;
}

export function createDb(opts: DbOptions = {}): Db {
  if (opts.databaseUrl) return pgDb(opts.databaseUrl);
  return pgliteDb(opts.dataDir);
}

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

/** Applies any migration files not yet recorded. Returns the names applied. */
export async function migrate(db: Db): Promise<string[]> {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  const done = new Set((await db.query("SELECT name FROM schema_migrations")).map((r) => r.name));
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    await db.exec(`BEGIN;\n${sql}\nCOMMIT;`);
    await db.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
    applied.push(file);
  }
  return applied;
}
