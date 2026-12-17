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
