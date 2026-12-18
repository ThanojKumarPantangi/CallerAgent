import type { RuntimeConfig } from "../config/runtimeConfig.js";
import type { CallUrgency } from "../db/models/Call.js";
import { sendResendEmailAlert } from "./email/resendNotifier.js";
import { sendTelegramAlert } from "./telegram/telegramNotifier.js";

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
  const channel = cfg.alertChannel || "off";
  if (channel === "off") return;

  const tasks: Promise<void>[] = [];

  if (channel === "all" || channel === "telegram") {
    tasks.push(sendTelegramAlert(cfg.telegramBotToken, cfg.telegramChatId, messageText));
  }

  if (channel === "all" || channel === "email") {
    tasks.push(
      sendResendEmailAlert(
        cfg.resendApiKey,
        cfg.notifyEmail,
        `${badge} — ${fromNumber || "Unknown Caller"}`,
        messageText
      )
    );
  }

  await Promise.all(tasks);
}
