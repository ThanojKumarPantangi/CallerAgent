import { useState } from "react";
import {
  Bell,
  Bot,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  HardDrive,
  Phone,
  Smartphone,
  Volume2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const GUIDE_STEPS = [
  {
    id: "step-telephony",
    num: "01",
    title: "Telephony Provider",
    subtitle: "Pick one cloud voice provider to receive forwarded calls",
    badge: "Required",
    badgeVariant: "info",
    icon: Phone,
    providers: [
      {
        id: "twilio",
        name: "Twilio",
        url: "https://console.twilio.com",
        steps: [
          "Sign in to Twilio Console, open Home, and scroll to Account Info.",
          "Copy your Account SID (starts with AC...) and Primary Auth Token.",
          "Claim or buy a Twilio Phone Number (+1... or +91...).",
          "Under Phone Numbers → Active Numbers → Voice Configuration, set A Call Comes In (POST) to your incoming webhook.",
        ],
        snippetLabel: "Incoming webhook (POST)",
        snippet: "<Your-Backend-URL>/webhooks/voice/incoming",
      },
      {
        id: "plivo",
        name: "Plivo",
        url: "https://console.plivo.com",
        steps: [
          "Open Plivo Console → Overview and copy your Auth ID (MA...) and Auth Token.",
          "Rent a Plivo Phone Number under Phone Numbers.",
          "Create an XML Application with Answer URL set to your Plivo webhook (POST) and attach it to your number.",
        ],
        snippetLabel: "Answer URL (POST)",
        snippet: "<Your-Backend-URL>/webhooks/plivo/incoming",
      },
      {
        id: "exotel",
        name: "Exotel (India +91)",
        url: "https://my.exotel.com",
        steps: [
          "Go to Exotel Dashboard → Settings → API Settings and copy Account SID, API Key, and API Token.",
          "Note your API Subdomain (api.exotel.com or api.in.exotel.com) and ExoPhone number.",
          "In App Bazaar, add a Voicebot / Stream applet pointing to your Exotel WebSocket stream.",
        ],
        snippetLabel: "Voicebot stream URL (WSS)",
        snippet: "wss://<Your-Backend-Domain>/ws/exotel-stream",
      },
      {
        id: "vobiz",
        name: "Vobiz",
        url: "https://vobiz.ai",
        steps: [
          "Log in to your Vobiz dashboard → API Credentials to copy Auth ID and Auth Token.",
          "Copy your Vobiz Phone Number and API Base URL (default https://api.vobiz.ai).",
          "Set your inbound Voice Webhook URL (POST) to your Vobiz endpoint.",
        ],
        snippetLabel: "Inbound voice webhook (POST)",
        snippet: "<Your-Backend-URL>/webhooks/vobiz/incoming",
      },
    ],
  },
  {
    id: "step-llm",
    num: "02",
    title: "AI / LLM Provider",
    subtitle: "Powers natural conversation, call summaries, and spam detection",
    badge: "Required",
    badgeVariant: "info",
    icon: Bot,
    providers: [
      {
        id: "gemini",
        name: "Google Gemini (Free Tier)",
        url: "https://aistudio.google.com/apikey",
        steps: [
          "Open Google AI Studio → API Keys → Create API key.",
          "Select Google Gemini in Settings and use model gemini-3.5-flash-lite.",
          "Paste the AIza... key into Gemini API Key.",
        ],
      },
      {
        id: "openai",
        name: "OpenAI",
        url: "https://platform.openai.com/api-keys",
        steps: [
          "Open OpenAI Platform → API Keys → Create new secret key.",
          "Select OpenAI in Settings and use model gpt-4o-mini (or gpt-4o).",
          "Paste the sk-... key into OpenAI API Key.",
        ],
      },
      {
        id: "anthropic",
        name: "Anthropic (Claude)",
        url: "https://console.anthropic.com/settings/keys",
        steps: [
          "Open Anthropic Console → API Keys → Create Key.",
          "Select Anthropic (Claude) in Settings and use claude-sonnet-4-20250514.",
          "Paste the sk-ant-... key into Anthropic API Key.",
        ],
      },
    ],
  },
  {
    id: "step-voice",
    num: "03",
    title: "Voice STT / TTS Provider",
    subtitle: "Speech-to-text and natural voice synthesis across 6 Indian languages",
    badge: "Required",
    badgeVariant: "info",
    icon: Volume2,
    providers: [
      {
        id: "sarvam",
        name: "Sarvam AI (All 6 Languages)",
        url: "https://dashboard.sarvam.ai",
        steps: [
          "Sign in to Sarvam Dashboard (includes free starter credits).",
          "Open API Keys → Create API Key and copy your subscription key.",
          "Supports English, Hindi, Telugu, Tamil, Kannada, and Malayalam natively.",
        ],
      },
      {
        id: "google",
        name: "Google Cloud Speech",
        url: "https://console.cloud.google.com/apis/credentials",
        steps: [
          "Enable Cloud Speech-to-Text API and Cloud Text-to-Speech API in Google Cloud.",
          "Go to Credentials → Create Credentials → API Key.",
          "Paste the AIza... key into Google Speech API Key.",
        ],
      },
      {
        id: "deepgram",
        name: "Deepgram + ElevenLabs",
        url: "https://console.deepgram.com",
        steps: [
          "Create a Deepgram API key at console.deepgram.com for Speech-to-Text.",
          "Create an ElevenLabs API key at elevenlabs.io → Profile for Text-to-Speech.",
          "Keep default Voice or paste your preferred ElevenLabs Voice ID.",
        ],
      },
    ],
  },
  {
    id: "step-recording",
    num: "04",
    title: "Call Recording & Cloud Storage",
    subtitle: "Private S3-compatible call audio storage with zero extra telephony fees",
    badge: "Optional",
    badgeVariant: "default",
    icon: HardDrive,
    providers: [
      {
        id: "b2",
        name: "Backblaze B2",
        url: "https://secure.backblaze.com/b2_buckets.htm",
        steps: [
          "Create a Private Bucket (keep Default Encryption enabled and Object Lock disabled).",
          "Copy the Bucket Name and S3 Endpoint (prepend https://, e.g. https://s3.eu-central-003.backblazeb2.com). The Region is the middle segment (e.g. eu-central-003).",
          "Go to Application Keys → Add a New Application Key, select your bucket, and grant Read and Write access.",
          "Paste keyID into B2 Key ID and applicationKey into B2 Application Key, then enable Call Recording in Settings.",
        ],
      },
      {
        id: "r2",
        name: "Cloudflare R2 (Zero Egress)",
        url: "https://dash.cloudflare.com/?to=/:account/r2",
        steps: [
          "Open Cloudflare Dashboard → R2 Object Storage and create a new bucket.",
          "Go to R2 → Manage R2 API Tokens → Create API Token with Object Read & Write permissions for your bucket.",
          "Copy the S3 API Endpoint (https://<account-id>.r2.cloudflarestorage.com), Access Key ID, and Secret Access Key.",
          "Select Cloudflare R2 in Settings, paste your credentials, and enable Call Recording.",
        ],
      },
      {
        id: "s3",
        name: "AWS S3",
        url: "https://s3.console.aws.amazon.com/s3/buckets",
        steps: [
          "Create a private S3 bucket in your preferred AWS Region (e.g. ap-south-1 or us-east-1).",
          "In IAM → Users, create an access key with s3:PutObject, s3:GetObject, and s3:DeleteObject permissions for that bucket.",
          "Select AWS S3 in Settings and enter your Region, Bucket Name, Access Key ID, and Secret Access Key.",
        ],
      },
      {
        id: "custom_s3",
        name: "Custom S3 (Supabase / MinIO / Spaces)",
        url: "https://supabase.com/docs/guides/storage/s3/authentication",
        steps: [
          "Create a private bucket in Supabase Storage, MinIO, DigitalOcean Spaces, Wasabi, or GCS (HMAC).",
          "Copy the S3-compatible Endpoint URL, Region, Bucket Name, Access Key ID, and Secret Access Key.",
          "Select Custom S3 in Settings, paste those details, and enable Call Recording.",
        ],
      },
    ],
  },
  {
    id: "step-alerts",
    num: "05",
    title: "Instant Call Alerts",
    subtitle: "Get an immediate summary and urgency badge after every call",
    badge: "Optional",
    badgeVariant: "default",
    icon: Bell,
    providers: [
      {
        id: "telegram",
        name: "Telegram Bot Alerts",
        url: "https://t.me/BotFather",
        steps: [
          "Open @BotFather in Telegram, send /newbot, and copy the Bot Token.",
          "Send /start to your new bot in Telegram so it can message you.",
          "Message @userinfobot in Telegram to get your numeric Chat ID and paste both in Settings.",
        ],
      },
      {
        id: "resend",
        name: "Email Alerts (Resend)",
        url: "https://resend.com/api-keys",
        steps: [
          "Sign up at resend.com → API Keys → Create API Key.",
          "Paste the re_... key into Resend API Key and enter your Notification Email in Settings.",
        ],
      },
    ],
  },
  {
    id: "step-calendar",
    num: "06",
    title: "Google Calendar Awareness",
    subtitle: "Let the assistant tell callers when you are in a meeting and when you are free",
    badge: "Optional",
    badgeVariant: "default",
    icon: Calendar,
    providers: [
      {
        id: "ical",
        name: "Private iCal (.ics) URL",
        url: "https://calendar.google.com/calendar/r/settings",
        steps: [
          "Open Google Calendar → Settings → click your calendar under Settings for my calendars.",
          "Scroll down to Integrate calendar and copy Secret address in iCal format (ends in .ics).",
          "Paste it into Settings → Google Calendar Secret iCal URL (stored encrypted).",
        ],
      },
    ],
  },
  {
    id: "step-forwarding",
    num: "07",
    title: "Forward Unanswered Calls",
    subtitle: "Activate conditional forwarding on your mobile phone so AI answers only when busy",
    badge: "Final step",
    badgeVariant: "success",
    icon: Smartphone,
    providers: [
      {
        id: "gsm",
        name: "Conditional Call Forwarding (GSM Codes)",
        steps: [
          "Dial *61*<Your-Virtual-Number># on your mobile phone to forward when you do not answer.",
          "Dial *67*<Your-Virtual-Number># on your mobile phone to forward when you are busy or decline.",
          "To disable conditional forwarding anytime, dial #61# and #67#.",
        ],
        snippetLabel: "Quick GSM dial codes",
        snippet: "*61*<Number>#   |   *67*<Number>#   |   Disable: #61# & #67#",
      },
    ],
  },
];

function CopySnippet({ label, value }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-[#181B24]">
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
        <code className="mt-0.5 block truncate font-mono text-xs text-teal-700 dark:text-teal-300">
          {value}
        </code>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-white/[0.1] dark:bg-[#11131A] dark:text-zinc-200 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        aria-label={`Copy ${label}`}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-500" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            Copy
          </>
        )}
      </button>
    </div>
  );
}

function GuideStepCard({ step }) {
  const [selectedProvider, setSelectedProvider] = useState(step.providers[0].id);
  const active = step.providers.find((p) => p.id === selectedProvider) ?? step.providers[0];
  const Icon = step.icon;

  return (
    <Card id={step.id} className="scroll-mt-8">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-teal-50 p-2 dark:bg-teal-500/10">
            <Icon className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-medium text-teal-600 dark:text-teal-400">
                {step.num}
              </span>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                {step.title}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{step.subtitle}</p>
          </div>
        </div>
        <Badge variant={step.badgeVariant} className="self-start sm:self-center">
          {step.badge}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {step.providers.length > 1 && (
          <div
            className="inline-flex flex-wrap gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-white/[0.08] dark:bg-[#181B24]"
            role="tablist"
            aria-label={`${step.title} options`}
          >
            {step.providers.map((provider) => {
              const isSelected = provider.id === active.id;
              return (
                <button
                  key={provider.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedProvider(provider.id)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    isSelected
                      ? "bg-white text-zinc-900 shadow-xs dark:bg-[#11131A] dark:text-teal-300"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  {provider.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-white/[0.06]">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-[#F4F5F7]">
            {active.name}
          </h3>
          {active.url && (
            <a
              href={active.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-zinc-50 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-teal-300 dark:hover:bg-[#1E222E] transition-colors"
            >
              Open console <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <ol className="max-w-[72ch] list-decimal space-y-2 pl-5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
          {active.steps.map((text, idx) => (
            <li key={idx}>{text}</li>
          ))}
        </ol>

        {active.snippet && <CopySnippet label={active.snippetLabel} value={active.snippet} />}
      </CardContent>
    </Card>
  );
}

export default function GuidePage() {
  const [activeStep, setActiveStep] = useState(GUIDE_STEPS[0].id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-[#F4F5F7]">
            Setup Guide
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Step-by-step instructions to get every key and connect your phone to CallScreen AI
          </p>
        </div>
        <Link
          to="/app/settings"
          className="inline-flex items-center justify-center rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-500 dark:bg-teal-500 dark:text-[#042F2E] dark:hover:bg-teal-400 transition-colors"
        >
          Go to settings
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_1fr] items-start">
        {/* Sticky Left Stepper */}
        <nav
          aria-label="Setup steps"
          className="hidden lg:sticky lg:top-8 lg:flex lg:flex-col lg:space-y-1"
        >
          {GUIDE_STEPS.map((step) => {
            const isCurrent = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  setActiveStep(step.id);
                  document.getElementById(step.id)?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                  isCurrent
                    ? "bg-teal-50 text-teal-800 dark:bg-teal-500/10 dark:text-teal-300"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-100"
                )}
              >
                <span className="font-mono text-[11px] opacity-75">{step.num}</span>
                <span className="truncate">{step.title}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-6">
          {GUIDE_STEPS.map((step) => (
            <GuideStepCard key={step.id} step={step} />
          ))}
        </div>
      </div>
    </div>
  );
}
