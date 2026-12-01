import type { AiContractName } from "@sim/shared";
import { dayPlan, lifeStory, narrate, obituary, recap, resolveDecision } from "./demoLifeStory";
import type { LlmProvider, LlmRequest, LlmResponse } from "./provider";

/**
 * The keyless provider. It needs no API key and costs nothing: every contract is
 * answered from the hand-written life in demoLifeStory.ts, so the game is fully
 * playable, and identical, on any machine.
 */
export class MockProvider implements LlmProvider {
  readonly name = "mock";

  async complete(req: LlmRequest): Promise<LlmResponse> {
    const builders: Record<AiContractName, (input: any) => unknown> = {
      GenerateLifeStory: lifeStory,
      GenerateDayPlan: dayPlan,
      NarrateMoment: narrate,
      ResolveDecision: resolveDecision,
      GenerateRecap: recap,
      GenerateObituary: obituary,
      SummarizeMemory: (input) => ({ summary: input.items.join(" ") }),
    };
    return { text: JSON.stringify(builders[req.contract](req.input)) };
  }
}
