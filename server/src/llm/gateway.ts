import { z } from "zod";
import { AI_CONTRACTS, SAFETY_BLOCK, type AiContractName, type AiInput, type AiOutput } from "@sim/shared";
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

const MAX_ATTEMPTS = 2; // first try plus one retry

/** Pulls the JSON object out of a model reply, tolerating code fences and stray prose. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("reply contained no JSON object");
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * The single path for every LLM call: adds the safety block, validates input and
 * output against the shared contract schemas, checks content safety, retries once.
 * Callers decide the fallback when GenerationFailedError is thrown.
 */
export class LlmGateway {
  constructor(
    readonly provider: LlmProvider,
    private log: (msg: string) => void = () => {},
  ) {}

  async call<N extends AiContractName>(name: N, input: AiInput<N>): Promise<AiOutput<N>> {
    const instructions = CONTRACT_INSTRUCTIONS[name];
    if (!instructions) throw new Error(`No prompt defined for ${name}`);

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
      try {
        const { text, usage } = await this.provider.complete({
          contract: name,
          system,
          user,
          input: parsedInput,
        });
        const result = outputSchema.safeParse(extractJson(text));
        if (!result.success) {
          reason = z.prettifyError(result.error);
        } else if (findUnsafeText(result.data)) {
          reason = "The content broke the safety rules about self-harm.";
        } else {
          this.log(
            `llm ${name} ok provider=${this.provider.name} attempt=${attempt}` +
              (usage ? ` in=${usage.inputTokens} out=${usage.outputTokens}` : ""),
          );
          return result.data;
        }
      } catch (err) {
        reason = err instanceof Error ? err.message : String(err);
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
