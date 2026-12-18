import type { RuntimeConfig } from "../config/runtimeConfig.js";
import type { CallUrgency } from "../db/models/Call.js";

export interface CallAlertPayload {
  cfg: RuntimeConfig;
  fromNumber: string;
  languageName: string;
  summary: string;
  urgency: CallUrgency;
  isSpam: boolean;
  durationSeconds?: number;
}

export async function sendCallNotification(payload: CallAlertPayload): Promise<void> {
  const { cfg, fromNumber, languageName, summary, urgency, isSpam, durationSeconds } = payload;

  const badge = isSpam
    ? "🚫 SPAM"
    : urgency === "high"
      ? "🚨 HIGH URGENCY"
      : urgency === "medium"
        ? "⚠️ MEDIUM"
        : "📞 Call Summary";

  const textLines = [
    `${badge}`,
    `Caller: ${fromNumber || "Unknown"}`,
    `Language: ${languageName}`,
    durationSeconds !== undefined ? `Duration: ${durationSeconds}s` : "",
    `Summary: ${summary || "No summary"}`,
  ].filter(Boolean);

  const messageText = textLines.join("\n");

  const tasks: Promise<void>[] = [];
  const channel = cfg.alertChannel || "off";
  if (channel === "off") return;

  if ((channel === "all" || channel === "telegram") && cfg.telegramBotToken && cfg.telegramChatId) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${cfg.telegramBotToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: cfg.telegramChatId,
          text: messageText,
        }),
        signal: AbortSignal.timeout(5000),
      })
        .then(async (res) => {
          if (!res.ok) {
            console.error("[notifier] Telegram error:", res.status, await res.text());
          }
        })
        .catch((err) => console.error("[notifier] Telegram failed:", err))
    );
  }

  if ((channel === "all" || channel === "email") && cfg.resendApiKey && cfg.notifyEmail) {
    tasks.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.resendApiKey}`,
        },
        body: JSON.stringify({
          from: "CallScreen AI <onboarding@resend.dev>",
          to: [cfg.notifyEmail],
          subject: `${badge} — ${fromNumber || "Unknown Caller"}`,
          text: messageText,
        }),
        signal: AbortSignal.timeout(5000),
      })
        .then(async (res) => {
          if (!res.ok) {
            console.error("[notifier] Email error:", res.status, await res.text());
          }
        })
        .catch((err) => console.error("[notifier] Email failed:", err))
    );
  }

  await Promise.all(tasks);
}
