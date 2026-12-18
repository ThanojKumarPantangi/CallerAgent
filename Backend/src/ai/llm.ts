import type { RuntimeConfig } from "../config/runtimeConfig.js";
import type { CallUrgency, TranscriptEntry } from "../db/models/Call.js";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function generateChatReply(
  messages: ChatMessage[],
  cfg: RuntimeConfig,
  maxTokens = 2048,
  timeoutMs = 4000
): Promise<string> {

  if (cfg.llmProvider === "gemini") {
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

  if (cfg.llmProvider === "anthropic") {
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

  // Default: OpenAI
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

export async function summarizeCallTranscript(
  transcript: TranscriptEntry[],
  cfg: RuntimeConfig
): Promise<{ summary: string; urgency: CallUrgency; isSpam: boolean }> {
  if (!cfg.callSummaryEnabled) {
    return { summary: "", urgency: "low", isSpam: false };
  }
  if (transcript.length === 0) {
    return { summary: "Caller hung up without leaving a message.", urgency: "low", isSpam: false };
  }

  const formatted = transcript
    .map((t) => `${t.role === "caller" ? "Caller" : "Assistant"}: ${t.text}`)
    .join("\n");

  try {
    const raw = await generateChatReply(
      [
        {
          role: "system",
          content:
            'Summarize this phone call in English in 1-2 sentences, classify urgency ("low", "medium", or "high"), and detect if it is spam/robocall/telemarketing ("isSpam": true/false). Respond strictly as JSON: {"summary":"...","urgency":"low","isSpam":false}',
        },
        { role: "user", content: formatted },
      ],
      cfg,
      1024,
      15000
    );

    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as {
        summary?: string;
        urgency?: string;
        isSpam?: boolean;
      };
      const urgency: CallUrgency =
        parsed.urgency === "high" || parsed.urgency === "medium" ? parsed.urgency : "low";
      return {
        summary: parsed.summary || "Call completed.",
        urgency,
        isSpam: Boolean(parsed.isSpam),
      };
    }
  } catch (err) {
    console.error("[ai] Failed to summarize transcript:", err);
  }

  return {
    summary: `Call with ${transcript.length} messages recorded.`,
    urgency: "low",
    isSpam: false,
  };
}
