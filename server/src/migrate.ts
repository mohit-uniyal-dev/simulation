import { mkdir } from "node:fs/promises";
import { config } from "./config";
import { createDb, migrate } from "./db";

if (!config.databaseUrl) await mkdir(config.pgliteDir, { recursive: true });
const db = createDb({ databaseUrl: config.databaseUrl, dataDir: config.pgliteDir });
const applied = await migrate(db);
console.log(
  applied.length ? `Applied on ${db.kind}: ${applied.join(", ")}` : `No pending migrations (${db.kind}).`,
);
await db.close();
