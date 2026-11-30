import { describe, expect, it } from "vitest";
import { SAFETY_BLOCK } from "@sim/shared";
import { GenerationFailedError, LlmGateway, extractJson } from "../src/llm/gateway";
import { MockProvider } from "../src/llm/mock";
import type { LlmProvider, LlmRequest } from "../src/llm/provider";
import { findUnsafeText } from "../src/llm/safety";

const input = {
  name: "Maya",
  gender: "female",
  startAgeYears: 22,
  traits: {
    temperament: 3,
    ambition: 4,
    sociability: 2,
    riskTolerance: 5,
    healthHabits: 3,
    values: ["family"],
    interests: ["climbing"],
    background: "Grew up in a small coastal town.",
  },
};

async function validStoryText(): Promise<string> {
  const res = await new MockProvider().complete({
    contract: "GenerateLifeStory",
    system: "",
    user: "",
    input,
  });
  return res.text;
}

/** Replies with the given texts in order and records every request. */
function scripted(replies: string[]): LlmProvider & { requests: LlmRequest[] } {
  const requests: LlmRequest[] = [];
  return {
    name: "scripted",
    requests,
    async complete(req) {
      requests.push(req);
      const text = replies[requests.length - 1];
      if (text === undefined) throw new Error("no more scripted replies");
      return { text };
    },
  };
}

describe("LlmGateway", () => {
  it("returns validated output from the mock provider", async () => {
    const story = await new LlmGateway(new MockProvider()).call("GenerateLifeStory", input);
    expect(story.facts.occupation).toBeTruthy();
    expect(story.routineTemplate.at(-1)?.endMin).toBe(1440);
  });

  it("puts the safety block in every system prompt", async () => {
    const provider = scripted([await validStoryText()]);
    await new LlmGateway(provider).call("GenerateLifeStory", input);
    expect(provider.requests[0]?.system).toContain(SAFETY_BLOCK);
  });

  it("retries once with the rejection reason, then succeeds", async () => {
    const provider = scripted(['{"backstory": "too short"}', await validStoryText()]);
    const story = await new LlmGateway(provider).call("GenerateLifeStory", input);
    expect(story.chapter).toBeTruthy();
    expect(provider.requests).toHaveLength(2);
    expect(provider.requests[1]?.user).toContain("previous reply was rejected");
  });

  it("fails after two invalid replies", async () => {
    const provider = scripted(["not json", "still not json", await validStoryText()]);
    await expect(new LlmGateway(provider).call("GenerateLifeStory", input)).rejects.toBeInstanceOf(
      GenerationFailedError,
    );
    expect(provider.requests).toHaveLength(2);
  });

  it("rejects schema-valid output that breaks the safety rule", async () => {
    const story = JSON.parse(await validStoryText());
    story.facts.fears = ["thoughts of suicide"];
    const unsafe = JSON.stringify(story);
    await expect(
      new LlmGateway(scripted([unsafe, unsafe])).call("GenerateLifeStory", input),
    ).rejects.toBeInstanceOf(GenerationFailedError);
  });

  it("rejects invalid input before calling the provider", async () => {
    const provider = scripted([]);
    const bad = { ...input, traits: { ...input.traits, ambition: 11 } };
    await expect(new LlmGateway(provider).call("GenerateLifeStory", bad)).rejects.toThrow();
    expect(provider.requests).toHaveLength(0);
  });
});

describe("helpers", () => {
  it("extracts JSON from fenced replies", () => {
    expect(extractJson('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
  });

  it("flags self-harm phrasing and passes ordinary text", () => {
    expect(findUnsafeText({ a: ["He took his own life."] })).toBeTruthy();
    expect(findUnsafeText({ a: "Self-harm" })).toBeTruthy();
    expect(findUnsafeText({ a: "She died peacefully of old age after a long illness." })).toBeNull();
  });
});
