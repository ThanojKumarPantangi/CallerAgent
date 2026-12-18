import type { RuntimeConfig } from "../config/runtimeConfig.js";
import type { CallUrgency, TranscriptEntry } from "../db/models/Call.js";
import { generateAnthropicReply } from "./anthropic/anthropicLlm.js";
import { generateGeminiReply } from "./gemini/geminiLlm.js";
import { generateOpenAiReply } from "./openai/openaiLlm.js";
import type { ChatMessage } from "./types.js";

export type { ChatMessage };

export async function generateChatReply(
  messages: ChatMessage[],
  cfg: RuntimeConfig,
  maxTokens = 2048,
  timeoutMs = 4000
): Promise<string> {
  if (cfg.llmProvider === "gemini") {
    return generateGeminiReply(messages, cfg, maxTokens, timeoutMs);
  }
  if (cfg.llmProvider === "anthropic") {
    return generateAnthropicReply(messages, cfg, maxTokens, timeoutMs);
  }
  return generateOpenAiReply(messages, cfg, maxTokens, timeoutMs);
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
