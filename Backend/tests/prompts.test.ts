import { describe, expect, it } from "vitest";
import { buildAgentSystemPrompt } from "../src/llms/prompts.js";
import { getLanguageByDigit } from "../src/config/languages.js";

describe("buildAgentSystemPrompt", () => {
  it("enforces answer-only behavior and target language", () => {
    const prompt = buildAgentSystemPrompt({
      ownerName: "Krish",
      language: getLanguageByDigit("3"), // Telugu
      wrappingUp: true,
    });

    expect(prompt).toContain("Telugu (te-IN)");
    expect(prompt).toContain("NEVER offer to transfer the call");
    expect(prompt).toContain("time limit is almost reached");
  });
});
