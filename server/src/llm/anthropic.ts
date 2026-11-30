import Anthropic from "@anthropic-ai/sdk";
import type { LlmProvider, LlmRequest, LlmResponse } from "./provider";

export class AnthropicProvider implements LlmProvider {
  readonly name = "anthropic";
  private client = new Anthropic();

  constructor(private model: string) {}

  async complete(req: LlmRequest): Promise<LlmResponse> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: req.maxTokens ?? 8000,
      output_config: { effort: "low" },
      system: req.system,
      messages: [{ role: "user", content: req.user }],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("The model declined the request.");
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("The model output was cut off at max_tokens.");
    }

    let text = "";
    for (const block of response.content) {
      if (block.type === "text") text += block.text;
    }
    return {
      text,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
