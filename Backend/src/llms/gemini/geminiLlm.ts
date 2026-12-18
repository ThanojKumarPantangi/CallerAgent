import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import type { ChatMessage } from "../types.js";

export async function generateGeminiReply(
  messages: ChatMessage[],
  cfg: RuntimeConfig,
  maxTokens: number,
  timeoutMs: number
): Promise<string> {
  if (!cfg.geminiApiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  const model =
    cfg.llmModel && cfg.llmModel !== "gpt-4o-mini" && cfg.llmModel !== "gemini-2.5-flash"
      ? cfg.llmModel
      : "gemini-3.5-flash-lite";
  const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const thinkingConfig = model.includes("gemini-3")
    ? { thinkingLevel: "minimal" }
    : model.includes("gemini-2.5")
      ? { thinkingBudget: 0 }
      : undefined;

  const makeGeminiRequest = async (includeThinkingConfig: boolean) =>
    fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: maxTokens,
            ...(includeThinkingConfig && thinkingConfig ? { thinkingConfig } : {}),
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      }
    );

  let res = await makeGeminiRequest(true);
  if (res.status === 400) {
    console.warn("[ai] Gemini 400 with thinkingConfig, retrying without:", await res.text());
    res = await makeGeminiRequest(false);
  }

  if (!res.ok) {
    throw new Error(`Gemini API error: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    }>;
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
  return text || (parts[0]?.text?.trim() ?? "");
}
