import { mkdir } from "node:fs/promises";
import { DAILY_LLM_CAPS } from "@sim/shared";
import { buildApp } from "./app";
import { config } from "./config";
import { createDb, migrate } from "./db";
import { LlmGateway, createProvider } from "./llm/gateway";
import { usageStore } from "./repo-sim";

if (!config.databaseUrl) await mkdir(config.pgliteDir, { recursive: true });
const db = createDb({ databaseUrl: config.databaseUrl, dataDir: config.pgliteDir });
const applied = await migrate(db);

const provider = createProvider();
// The keyless mock costs nothing, so the per-user daily caps (which exist to bound spend) are lifted for it.
const UNCAPPED = Object.fromEntries(Object.keys(DAILY_LLM_CAPS).map((k) => [k, Number.POSITIVE_INFINITY]));
const gateway = new LlmGateway(provider, {
  log: (msg) => console.log(msg),
  usage: usageStore(db),
  caps: provider.name === "mock" ? UNCAPPED : undefined,
  awaitUsageLog: false,
});
const devRoutes = !config.production || config.demoMode;
const app = await buildApp({
  db,
  gateway,
  logger: true,
  devRoutes,
  demoMode: config.demoMode,
  corsOrigins: config.corsOrigins,
});

await app.listen({ port: config.port, host: "0.0.0.0" });
console.log(
  `db=${db.kind} llm=${gateway.provider.name} demoMode=${config.demoMode} timeSkip=${devRoutes}` +
    (applied.length ? ` migrations=${applied.join(",")}` : ""),
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await app.close();
    await db.close();
    process.exit(0);
  });
}
