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

function pgDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString });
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
