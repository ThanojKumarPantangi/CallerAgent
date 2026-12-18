import { Router, type Request, type Response } from "express";
import twilio from "twilio";
import {
  checkAndInitIncomingCall,
  completeCallSession,
  createTtsClipUrl,
  getAudioClip,
  getNativeMenuClipUrl,
  handleLanguageSelection,
  handleSpeechTurn,
} from "../ai/conversationCore.js";
import { validateTwilioSignature } from "../middleware/twilioSignature.js";

const VoiceResponse = twilio.twiml.VoiceResponse;

export const webhooksRouter = Router();

webhooksRouter.get("/voice/audio/:id.wav", (req: Request, res: Response) => {
  const id = String(req.params.id ?? "");
  const wav = getAudioClip(id);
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
  const { blocked, cfg } = await checkAndInitIncomingCall(callSid, fromNumber, toNumber);

  if (blocked) {
    twiml.reject({ reason: "rejected" });
    res.type("text/xml").send(twiml.toString());
    return;
  }

  if (!cfg) {
    twiml.say("This number is not configured yet. Goodbye.");
    twiml.hangup();
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const baseUrl = cfg.publicUrl.replace(/\/$/, "");
  const gather = twiml.gather({
    numDigits: 1,
    action: `${baseUrl}/webhooks/voice/language`,
    method: "POST",
    timeout: 8,
  });

  const menuClipUrl = await getNativeMenuClipUrl(baseUrl, cfg);
  if (menuClipUrl) {
    gather.play(menuClipUrl);
  } else {
    gather.say(
      "For English, press 1. For Hindi, press 2. For Telugu, press 3. For Tamil, press 4. For Kannada, press 5. For Malayalam, press 6."
    );
  }

  twiml.redirect({ method: "POST" }, `${baseUrl}/webhooks/voice/language?Digits=1`);
  res.type("text/xml").send(twiml.toString());
});

/**
 * Step 2: Caller selected a language (1-6).
 */
webhooksRouter.post("/voice/language", validateTwilioSignature, async (req: Request, res: Response) => {
  const digit = String(req.body?.Digits ?? req.query?.Digits ?? "1");
  const callSid = String(req.body?.CallSid ?? req.query?.CallSid ?? "");
  const toNumber = String(req.body?.To ?? "");

  const twiml = new VoiceResponse();
  const { lang, greeting, cfg } = await handleLanguageSelection(callSid, digit, toNumber);

  if (!cfg) {
    twiml.say("Assistant configuration not found. Goodbye.");
    twiml.hangup();
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const baseUrl = cfg.publicUrl.replace(/\/$/, "");
  const gather = twiml.gather({
    input: ["speech"],
    language: lang.code as never,
    speechTimeout: "auto",
    action: `${baseUrl}/webhooks/voice/speech?callSid=${encodeURIComponent(callSid)}`,
    method: "POST",
  });

  try {
    const clipUrl = await createTtsClipUrl(baseUrl, greeting, lang.code, cfg);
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

  const twiml = new VoiceResponse();
  const { reply, lang, shouldHangup, llmMs, cfg } = await handleSpeechTurn(callSid, speechResult);

  if (!cfg) {
    twiml.say("Goodbye.");
    twiml.hangup();
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const baseUrl = cfg.publicUrl.replace(/\/$/, "");

  if (shouldHangup) {
    try {
      const clipUrl = await createTtsClipUrl(baseUrl, reply, lang.code, cfg);
      twiml.play(clipUrl);
    } catch {
      twiml.say("Thank you for calling. Goodbye.");
    }
    twiml.hangup();
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const gather = twiml.gather({
    input: ["speech"],
    language: lang.code as never,
    speechTimeout: "auto",
    action: `${baseUrl}/webhooks/voice/speech?callSid=${encodeURIComponent(callSid)}`,
    method: "POST",
  });

  const t1 = Date.now();
  const skipTtsForSpeed = lang.code === "en-IN" && llmMs > 2000;
  const clipResult = skipTtsForSpeed
    ? null
    : await createTtsClipUrl(baseUrl, reply, lang.code, cfg).catch((err) => {
        console.error("[webhooks] TTS reply failed, falling back to Say:", err);
        return null;
      });
  const ttsMs = Date.now() - t1;

  if (clipResult) {
    gather.play(clipResult);
  } else {
    gather.say(reply);
  }

  console.log(`[webhooks] /voice/speech sid=${callSid} llmMs=${llmMs} ttsMs=${ttsMs}`);

  twiml.redirect({ method: "POST" }, `${baseUrl}/webhooks/voice/complete?callSid=${encodeURIComponent(callSid)}`);
  res.type("text/xml").send(twiml.toString());
});

webhooksRouter.post("/voice/complete", validateTwilioSignature, async (req: Request, res: Response) => {
  const callSid = String(req.body?.CallSid ?? req.query?.callSid ?? "");
  await completeCallSession(callSid);
  const twiml = new VoiceResponse();
  twiml.say("Thank you for calling. Goodbye.");
  twiml.hangup();
  res.type("text/xml").send(twiml.toString());
});

webhooksRouter.post("/voice/status", validateTwilioSignature, async (req: Request, res: Response) => {
  const callSid = String(req.body?.CallSid ?? "");
  const callStatus = String(req.body?.CallStatus ?? "");
  if (callSid && ["completed", "busy", "no-answer", "canceled", "failed"].includes(callStatus)) {
    await completeCallSession(callSid);
  }
  res.status(204).send();
});

webhooksRouter.post("/voice/fallback", (_req: Request, res: Response) => {
  const twiml = new VoiceResponse();
  twiml.say("Sorry, the assistant is temporarily unavailable. Please try again later.");
  twiml.hangup();
  res.type("text/xml").send(twiml.toString());
});
