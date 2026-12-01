import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL || undefined,
  pgliteDir: process.env.PGLITE_DIR || path.join(serverRoot, ".data", "pg"),
  llmProvider: process.env.LLM_PROVIDER as "mock" | "anthropic" | undefined,
  llmModel: process.env.LLM_MODEL ?? "claude-haiku-5-5",
  /** Enables the demo preset and time-skip endpoints for testers. */
  demoMode: process.env.DEMO_MODE === "true",
  /** Comma-separated list of allowed browser origins. Unset allows any origin. */
  corsOrigins: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
  production: process.env.NODE_ENV === "production",
};
