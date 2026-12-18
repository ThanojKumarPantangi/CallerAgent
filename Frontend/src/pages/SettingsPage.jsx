import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, CheckCircle, Check, Lock, Eye, EyeOff, Disc, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import api from "@/lib/api";
import { LANGUAGE_LABELS } from "@/lib/utils";
import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const selectClass =
  "block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7]";

function ToggleCard({
  checked,
  onChange,
  title,
  description,
  icon: Icon,
  disabled = false,
  className = "",
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={`group flex w-full items-center justify-between gap-4 rounded-xl border p-3.5 text-left transition-all duration-200 ease-out ${
        disabled
          ? "cursor-not-allowed opacity-55 border-zinc-200 bg-zinc-50/60 dark:border-white/[0.06] dark:bg-white/[0.015]"
          : checked
            ? "cursor-pointer active:scale-[0.995] border-teal-500/40 bg-teal-50/50 dark:border-teal-400/35 dark:bg-teal-500/[0.07]"
            : "cursor-pointer active:scale-[0.995] border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 hover:bg-zinc-100/60 dark:border-white/[0.08] dark:bg-white/[0.02] dark:hover:border-white/[0.14] dark:hover:bg-white/[0.04]"
      } ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        {Icon && (
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
              checked
                ? "bg-teal-500/15 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300"
                : "bg-zinc-200/70 text-zinc-500 dark:bg-white/[0.06] dark:text-zinc-400"
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
        <div className="min-w-0">
          <span className="block text-sm font-medium text-zinc-900 dark:text-[#F4F5F7]">
            {title}
          </span>
          {description && (
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {description}
            </p>
          )}
        </div>
      </div>

      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-out ${
          checked ? "bg-teal-600 dark:bg-teal-500" : "bg-zinc-300 dark:bg-zinc-700"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}

function ProviderSelector({ options, value, onChange, showStatusDot = true }) {
  return (
    <div className="mt-3 inline-flex max-w-full flex-wrap gap-1.5 rounded-xl bg-zinc-100/80 p-1.5 ring-1 ring-zinc-200/80 dark:bg-white/[0.03] dark:ring-white/[0.07]">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt)}
            className={`group relative inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 ease-out active:scale-[0.97] cursor-pointer ${
              active
                ? "bg-white text-zinc-900 shadow-sm ring-1 ring-teal-500/40 dark:bg-[#1A1E29] dark:text-[#F4F5F7] dark:ring-teal-400/40"
                : "text-zinc-600 hover:bg-white/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-100"
            }`}
          >
            {showStatusDot && (
              <span
                className={`h-1.5 w-1.5 rounded-full transition-all duration-200 ${
                  active
                    ? opt.configured
                      ? "bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.65)]"
                      : "bg-teal-500"
                    : opt.configured
                      ? "bg-emerald-500"
                      : "bg-zinc-300 dark:bg-zinc-600"
                }`}
                title={opt.configured ? "Credentials saved" : "Not configured"}
              />
            )}
            <span>{opt.label}</span>
            {active && (
              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 transition-transform duration-200" />
            )}
          </button>
        );
      })}
    </div>
  );
}

const SETTINGS_SECTIONS = [
  { id: "identity", label: "Identity & language" },
  { id: "limits", label: "Duration & turns" },
  { id: "telephony", label: "Telephony provider" },
  { id: "llm", label: "AI / LLM provider" },
  { id: "voice", label: "Voice (STT / TTS)" },
  { id: "recording", label: "Call recording & storage" },
  { id: "alerts", label: "Telegram & email alerts" },
  { id: "calendar", label: "Calendar & auto-spam" },
  { id: "instructions", label: "Custom instructions" },
];

function SecretInput({ label, value, maskedValue, onChange, placeholder }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {label}
        </label>
        {maskedValue && (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
            <Lock className="h-3 w-3" /> Configured ({maskedValue})
          </span>
        )}
      </div>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          className="block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 pr-10 text-sm text-zinc-900 transition-colors focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 placeholder:text-zinc-400 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7] dark:placeholder:text-zinc-500"
          placeholder={maskedValue ? "Leave blank to keep existing key" : placeholder}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300 cursor-pointer"
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          title={visible ? "Hide" : "Show"}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [activeSection, setActiveSection] = useState("identity");

  const { data: settings, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await api.get("/settings");
      return res.data.settings;
    },
  });

  const [draft, setDraft] = useState({});
  const masked = settings?.secretsMasked ?? {};

  const form = {
    ownerName: settings?.ownerName ?? "",
    defaultLanguage: settings?.defaultLanguage ?? "en-IN",
    maxCallDurationSec: settings?.maxCallDurationSec ?? 180,
    wrapUpWarningSec: settings?.wrapUpWarningSec ?? 20,
    maxTurns: settings?.maxTurns ?? 10,
    customInstructions: settings?.customInstructions ?? "",
    publicUrl: settings?.publicUrl ?? "",
    telephonyProvider: settings?.telephonyProvider ?? "twilio",
    validateTwilioSignature: settings?.validateTwilioSignature ?? false,
    twilioPhoneNumber: settings?.twilioPhoneNumber ?? "",
    validatePlivoSignature: settings?.validatePlivoSignature ?? false,
    plivoPhoneNumber: settings?.plivoPhoneNumber ?? "",
    exotelPhoneNumber: settings?.exotelPhoneNumber ?? "",
    exotelSubdomain: settings?.exotelSubdomain ?? "api.exotel.com",
    validateVobizSignature: settings?.validateVobizSignature ?? false,
    vobizPhoneNumber: settings?.vobizPhoneNumber ?? "",
    vobizApiUrl: settings?.vobizApiUrl ?? "https://api.vobiz.ai",
    llmProvider: settings?.llmProvider ?? "openai",
    llmModel: settings?.llmModel ?? "gpt-4o-mini",
    callSummaryEnabled: settings?.callSummaryEnabled ?? true,
    voiceProvider: settings?.voiceProvider ?? "sarvam",
    elevenLabsVoiceId: settings?.elevenLabsVoiceId ?? "",
    recordingEnabled: settings?.recordingEnabled ?? false,
    storageProvider: settings?.storageProvider ?? "b2",
    b2Endpoint: settings?.b2Endpoint ?? "",
    b2Region: settings?.b2Region ?? "us-west-004",
    b2Bucket: settings?.b2Bucket ?? "",
    r2Endpoint: settings?.r2Endpoint ?? "",
    r2Bucket: settings?.r2Bucket ?? "",
    s3Region: settings?.s3Region ?? "us-east-1",
    s3Bucket: settings?.s3Bucket ?? "",
    customS3Endpoint: settings?.customS3Endpoint ?? "",
    customS3Region: settings?.customS3Region ?? "us-east-1",
    customS3Bucket: settings?.customS3Bucket ?? "",
    alertChannel: settings?.alertChannel ?? "off",
    telegramChatId: settings?.telegramChatId ?? "",
    notifyEmail: settings?.notifyEmail ?? "",
    autoBlockSpam: settings?.autoBlockSpam ?? false,
    ...draft,
  };

  const update = useMutation({
    mutationFn: (data) => api.patch("/settings", data),
    onSuccess: () => {
      setDraft({});
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-[#F4F5F7]">
          Agent Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Manage your AI call agent, telephony, voice, storage, and alerts. All credentials are
          encrypted at rest and scoped to your account.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[200px_1fr] items-start">
        {/* Section Jump Nav */}
        <nav
          aria-label="Settings sections"
          className="hidden lg:sticky lg:top-8 lg:flex lg:flex-col lg:space-y-1"
        >
          {SETTINGS_SECTIONS.map((s) => {
            const isActive = activeSection === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveSection(s.id);
                  document.getElementById(s.id)?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }}
                className={`text-left rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-teal-50 text-teal-800 dark:bg-teal-500/10 dark:text-teal-300"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-100"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </nav>

        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate(draft);
          }}
        >
          <Card id="identity">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Identity & Language
              </h3>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
              <Input
                label="Your Name (used in greeting)"
                value={form.ownerName}
                onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Default Language
                </label>
                <select
                  className={selectClass}
                  value={form.defaultLanguage}
                  onChange={(e) => setDraft({ ...draft, defaultLanguage: e.target.value })}
                >
                  {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label} ({code})
                    </option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>

          <Card id="limits">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Call Duration & Turn Limits
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Automatically warns the caller and hangs up when the time limit is reached
              </p>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-end">
              <Input
                label="Max Call Duration (sec)"
                type="number"
                min={30}
                max={1800}
                value={form.maxCallDurationSec}
                onChange={(e) => setDraft({ ...draft, maxCallDurationSec: Number(e.target.value) })}
                required
              />
              <Input
                label="Wrap-Up Warning (sec)"
                type="number"
                min={5}
                max={120}
                value={form.wrapUpWarningSec}
                onChange={(e) => setDraft({ ...draft, wrapUpWarningSec: Number(e.target.value) })}
                required
              />
              <Input
                label="Max Conversation Turns"
                type="number"
                min={1}
                max={50}
                value={form.maxTurns}
                onChange={(e) => setDraft({ ...draft, maxTurns: Number(e.target.value) })}
                required
              />
            </CardContent>
          </Card>

          <Card id="telephony">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Telephony Provider & Webhook
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Only the active provider handles incoming &amp; test calls — other saved credentials stay stored safely
              </p>
              <ProviderSelector
                value={form.telephonyProvider}
                onChange={(opt) => setDraft({ ...draft, telephonyProvider: opt.id })}
                options={[
                  {
                    id: "twilio",
                    label: "Twilio",
                    configured: Boolean(form.twilioPhoneNumber || masked.twilioAccountSid),
                  },
                  {
                    id: "plivo",
                    label: "Plivo",
                    configured: Boolean(form.plivoPhoneNumber || masked.plivoAuthId),
                  },
                  {
                    id: "exotel",
                    label: "Exotel",
                    configured: Boolean(form.exotelPhoneNumber || masked.exotelAccountSid),
                  },
                  {
                    id: "vobiz",
                    label: "Vobiz",
                    configured: Boolean(form.vobizPhoneNumber || masked.vobizAuthId),
                  },
                ]}
              />
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Telephony Provider
                </label>
                <select
                  className={selectClass}
                  value={form.telephonyProvider}
                  onChange={(e) => setDraft({ ...draft, telephonyProvider: e.target.value })}
                >
                  <option value="twilio">Twilio</option>
                  <option value="plivo">Plivo</option>
                  <option value="exotel">Exotel (India +91)</option>
                  <option value="vobiz">Vobiz</option>
                </select>
              </div>
              <Input
                label="Public Backend URL"
                placeholder="https://your-domain.example.com"
                value={form.publicUrl}
                onChange={(e) => setDraft({ ...draft, publicUrl: e.target.value })}
              />

              {form.telephonyProvider === "twilio" && (
                <>
                  <Input
                    label="Twilio Phone Number"
                    placeholder="+15551234567"
                    value={form.twilioPhoneNumber}
                    onChange={(e) => setDraft({ ...draft, twilioPhoneNumber: e.target.value })}
                  />
                  <SecretInput
                    label="Twilio Account SID"
                    value={draft.twilioAccountSid}
                    maskedValue={masked.twilioAccountSid}
                    placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    onChange={(v) => setDraft({ ...draft, twilioAccountSid: v })}
                  />
                  <SecretInput
                    label="Twilio Auth Token"
                    value={draft.twilioAuthToken}
                    maskedValue={masked.twilioAuthToken}
                    placeholder="Enter Twilio Auth Token"
                    onChange={(v) => setDraft({ ...draft, twilioAuthToken: v })}
                  />
                  <ToggleCard
                    className="sm:col-span-2"
                    icon={ShieldCheck}
                    checked={Boolean(form.validateTwilioSignature)}
                    onChange={(val) => setDraft({ ...draft, validateTwilioSignature: val })}
                    title="Verify Twilio Webhook Signatures"
                    description="Validates the X-Twilio-Signature header on incoming calls so only authentic requests from Twilio are accepted."
                  />
                </>
              )}

              {form.telephonyProvider === "plivo" && (
                <>
                  <Input
                    label="Plivo Phone Number"
                    placeholder="+9180XXXXXXXX"
                    value={form.plivoPhoneNumber}
                    onChange={(e) => setDraft({ ...draft, plivoPhoneNumber: e.target.value })}
                  />
                  <SecretInput
                    label="Plivo Auth ID"
                    value={draft.plivoAuthId}
                    maskedValue={masked.plivoAuthId}
                    placeholder="MA..."
                    onChange={(v) => setDraft({ ...draft, plivoAuthId: v })}
                  />
                  <SecretInput
                    label="Plivo Auth Token"
                    value={draft.plivoAuthToken}
                    maskedValue={masked.plivoAuthToken}
                    placeholder="Enter Plivo Auth Token"
                    onChange={(v) => setDraft({ ...draft, plivoAuthToken: v })}
                  />
                  <ToggleCard
                    className="sm:col-span-2"
                    icon={ShieldCheck}
                    checked={Boolean(form.validatePlivoSignature)}
                    onChange={(val) => setDraft({ ...draft, validatePlivoSignature: val })}
                    title="Verify Plivo Webhook Signatures"
                    description="Validates the X-Plivo-Signature-V3 / V2 headers on incoming calls so only authentic requests from Plivo are accepted."
                  />
                </>
              )}

              {form.telephonyProvider === "exotel" && (
                <>
                  <Input
                    label="Exotel Virtual Number (ExoPhone)"
                    placeholder="080XXXXXXXX"
                    value={form.exotelPhoneNumber}
                    onChange={(e) => setDraft({ ...draft, exotelPhoneNumber: e.target.value })}
                  />
                  <Input
                    label="Exotel API Subdomain"
                    placeholder="api.exotel.com or api.in.exotel.com"
                    value={form.exotelSubdomain}
                    onChange={(e) => setDraft({ ...draft, exotelSubdomain: e.target.value })}
                  />
                  <SecretInput
                    label="Exotel Account SID"
                    value={draft.exotelAccountSid}
                    maskedValue={masked.exotelAccountSid}
                    placeholder="Enter Exotel Account SID"
                    onChange={(v) => setDraft({ ...draft, exotelAccountSid: v })}
                  />
                  <SecretInput
                    label="Exotel API Key"
                    value={draft.exotelApiKey}
                    maskedValue={masked.exotelApiKey}
                    placeholder="Enter Exotel API Key"
                    onChange={(v) => setDraft({ ...draft, exotelApiKey: v })}
                  />
                  <SecretInput
                    label="Exotel API Token"
                    value={draft.exotelApiToken}
                    maskedValue={masked.exotelApiToken}
                    placeholder="Enter Exotel API Token"
                    onChange={(v) => setDraft({ ...draft, exotelApiToken: v })}
                  />
                  <SecretInput
                    label="Exotel Webhook Secret Token (Optional)"
                    value={draft.exotelWebhookSecret}
                    maskedValue={masked.exotelWebhookSecret}
                    placeholder="Optional secret for ?token=... verification"
                    onChange={(v) => setDraft({ ...draft, exotelWebhookSecret: v })}
                  />
                </>
              )}

              {form.telephonyProvider === "vobiz" && (
                <>
                  <Input
                    label="Vobiz Phone Number"
                    placeholder="+91XXXXXXXXXX"
                    value={form.vobizPhoneNumber}
                    onChange={(e) => setDraft({ ...draft, vobizPhoneNumber: e.target.value })}
                  />
                  <Input
                    label="Vobiz API Base URL"
                    placeholder="https://api.vobiz.ai"
                    value={form.vobizApiUrl}
                    onChange={(e) => setDraft({ ...draft, vobizApiUrl: e.target.value })}
                  />
                  <SecretInput
                    label="Vobiz Auth ID"
                    value={draft.vobizAuthId}
                    maskedValue={masked.vobizAuthId}
                    placeholder="Enter Vobiz Auth ID"
                    onChange={(v) => setDraft({ ...draft, vobizAuthId: v })}
                  />
                  <SecretInput
                    label="Vobiz Auth Token"
                    value={draft.vobizAuthToken}
                    maskedValue={masked.vobizAuthToken}
                    placeholder="Enter Vobiz Auth Token"
                    onChange={(v) => setDraft({ ...draft, vobizAuthToken: v })}
                  />
                  <ToggleCard
                    className="sm:col-span-2"
                    icon={ShieldCheck}
                    checked={Boolean(form.validateVobizSignature)}
                    onChange={(val) => setDraft({ ...draft, validateVobizSignature: val })}
                    title="Verify Vobiz Webhook Signatures"
                    description="Validates the X-Plivo-Signature-V3 / V2 headers on incoming calls so only authentic requests from Vobiz are accepted."
                  />
                </>
              )}

              {form.publicUrl && (
                <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-950 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-200 sm:col-span-2">
                  <span className="font-semibold">Webhook URL for {form.telephonyProvider}: </span>
                  <code className="font-mono break-all">
                    {form.telephonyProvider === "twilio" &&
                      `${form.publicUrl.replace(/\/$/, "")}/webhooks/voice/incoming`}
                    {form.telephonyProvider === "plivo" &&
                      `${form.publicUrl.replace(/\/$/, "")}/webhooks/plivo/incoming`}
                    {form.telephonyProvider === "exotel" &&
                      `${form.publicUrl.replace(/\/$/, "").replace(/^http/i, "ws")}/ws/exotel-stream (Voicebot) or /webhooks/exotel/incoming`}
                    {form.telephonyProvider === "vobiz" &&
                      `${form.publicUrl.replace(/\/$/, "")}/webhooks/vobiz/incoming`}
                  </code>
                </div>
              )}
            </CardContent>
          </Card>

          <Card id="llm">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                AI / LLM Provider
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Only the active LLM handles replies &amp; call summaries
              </p>
              <ProviderSelector
                value={form.llmProvider}
                onChange={(opt) =>
                  setDraft({ ...draft, llmProvider: opt.id, llmModel: opt.defaultModel })
                }
                options={[
                  {
                    id: "openai",
                    label: "OpenAI",
                    configured: Boolean(masked.openAiApiKey || draft.openAiApiKey),
                    defaultModel: "gpt-4o-mini",
                  },
                  {
                    id: "anthropic",
                    label: "Anthropic",
                    configured: Boolean(masked.anthropicApiKey || draft.anthropicApiKey),
                    defaultModel: "claude-sonnet-4-20250514",
                  },
                  {
                    id: "gemini",
                    label: "Google Gemini",
                    configured: Boolean(masked.geminiApiKey || draft.geminiApiKey),
                    defaultModel: "gemini-3.5-flash-lite",
                  },
                ]}
              />
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  LLM Provider
                </label>
                <select
                  className={selectClass}
                  value={form.llmProvider}
                  onChange={(e) => {
                    const provider = e.target.value;
                    const defaultModels = {
                      openai: "gpt-4o-mini",
                      anthropic: "claude-sonnet-4-20250514",
                      gemini: "gemini-3.5-flash-lite",
                    };
                    setDraft({
                      ...draft,
                      llmProvider: provider,
                      llmModel: defaultModels[provider] ?? form.llmModel,
                    });
                  }}
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic (Claude)</option>
                  <option value="gemini">Google Gemini</option>
                </select>
              </div>
              <Input
                label="LLM Model"
                placeholder={
                  form.llmProvider === "anthropic"
                    ? "claude-sonnet-4-20250514"
                    : form.llmProvider === "gemini"
                      ? "gemini-3.5-flash-lite"
                      : "gpt-4o-mini"
                }
                value={form.llmModel}
                onChange={(e) => setDraft({ ...draft, llmModel: e.target.value })}
              />
              {form.llmProvider === "openai" && (
                <SecretInput
                  label="OpenAI API Key"
                  value={draft.openAiApiKey}
                  maskedValue={masked.openAiApiKey}
                  placeholder="sk-..."
                  onChange={(v) => setDraft({ ...draft, openAiApiKey: v })}
                />
              )}
              {form.llmProvider === "anthropic" && (
                <SecretInput
                  label="Anthropic API Key"
                  value={draft.anthropicApiKey}
                  maskedValue={masked.anthropicApiKey}
                  placeholder="sk-ant-..."
                  onChange={(v) => setDraft({ ...draft, anthropicApiKey: v })}
                />
              )}
              {form.llmProvider === "gemini" && (
                <SecretInput
                  label="Gemini API Key"
                  value={draft.geminiApiKey}
                  maskedValue={masked.geminiApiKey}
                  placeholder="AIza..."
                  onChange={(v) => setDraft({ ...draft, geminiApiKey: v })}
                />
              )}
              <ToggleCard
                className="sm:col-span-2"
                icon={Sparkles}
                checked={Boolean(form.callSummaryEnabled)}
                onChange={(val) =>
                  setDraft({
                    ...draft,
                    callSummaryEnabled: val,
                    ...(val ? {} : { autoBlockSpam: false }),
                  })
                }
                title="Enable AI Call Summary & Urgency Detection"
                description="Analyzes each call transcript in English to generate a summary, classify urgency (low, medium, high), and flag spam calls. Turn off to save LLM API tokens."
              />
            </CardContent>
          </Card>

          <Card id="voice">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Voice (STT / TTS) Provider
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Only the active voice provider processes speech &amp; audio
              </p>
              <ProviderSelector
                value={form.voiceProvider}
                onChange={(opt) => setDraft({ ...draft, voiceProvider: opt.id })}
                options={[
                  {
                    id: "sarvam",
                    label: "Sarvam AI",
                    configured: Boolean(masked.sarvamApiKey || draft.sarvamApiKey),
                  },
                  {
                    id: "google",
                    label: "Google Cloud",
                    configured: Boolean(masked.googleSpeechApiKey || draft.googleSpeechApiKey),
                  },
                  {
                    id: "deepgram_elevenlabs",
                    label: "Deepgram + ElevenLabs",
                    configured: Boolean(
                      (masked.deepgramApiKey || draft.deepgramApiKey) &&
                        (masked.elevenLabsApiKey || draft.elevenLabsApiKey)
                    ),
                  },
                ]}
              />
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Voice Provider
                </label>
                <select
                  className={selectClass}
                  value={form.voiceProvider}
                  onChange={(e) => setDraft({ ...draft, voiceProvider: e.target.value })}
                >
                  <option value="sarvam">Sarvam AI (All 6 Indian Languages)</option>
                  <option value="google">Google Cloud Speech (All 6 Languages)</option>
                  <option value="deepgram_elevenlabs">Deepgram + ElevenLabs</option>
                </select>
              </div>
              {form.voiceProvider === "sarvam" && (
                <SecretInput
                  label="Sarvam API Key"
                  value={draft.sarvamApiKey}
                  maskedValue={masked.sarvamApiKey}
                  placeholder="Enter Sarvam API Key"
                  onChange={(v) => setDraft({ ...draft, sarvamApiKey: v })}
                />
              )}
              {form.voiceProvider === "google" && (
                <SecretInput
                  label="Google Speech API Key"
                  value={draft.googleSpeechApiKey}
                  maskedValue={masked.googleSpeechApiKey}
                  placeholder="AIza..."
                  onChange={(v) => setDraft({ ...draft, googleSpeechApiKey: v })}
                />
              )}
              {form.voiceProvider === "deepgram_elevenlabs" && (
                <>
                  <Input
                    label="ElevenLabs Voice ID"
                    value={form.elevenLabsVoiceId}
                    onChange={(e) => setDraft({ ...draft, elevenLabsVoiceId: e.target.value })}
                  />
                  <SecretInput
                    label="Deepgram API Key"
                    value={draft.deepgramApiKey}
                    maskedValue={masked.deepgramApiKey}
                    placeholder="Enter Deepgram API Key"
                    onChange={(v) => setDraft({ ...draft, deepgramApiKey: v })}
                  />
                  <SecretInput
                    label="ElevenLabs API Key"
                    value={draft.elevenLabsApiKey}
                    maskedValue={masked.elevenLabsApiKey}
                    placeholder="Enter ElevenLabs API Key"
                    onChange={(v) => setDraft({ ...draft, elevenLabsApiKey: v })}
                  />
                </>
              )}
            </CardContent>
          </Card>

          <Card id="recording">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Call Recording &amp; Cloud Storage
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Only the active storage provider receives new recordings — other saved bucket credentials stay stored safely
              </p>
              <ProviderSelector
                value={form.storageProvider}
                onChange={(opt) => setDraft({ ...draft, storageProvider: opt.id })}
                options={[
                  {
                    id: "b2",
                    label: "Backblaze B2",
                    configured: Boolean(form.b2Bucket && (masked.b2KeyId || draft.b2KeyId)),
                  },
                  {
                    id: "r2",
                    label: "Cloudflare R2",
                    configured: Boolean(form.r2Bucket && (masked.r2AccessKeyId || draft.r2AccessKeyId)),
                  },
                  {
                    id: "s3",
                    label: "AWS S3",
                    configured: Boolean(form.s3Bucket && (masked.s3AccessKeyId || draft.s3AccessKeyId)),
                  },
                  {
                    id: "custom_s3",
                    label: "Custom S3",
                    configured: Boolean(
                      form.customS3Bucket &&
                        (masked.customS3AccessKeyId || draft.customS3AccessKeyId)
                    ),
                  },
                ]}
              />
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
              <ToggleCard
                className="sm:col-span-2"
                icon={Disc}
                checked={Boolean(form.recordingEnabled)}
                onChange={(val) => setDraft({ ...draft, recordingEnabled: val })}
                title="Enable Call Recording & Cloud Storage"
                description="Captures caller audio from the live stream and saves WAV recordings to your active cloud bucket for playback in Call History."
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Storage Provider
                </label>
                <select
                  className={selectClass}
                  value={form.storageProvider}
                  onChange={(e) => setDraft({ ...draft, storageProvider: e.target.value })}
                >
                  <option value="b2">Backblaze B2 (S3-compatible)</option>
                  <option value="r2">Cloudflare R2 (Zero egress)</option>
                  <option value="s3">AWS S3</option>
                  <option value="custom_s3">Custom S3 (MinIO / Supabase / Spaces)</option>
                </select>
              </div>

              {form.storageProvider === "b2" && (
                <>
                  <Input
                    label="B2 S3 Endpoint"
                    placeholder="https://s3.us-west-004.backblazeb2.com"
                    value={form.b2Endpoint}
                    onChange={(e) => setDraft({ ...draft, b2Endpoint: e.target.value })}
                  />
                  <Input
                    label="B2 Region"
                    placeholder="us-west-004"
                    value={form.b2Region}
                    onChange={(e) => setDraft({ ...draft, b2Region: e.target.value })}
                  />
                  <Input
                    label="B2 Bucket Name"
                    placeholder="my-call-recordings"
                    value={form.b2Bucket}
                    onChange={(e) => setDraft({ ...draft, b2Bucket: e.target.value })}
                  />
                  <SecretInput
                    label="B2 Key ID"
                    value={draft.b2KeyId}
                    maskedValue={masked.b2KeyId}
                    placeholder="004..."
                    onChange={(v) => setDraft({ ...draft, b2KeyId: v })}
                  />
                  <SecretInput
                    label="B2 Application Key"
                    value={draft.b2ApplicationKey}
                    maskedValue={masked.b2ApplicationKey}
                    placeholder="K004..."
                    onChange={(v) => setDraft({ ...draft, b2ApplicationKey: v })}
                  />
                </>
              )}

              {form.storageProvider === "r2" && (
                <>
                  <Input
                    label="R2 S3 Endpoint"
                    placeholder="https://<account-id>.r2.cloudflarestorage.com"
                    value={form.r2Endpoint}
                    onChange={(e) => setDraft({ ...draft, r2Endpoint: e.target.value })}
                  />
                  <Input
                    label="R2 Bucket Name"
                    placeholder="callscreen-recordings"
                    value={form.r2Bucket}
                    onChange={(e) => setDraft({ ...draft, r2Bucket: e.target.value })}
                  />
                  <SecretInput
                    label="R2 Access Key ID"
                    value={draft.r2AccessKeyId}
                    maskedValue={masked.r2AccessKeyId}
                    placeholder="Enter R2 Access Key ID"
                    onChange={(v) => setDraft({ ...draft, r2AccessKeyId: v })}
                  />
                  <SecretInput
                    label="R2 Secret Access Key"
                    value={draft.r2SecretAccessKey}
                    maskedValue={masked.r2SecretAccessKey}
                    placeholder="Enter R2 Secret Access Key"
                    onChange={(v) => setDraft({ ...draft, r2SecretAccessKey: v })}
                  />
                </>
              )}

              {form.storageProvider === "s3" && (
                <>
                  <Input
                    label="AWS Region"
                    placeholder="us-east-1 or ap-south-1"
                    value={form.s3Region}
                    onChange={(e) => setDraft({ ...draft, s3Region: e.target.value })}
                  />
                  <Input
                    label="S3 Bucket Name"
                    placeholder="my-callscreen-recordings"
                    value={form.s3Bucket}
                    onChange={(e) => setDraft({ ...draft, s3Bucket: e.target.value })}
                  />
                  <SecretInput
                    label="AWS Access Key ID"
                    value={draft.s3AccessKeyId}
                    maskedValue={masked.s3AccessKeyId}
                    placeholder="AKIA..."
                    onChange={(v) => setDraft({ ...draft, s3AccessKeyId: v })}
                  />
                  <SecretInput
                    label="AWS Secret Access Key"
                    value={draft.s3SecretAccessKey}
                    maskedValue={masked.s3SecretAccessKey}
                    placeholder="Enter AWS Secret Access Key"
                    onChange={(v) => setDraft({ ...draft, s3SecretAccessKey: v })}
                  />
                </>
              )}

              {form.storageProvider === "custom_s3" && (
                <>
                  <Input
                    label="S3-Compatible Endpoint"
                    placeholder="https://<project>.supabase.co/storage/v1/s3"
                    value={form.customS3Endpoint}
                    onChange={(e) => setDraft({ ...draft, customS3Endpoint: e.target.value })}
                  />
                  <Input
                    label="Region"
                    placeholder="us-east-1"
                    value={form.customS3Region}
                    onChange={(e) => setDraft({ ...draft, customS3Region: e.target.value })}
                  />
                  <Input
                    label="Bucket Name"
                    placeholder="call-recordings"
                    value={form.customS3Bucket}
                    onChange={(e) => setDraft({ ...draft, customS3Bucket: e.target.value })}
                  />
                  <SecretInput
                    label="Access Key ID"
                    value={draft.customS3AccessKeyId}
                    maskedValue={masked.customS3AccessKeyId}
                    placeholder="Enter Access Key ID"
                    onChange={(v) => setDraft({ ...draft, customS3AccessKeyId: v })}
                  />
                  <SecretInput
                    label="Secret Access Key"
                    value={draft.customS3SecretAccessKey}
                    maskedValue={masked.customS3SecretAccessKey}
                    placeholder="Enter Secret Access Key"
                    onChange={(v) => setDraft({ ...draft, customS3SecretAccessKey: v })}
                  />
                </>
              )}
            </CardContent>
          </Card>

          <Card id="alerts">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Instant Call Alerts (Telegram & Email)
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Choose which configured channel receives call summaries — saved keys stay stored when switched off
              </p>
              <ProviderSelector
                value={form.alertChannel}
                showStatusDot={false}
                onChange={(opt) => setDraft({ ...draft, alertChannel: opt.id })}
                options={[
                  { id: "all", label: "All configured" },
                  { id: "telegram", label: "Telegram only" },
                  { id: "email", label: "Email only" },
                  { id: "off", label: "Alerts off" },
                ]}
              />
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
              <SecretInput
                label="Telegram Bot Token"
                value={draft.telegramBotToken}
                maskedValue={masked.telegramBotToken}
                placeholder="123456:ABC-DEF..."
                onChange={(v) => setDraft({ ...draft, telegramBotToken: v })}
              />
              <Input
                label="Telegram Chat ID"
                placeholder="e.g. 987654321"
                value={form.telegramChatId}
                onChange={(e) => setDraft({ ...draft, telegramChatId: e.target.value })}
              />
              <Input
                label="Notification Email"
                type="email"
                placeholder="you@example.com"
                value={form.notifyEmail}
                onChange={(e) => setDraft({ ...draft, notifyEmail: e.target.value })}
              />
              <SecretInput
                label="Resend API Key (for Email)"
                value={draft.resendApiKey}
                maskedValue={masked.resendApiKey}
                placeholder="re_..."
                onChange={(v) => setDraft({ ...draft, resendApiKey: v })}
              />
            </CardContent>
          </Card>

          <Card id="calendar">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Google Calendar & Auto-Spam
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Let the AI tell callers when you are in a meeting and auto-block detected spam
              </p>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 items-end">
              <SecretInput
                label="Google Calendar Secret iCal (.ics) URL"
                value={draft.googleCalendarIcsUrl}
                maskedValue={masked.googleCalendarIcsUrl}
                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                onChange={(v) => setDraft({ ...draft, googleCalendarIcsUrl: v })}
              />
              <ToggleCard
                icon={ShieldAlert}
                disabled={!form.callSummaryEnabled}
                checked={Boolean(form.callSummaryEnabled && form.autoBlockSpam)}
                onChange={(val) => setDraft({ ...draft, autoBlockSpam: val })}
                title="Auto-block AI-detected spam & robocalls"
                description={
                  form.callSummaryEnabled
                    ? "Automatically adds numbers flagged as spam by AI Call Summary to your Blocklist so future calls are rejected."
                    : 'Requires "Enable AI Call Summary & Urgency Detection" to be turned on first so the AI can detect spam.'
                }
              />
            </CardContent>
          </Card>

          <Card id="instructions">
            <CardHeader>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                Custom Assistant Instructions
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Optional notes for how the AI should handle your callers
              </p>
            </CardHeader>
            <CardContent>
              <textarea
                className="block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7] dark:placeholder:text-zinc-500"
                rows={3}
                placeholder="e.g., If someone is calling about deliveries, ask them to leave the package at the gate."
                value={form.customInstructions}
                onChange={(e) => setDraft({ ...draft, customInstructions: e.target.value })}
              />
            </CardContent>
            <CardFooter className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={update.isPending}>
                <Save className="mr-2 h-4 w-4" />
                {update.isPending ? "Saving..." : "Save settings"}
              </Button>
              {saved && (
                <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle className="h-4 w-4" /> Settings saved
                </span>
              )}
              {update.isError && (
                <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  Failed to save settings.
                </span>
              )}
            </CardFooter>
          </Card>
        </form>
      </div>
    </div>
  );
}
