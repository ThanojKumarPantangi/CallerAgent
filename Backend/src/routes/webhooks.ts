import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import twilio from "twilio";
import { generateChatReply, summarizeCallTranscript, type ChatMessage } from "../ai/llm.js";
import { buildAgentSystemPrompt } from "../ai/prompts.js";
import { getLanguageByCode, getLanguageByDigit } from "../config/languages.js";
import { getRuntimeConfig } from "../config/runtimeConfig.js";
import { Call } from "../db/models/Call.js";
import { Contact } from "../db/models/Contact.js";
import { validateTwilioSignature } from "../middleware/twilioSignature.js";
import { mulawToPcm, pcmToWav } from "../voice/audioConverter.js";
import { synthesizeSpeechMulaw } from "../voice/voiceProviders.js";

const VoiceResponse = twilio.twiml.VoiceResponse;

export const webhooksRouter = Router();

// Short-lived in-memory cache for synthesized WAV clips served to Twilio <Play>
const audioClipCache = new Map<string, Buffer>();

async function createTtsClipUrl(
  baseUrl: string,
  text: string,
  langCode: string
): Promise<string> {
  const lang = getLanguageByCode(langCode);
  const mulaw = await synthesizeSpeechMulaw(text, lang);
  const wav = pcmToWav(mulawToPcm(mulaw), 8000, 1);
  const id = randomUUID();
  audioClipCache.set(id, wav);
  setTimeout(() => audioClipCache.delete(id), 120_000);
  return `${baseUrl}/webhooks/voice/audio/${id}.wav`;
}

webhooksRouter.get("/voice/audio/:id.wav", (req: Request, res: Response) => {
  const id = String(req.params.id ?? "");
  const wav = audioClipCache.get(id);
  console.log(`[webhooks] GET /voice/audio/${id}.wav -> ${wav ? `${wav.length}B` : "MISS"}`);
  if (!wav) {
    res.status(404).send("Not found");
    return;
  }
  res.type("audio/wav").send(wav);
});

/**
 * Step 1: Incoming call (via Conditional Call Forwarding when busy / unanswered).
 * Strictly answer-only: never dials or forwards back to the owner.
 */
webhooksRouter.post("/voice/incoming", validateTwilioSignature, async (req: Request, res: Response) => {
  const callSid = String(req.body?.CallSid ?? "");
  const fromNumber = String(req.body?.From ?? "");
  const toNumber = String(req.body?.To ?? "");

  const twiml = new VoiceResponse();

  if (fromNumber) {
    const contact = await Contact.findOne({ phoneNumber: fromNumber }).lean();
    if (contact?.type === "blocklist") {
      if (callSid) {
        await Call.findOneAndUpdate(
          { callSid },
          { callSid, fromNumber, toNumber, status: "blocked", endedAt: new Date() },
          { upsert: true }
        );
      }
      twiml.reject({ reason: "rejected" });
      res.type("text/xml").send(twiml.toString());
      return;
    }
  }

  if (callSid) {
    await Call.findOneAndUpdate(
      { callSid },
      {
        callSid,
        fromNumber,
        toNumber,
        status: "language_selection",
        startedAt: new Date(),
      },
      { upsert: true }
    );
  }

  const cfg = await getRuntimeConfig();
  const baseUrl = cfg.publicUrl.replace(/\/$/, "");

  const gather = twiml.gather({
    numDigits: 1,
    action: `${baseUrl}/webhooks/voice/language`,
    method: "POST",
    timeout: 8,
  });

  gather.say(
    "For English, press 1. For Hindi, press 2. For Telugu, press 3. For Tamil, press 4. For Kannada, press 5. For Malayalam, press 6."
  );

  // Fallback to English (digit 1) if caller doesn't press a key
  twiml.redirect({ method: "POST" }, `${baseUrl}/webhooks/voice/language?Digits=1`);

  res.type("text/xml").send(twiml.toString());
});

/**
 * Step 2: Caller selected a language (1-6).
 * Plays greeting via Sarvam/Google/ElevenLabs TTS and gathers caller speech over HTTPS.
 */
webhooksRouter.post("/voice/language", validateTwilioSignature, async (req: Request, res: Response) => {
  const digit = String(req.body?.Digits ?? req.query?.Digits ?? "1");
  const callSid = String(req.body?.CallSid ?? req.query?.CallSid ?? "");
  const lang = getLanguageByDigit(digit);

  const cfg = await getRuntimeConfig();
  const baseUrl = cfg.publicUrl.replace(/\/$/, "");
  const greeting = lang.greetingTemplate(cfg.ownerName);

  if (callSid) {
    await Call.findOneAndUpdate(
      { callSid },
      {
        language: lang.code,
        status: "active",
        $push: { transcript: { role: "agent", text: greeting, timestamp: new Date() } },
      }
    );
  }

  const twiml = new VoiceResponse();
  const gather = twiml.gather({
    input: ["speech"],
    language: lang.code as never,
    speechTimeout: "auto",
    action: `${baseUrl}/webhooks/voice/speech?callSid=${encodeURIComponent(callSid)}`,
    method: "POST",
  });

  try {
    const clipUrl = await createTtsClipUrl(baseUrl, greeting, lang.code);
    gather.play(clipUrl);
  } catch (err) {
    console.error("[webhooks] TTS greeting failed, falling back to Say:", err);
    gather.say("Hello, the owner is busy right now. Please leave your message.");
  }

  twiml.redirect({ method: "POST" }, `${baseUrl}/webhooks/voice/complete?callSid=${encodeURIComponent(callSid)}`);

  res.type("text/xml").send(twiml.toString());
});

/**
 * Step 3: Conversational turn over HTTPS <Gather input="speech">.
 */
webhooksRouter.post("/voice/speech", validateTwilioSignature, async (req: Request, res: Response) => {
  const callSid = String(req.body?.CallSid ?? req.query?.callSid ?? "");
  const speechResult = String(req.body?.SpeechResult ?? "").trim();

  const cfg = await getRuntimeConfig();
  const baseUrl = cfg.publicUrl.replace(/\/$/, "");
  const callDoc = callSid ? await Call.findOne({ callSid }) : null;
  const lang = getLanguageByCode(callDoc?.language ?? cfg.defaultLanguage);
  const twiml = new VoiceResponse();

  if (!speechResult) {
    if (callSid) {
      await Call.findOneAndUpdate(
        { callSid, status: { $in: ["ringing", "language_selection", "active"] } },
        { status: "completed", endedAt: new Date() }
      );
    }
    twiml.say("Goodbye.");
    twiml.hangup();
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const startedAtMs = callDoc?.startedAt ? new Date(callDoc.startedAt).getTime() : Date.now();
  const elapsedSec = Math.round((Date.now() - startedAtMs) / 1000);
  const nextTurnCount = (callDoc?.turnCount ?? 0) + 1;

  const transcript = [...(callDoc?.transcript ?? [])];
  transcript.push({ role: "caller", text: speechResult, timestamp: new Date() });

  // Enforce max call duration and max turns
  if (elapsedSec >= cfg.maxCallDurationSec || nextTurnCount >= cfg.maxTurns) {
    transcript.push({ role: "agent", text: lang.goodbyePhrase, timestamp: new Date() });
    const { summary, urgency } = await summarizeCallTranscript(transcript);

    if (callSid) {
      await Call.findOneAndUpdate(
        { callSid },
        {
          status: "cutoff_timeout",
          durationSeconds: elapsedSec,
          turnCount: nextTurnCount,
          transcript,
          summary,
          urgency,
          endedAt: new Date(),
        }
      );
    }

    try {
      const clipUrl = await createTtsClipUrl(baseUrl, lang.goodbyePhrase, lang.code);
      twiml.play(clipUrl);
    } catch {
      twiml.say("Thank you for calling. Goodbye.");
    }
    twiml.hangup();
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const contact = callDoc?.fromNumber
    ? await Contact.findOne({ phoneNumber: callDoc.fromNumber }).lean()
    : null;

  const wrappingUp = elapsedSec >= Math.max(10, cfg.maxCallDurationSec - cfg.wrapUpWarningSec);
  const systemPrompt = buildAgentSystemPrompt({
    ownerName: cfg.ownerName,
    language: lang,
    callerName: contact?.name,
    callerNotes: contact?.notes,
    customInstructions: cfg.customInstructions,
    wrappingUp,
  });

  const history: ChatMessage[] = transcript.slice(-10).map((t) => ({
    role: t.role === "caller" ? "user" : "assistant",
    content: t.text,
  }));

  let reply = "I have noted that. Is there anything else you would like to add?";
  const t0 = Date.now();
  try {
    reply = (await generateChatReply([{ role: "system", content: systemPrompt }, ...history])) || reply;
  } catch (err) {
    console.error("[webhooks] LLM reply failed:", err);
  }
  const llmMs = Date.now() - t0;

  transcript.push({ role: "agent", text: reply, timestamp: new Date() });

  const gather = twiml.gather({
    input: ["speech"],
    language: lang.code as never,
    speechTimeout: "auto",
    action: `${baseUrl}/webhooks/voice/speech?callSid=${encodeURIComponent(callSid)}`,
    method: "POST",
  });

  const t1 = Date.now();
  const skipTtsForSpeed = lang.code === "en-IN" && llmMs > 2000;
  const [, clipResult] = await Promise.all([
    callSid
      ? Call.findOneAndUpdate(
          { callSid },
          {
            durationSeconds: elapsedSec,
            turnCount: nextTurnCount,
            transcript,
          }
        )
      : Promise.resolve(null),
    skipTtsForSpeed
      ? Promise.resolve(null)
      : createTtsClipUrl(baseUrl, reply, lang.code).catch((err) => {
          console.error("[webhooks] TTS reply failed, falling back to Say:", err);
          return null;
        }),
  ]);
  const ttsMs = Date.now() - t1;

  if (clipResult) {
    gather.play(clipResult);
  } else {
    gather.say(reply);
  }

  if (callSid) {
    // Summarize in the background so Twilio doesn't time out waiting for TwiML
    void summarizeCallTranscript(transcript)
      .then(({ summary, urgency }) =>
        Call.findOneAndUpdate({ callSid }, { summary, urgency })
      )
      .catch((err) => console.error("[webhooks] Background summary failed:", err));
  }

  console.log(`[webhooks] /voice/speech sid=${callSid} llmMs=${llmMs} ttsMs=${ttsMs}`);

  twiml.redirect({ method: "POST" }, `${baseUrl}/webhooks/voice/complete?callSid=${encodeURIComponent(callSid)}`);

  res.type("text/xml").send(twiml.toString());
});

webhooksRouter.post("/voice/complete", validateTwilioSignature, async (req: Request, res: Response) => {
  const callSid = String(req.body?.CallSid ?? req.query?.callSid ?? "");
  if (callSid) {
    await Call.findOneAndUpdate(
      { callSid, status: { $in: ["ringing", "language_selection", "active"] } },
      { status: "completed", endedAt: new Date() }
    );
  }
  const twiml = new VoiceResponse();
  twiml.say("Thank you for calling. Goodbye.");
  twiml.hangup();
  res.type("text/xml").send(twiml.toString());
});

/**
 * Twilio call status callback.
 */
webhooksRouter.post("/voice/status", validateTwilioSignature, async (req: Request, res: Response) => {
  const callSid = String(req.body?.CallSid ?? "");
  const callStatus = String(req.body?.CallStatus ?? "");

  if (callSid && ["completed", "busy", "no-answer", "canceled", "failed"].includes(callStatus)) {
    await Call.findOneAndUpdate(
      { callSid, status: { $in: ["ringing", "language_selection", "active"] } },
      { status: "completed", endedAt: new Date() }
    );
  }

  res.status(204).send();
});

/**
 * Fallback webhook if primary fails — still never forwards back to the owner.
 */
webhooksRouter.post("/voice/fallback", (_req: Request, res: Response) => {
  const twiml = new VoiceResponse();
  twiml.say("Sorry, the assistant is temporarily unavailable. Please try again later.");
  twiml.hangup();
  res.type("text/xml").send(twiml.toString());
});
