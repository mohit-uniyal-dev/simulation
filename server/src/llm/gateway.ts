import { z } from "zod";
import {
  AI_CONTRACTS,
  DAILY_LLM_CAPS,
  SAFETY_BLOCK,
  type AiContractName,
  type AiInput,
  type AiOutput,
} from "@sim/shared";
import { config } from "../config";
import { AnthropicProvider } from "./anthropic";
import { MockProvider } from "./mock";
import { CONTRACT_INSTRUCTIONS } from "./prompts";
import type { LlmProvider } from "./provider";
import { findUnsafeText } from "./safety";

export class GenerationFailedError extends Error {
  constructor(
    public contract: AiContractName,
    public reason: string,
  ) {
    super(`${contract} failed: ${reason}`);
  }
}

/** The user has used up today's calls for this contract. Callers fall back exactly as for a failure. */
export class BudgetExceededError extends GenerationFailedError {
  constructor(contract: AiContractName) {
    super(contract, "daily call cap reached");
  }
}

export interface CallMeta {
  userId?: string;
  characterId?: string;
}

export interface LlmCallRecord extends CallMeta {
  contract: AiContractName;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimated: boolean;
  costUsd: number;
  ok: boolean;
  at: Date;
}

/** Where calls are logged and counted. Backed by the llm_calls table in the server. */
export interface UsageStore {
  record(call: LlmCallRecord): Promise<void>;
  countSince(userId: string, contract: AiContractName, since: Date): Promise<number>;
}

/** USD per million tokens. List prices; update when the model or pricing changes. */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};

export function costUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = PRICES[model] ?? PRICES["claude-haiku-5-5"]!;
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}

/** Rough token count for providers that report no usage (about 4 characters per token). */
const estimateTokens = (text: string) => Math.ceil(text.length / 4);

const MAX_ATTEMPTS = 2; // first try plus one retry
const DAY_MS = 24 * 60 * 60 * 1000;

/** Pulls the JSON object out of a model reply, tolerating code fences and stray prose. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("reply contained no JSON object");
  return JSON.parse(text.slice(start, end + 1));
}

export interface GatewayOptions {
  log?: (msg: string) => void;
  usage?: UsageStore;
  now?: () => Date;
  /** Model name used for pricing and logging. */
  model?: string;
  caps?: Partial<Record<AiContractName, number>>;
  /** When false, the usage log is written in the background instead of delaying the response. Default true. */
  awaitUsageLog?: boolean;
}

/**
 * The single path for every LLM call: enforces per-user daily caps, adds the safety
 * block, validates input and output against the shared contract schemas, checks
 * content safety, retries once, and logs the cost of every provider call.
 * Callers decide the fallback when GenerationFailedError is thrown.
 */
export class LlmGateway {
  private log: (msg: string) => void;
  private usage?: UsageStore;
  private now: () => Date;
  private model: string;
  private caps: Record<AiContractName, number>;
  private awaitUsageLog: boolean;

  constructor(
    readonly provider: LlmProvider,
    opts: GatewayOptions = {},
  ) {
    this.log = opts.log ?? (() => {});
    this.usage = opts.usage;
    this.now = opts.now ?? (() => new Date());
    this.model = opts.model ?? config.llmModel;
    this.caps = { ...DAILY_LLM_CAPS, ...opts.caps };
    this.awaitUsageLog = opts.awaitUsageLog ?? true;
  }

  async call<N extends AiContractName>(
    name: N,
    input: AiInput<N>,
    meta: CallMeta = {},
  ): Promise<AiOutput<N>> {
    const instructions = CONTRACT_INSTRUCTIONS[name];
    if (!instructions) throw new Error(`No prompt defined for ${name}`);

    if (this.usage && meta.userId && Number.isFinite(this.caps[name])) {
      const since = new Date(this.now().getTime() - DAY_MS);
      const used = await this.usage.countSince(meta.userId, name, since);
      if (used >= this.caps[name]) throw new BudgetExceededError(name);
    }

    const contract = AI_CONTRACTS[name];
    const parsedInput = contract.input.parse(input);
    const outputSchema = contract.output as unknown as z.ZodType<AiOutput<N>>;
    const system = `${instructions}\n\n${SAFETY_BLOCK}`;
    const baseUser = JSON.stringify(parsedInput);

    let reason = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const user =
        attempt === 1
          ? baseUser
          : `${baseUser}\n\nYour previous reply was rejected for this reason:\n${reason}\nReturn a corrected JSON object only.`;
      let text = "";
      let usage: { inputTokens: number; outputTokens: number } | undefined;
      let result: AiOutput<N> | undefined;
      try {
        ({ text, usage } = await this.provider.complete({
          contract: name,
          system,
          user,
          input: parsedInput,
        }));
        const parsed = outputSchema.safeParse(extractJson(text));
        if (!parsed.success) reason = z.prettifyError(parsed.error);
        else if (findUnsafeText(parsed.data)) reason = "The content broke the safety rules about self-harm.";
        else result = parsed.data;
      } catch (err) {
        reason = err instanceof Error ? err.message : String(err);
      }

      const inputTokens = usage?.inputTokens ?? estimateTokens(system + user);
      const outputTokens = usage?.outputTokens ?? estimateTokens(text);
      const logged = this.usage?.record({
        ...meta,
        contract: name,
        provider: this.provider.name,
        model: this.model,
        inputTokens,
        outputTokens,
        estimated: !usage,
        costUsd: costUsd(this.model, inputTokens, outputTokens),
        ok: result !== undefined,
        at: this.now(),
      });
      if (this.awaitUsageLog) await logged;
      else logged?.catch((err) => this.log(`usage log failed: ${err instanceof Error ? err.message : err}`));

      if (result !== undefined) {
        this.log(`llm ${name} ok attempt=${attempt} in=${inputTokens} out=${outputTokens}`);
        return result;
      }
      this.log(`llm ${name} attempt=${attempt} rejected: ${reason}`);
    }
    throw new GenerationFailedError(name, reason);
  }
}

export function createProvider(): LlmProvider {
  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  const choice = config.llmProvider ?? (hasKey ? "anthropic" : "mock");
  return choice === "anthropic" ? new AnthropicProvider(config.llmModel) : new MockProvider();
}
