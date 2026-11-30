import type { AiContractName } from "@sim/shared";

export interface LlmRequest {
  contract: AiContractName;
  system: string;
  /** The contract input as JSON, plus correction feedback on a retry. */
  user: string;
  /** The validated contract input, for providers that do not need to parse `user`. */
  input: unknown;
  maxTokens?: number;
}

export interface LlmResponse {
  text: string;
  usage?: { inputTokens: number; outputTokens: number };
}

export interface LlmProvider {
  readonly name: string;
  complete(req: LlmRequest): Promise<LlmResponse>;
}
