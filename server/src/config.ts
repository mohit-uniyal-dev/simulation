import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL || undefined,
  pgliteDir: process.env.PGLITE_DIR || path.join(serverRoot, ".data", "pg"),
  llmProvider: process.env.LLM_PROVIDER as "mock" | "anthropic" | undefined,
  llmModel: process.env.LLM_MODEL ?? "claude-haiku-5-5",
};
