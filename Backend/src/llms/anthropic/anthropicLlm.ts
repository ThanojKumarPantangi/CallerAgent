import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import type { ChatMessage } from "../types.js";

export async function generateAnthropicReply(
  messages: ChatMessage[],
  cfg: RuntimeConfig,
  maxTokens: number,
  timeoutMs: number
): Promise<string> {
  if (!cfg.anthropicApiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }
  const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
  const nonSystem = messages.filter((m) => m.role !== "system");

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": cfg.anthropicApiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: cfg.llmModel,
      max_tokens: maxTokens,
      system: systemMsg,
      messages: nonSystem,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { content?: Array<{ text?: string }> };
  return data.content?.[0]?.text?.trim() ?? "";
}
