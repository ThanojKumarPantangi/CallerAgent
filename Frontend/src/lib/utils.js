import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatPhone(phone) {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return phone;
}

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return "--:--";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatDate(iso) {
  if (!iso) return "--";
  return new Date(iso).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export const LANGUAGE_LABELS = {
  "en-IN": "English",
  "hi-IN": "Hindi",
  "te-IN": "Telugu",
  "ta-IN": "Tamil",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
};

export function languageLabel(code) {
  return LANGUAGE_LABELS[code] ?? code;
}

export function urgencyVariant(urgency) {
  switch (urgency) {
    case "high":
      return "danger";
    case "medium":
      return "warning";
    default:
      return "default";
  }
}

export function statusVariant(status) {
  switch (status) {
    case "completed":
      return "success";
    case "cutoff_timeout":
      return "warning";
    case "blocked":
      return "danger";
    case "active":
      return "info";
    default:
      return "default";
  }
}

export function telephonyLabel(provider) {
  switch (provider) {
    case "twilio":
      return "Twilio";
    case "plivo":
      return "Plivo";
    case "exotel":
      return "Exotel";
    case "vobiz":
      return "Vobiz";
    default:
      return provider || "Unknown";
  }
}

export function llmLabel(provider) {
  switch (provider) {
    case "openai":
      return "OpenAI";
    case "anthropic":
      return "Anthropic (Claude)";
    case "gemini":
      return "Google Gemini";
    default:
      return provider || "Unknown";
  }
}

export function voiceLabel(provider) {
  switch (provider) {
    case "sarvam":
      return { name: "Sarvam AI", detail: "STT + TTS (6 Indian languages)" };
    case "google":
      return { name: "Google Cloud", detail: "Cloud STT + TTS" };
    case "deepgram_elevenlabs":
      return { name: "Deepgram + ElevenLabs", detail: "Deepgram STT · ElevenLabs TTS" };
    default:
      return { name: provider || "Unknown", detail: "STT / TTS" };
  }
}

export function shortWebhookPath(webhookUrl) {
  if (!webhookUrl) return "--";
  try {
    if (webhookUrl.startsWith("http")) {
      return new URL(webhookUrl).pathname;
    }
  } catch {
    // ignore invalid URL
  }
  return webhookUrl;
}

export function alertLabel(alertChannel, alertTargets = []) {
  if (alertChannel === "off") {
    return { title: "Off", detail: "Disabled in Settings" };
  }
  const hasTg = alertTargets.includes("telegram");
  const hasEmail = alertTargets.includes("email");
  if (hasTg && hasEmail) {
    return { title: "Telegram + Email", detail: "Instant alerts enabled" };
  }
  if (hasTg) {
    return {
      title: "Telegram",
      detail: alertChannel === "telegram" ? "Telegram only" : "Instant alert enabled",
    };
  }
  if (hasEmail) {
    return {
      title: "Email (Resend)",
      detail: alertChannel === "email" ? "Email only" : "Instant alert enabled",
    };
  }
  return { title: "Not configured", detail: "No alert channel set" };
}

export function storageLabel(provider) {
  switch (provider) {
    case "r2":
      return "Cloudflare R2";
    case "s3":
      return "AWS S3";
    case "custom_s3":
      return "Custom S3";
    case "b2":
    default:
      return "Backblaze B2";
  }
}
