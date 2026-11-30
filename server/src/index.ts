import { mkdir } from "node:fs/promises";
import { buildApp } from "./app";
import { config } from "./config";
import { createDb, migrate } from "./db";
import { LlmGateway, createProvider } from "./llm/gateway";

if (!config.databaseUrl) await mkdir(config.pgliteDir, { recursive: true });
const db = createDb({ databaseUrl: config.databaseUrl, dataDir: config.pgliteDir });
const applied = await migrate(db);

const gateway = new LlmGateway(createProvider(), (msg) => console.log(msg));
const app = await buildApp({ db, gateway, logger: true });

await app.listen({ port: config.port, host: "0.0.0.0" });
console.log(
  `db=${db.kind} llm=${gateway.provider.name}` +
    (applied.length ? ` migrations=${applied.join(",")}` : ""),
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await app.close();
    await db.close();
    process.exit(0);
  });
}
