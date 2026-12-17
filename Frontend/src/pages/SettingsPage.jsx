import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, CheckCircle, Lock, Eye, EyeOff } from "lucide-react";
import api from "@/lib/api";
import { LANGUAGE_LABELS } from "@/lib/utils";
import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function SecretInput({ label, value, maskedValue, onChange, placeholder }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
        {maskedValue && (
          <span className="inline-flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
            <Lock className="h-3 w-3" /> Configured ({maskedValue})
          </span>
        )}
      </div>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 pr-10 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500"
          placeholder={maskedValue ? "Leave blank to keep existing key" : placeholder}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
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
    validateTwilioSignature: settings?.validateTwilioSignature ?? true,
    twilioPhoneNumber: settings?.twilioPhoneNumber ?? "",
    llmProvider: settings?.llmProvider ?? "openai",
    llmModel: settings?.llmModel ?? "gpt-4o-mini",
    voiceProvider: settings?.voiceProvider ?? "sarvam",
    elevenLabsVoiceId: settings?.elevenLabsVoiceId ?? "",
    recordingEnabled: settings?.recordingEnabled ?? false,
    b2Endpoint: settings?.b2Endpoint ?? "",
    b2Region: settings?.b2Region ?? "us-west-004",
    b2Bucket: settings?.b2Bucket ?? "",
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
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Agent Settings</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          All API keys are encrypted with AES-256-GCM in MongoDB. Only MONGODB_URI and
          ENCRYPTION_KEY stay in .env.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(draft);
        }}
      >
        <Card className="mb-6">
          <CardHeader>
            <h3 className="text-lg font-semibold">Identity & Language</h3>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <Input
              label="Your Name (used in greeting)"
              value={form.ownerName}
              onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })}
              required
            />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Default Language</label>
              <select
                className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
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

        <Card className="mb-6">
          <CardHeader>
            <h3 className="text-lg font-semibold">Call Duration & Turn Limits</h3>
            <p className="text-sm text-gray-500">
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

        <Card className="mb-6">
          <CardHeader>
            <h3 className="text-lg font-semibold">Twilio & Webhook Configuration</h3>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <Input
              label="Public Backend URL"
              placeholder="https://your-domain.example.com"
              value={form.publicUrl}
              onChange={(e) => setDraft({ ...draft, publicUrl: e.target.value })}
            />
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
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(form.validateTwilioSignature)}
                onChange={(e) => setDraft({ ...draft, validateTwilioSignature: e.target.checked })}
              />
              Validate Twilio X-Twilio-Signature header on webhooks
            </label>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <h3 className="text-lg font-semibold">AI / LLM Provider</h3>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">LLM Provider</label>
              <select
                className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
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
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <h3 className="text-lg font-semibold">Voice (STT / TTS) Provider</h3>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Voice Provider</label>
              <select
                className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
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

        <Card className="mb-6">
          <CardHeader>
            <h3 className="text-lg font-semibold">Call Recording (Backblaze B2)</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Records caller audio from the WebSocket stream (zero extra Twilio fees) and stores
              it in your private Backblaze B2 bucket
            </p>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(form.recordingEnabled)}
                onChange={(e) => setDraft({ ...draft, recordingEnabled: e.target.checked })}
              />
              Enable Call Recording & Upload to Backblaze B2
            </label>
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold">Custom Assistant Instructions</h3>
            <p className="text-sm text-gray-500">
              Optional notes for how the AI should handle your callers
            </p>
          </CardHeader>
          <CardContent>
            <textarea
              className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500"
              rows={3}
              placeholder="e.g., If someone is calling about deliveries, ask them to leave the package at the gate."
              value={form.customInstructions}
              onChange={(e) => setDraft({ ...draft, customInstructions: e.target.value })}
            />
          </CardContent>
          <CardFooter className="flex items-center gap-3">
            <Button type="submit" disabled={update.isPending}>
              <Save className="mr-2 h-4 w-4" />
              {update.isPending ? "Saving..." : "Save Settings"}
            </Button>
            {saved && (
              <span className="flex items-center gap-1 text-sm text-green-600">
                <CheckCircle className="h-4 w-4" /> Settings saved
              </span>
            )}
            {update.isError && (
              <span className="text-sm text-red-600">Failed to save settings.</span>
            )}
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
