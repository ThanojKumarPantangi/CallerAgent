import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import type { ChatMessage } from "../types.js";

export async function generateOpenAiReply(
  messages: ChatMessage[],
  cfg: RuntimeConfig,
  maxTokens: number,
  timeoutMs: number
): Promise<string> {
  if (!cfg.openAiApiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.openAiApiKey}`,
    },
    body: JSON.stringify({
      model: cfg.llmModel,
      messages,
      temperature: 0.4,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    throw new Error(`OpenAI API error: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}
