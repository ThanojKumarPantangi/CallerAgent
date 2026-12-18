import { Router, type Request, type Response } from "express";
import twilio from "twilio";
import {
  checkAndInitIncomingCall,
  completeCallSession,
  getAudioClip,
  getNativeMenuClipUrl,
  handleLanguageSelection,
} from "../shared/callSession.js";
import { validateTwilioSignature } from "../../middleware/twilioSignature.js";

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
 * Uses free DTMF <Gather numDigits="1"> for 6-language selection, then hands off to WebSocket Media Stream.
 */
webhooksRouter.post("/voice/incoming", validateTwilioSignature, async (req: Request, res: Response) => {
  const callSid = String(req.body?.CallSid ?? "");
  const fromNumber = String(req.body?.From ?? "");
  const toNumber = String(req.body?.To ?? "");

  const twiml = new VoiceResponse();
  const { blocked, inactiveProvider, cfg } = await checkAndInitIncomingCall(
    callSid,
    fromNumber,
    toNumber,
    "twilio"
  );

  if (blocked || inactiveProvider) {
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
 * Step 2: Caller selected a language (1-6) -> hand off to bidirectional WebSocket Media Stream (/ws/media-stream).
 * Twilio acts as phone line only; your configured Voice Provider handles both STT and TTS.
 */
webhooksRouter.post("/voice/language", validateTwilioSignature, async (req: Request, res: Response) => {
  const digit = String(req.body?.Digits ?? req.query?.Digits ?? "1");
  const callSid = String(req.body?.CallSid ?? req.query?.CallSid ?? "");
  const toNumber = String(req.body?.To ?? "");

  const twiml = new VoiceResponse();
  const { lang, cfg } = await handleLanguageSelection(callSid, digit, toNumber);

  if (!cfg) {
    twiml.say("Assistant configuration not found. Goodbye.");
    twiml.hangup();
    res.type("text/xml").send(twiml.toString());
    return;
  }

  const wsBase = cfg.publicUrl.replace(/\/$/, "").replace(/^http/i, "ws");
  const streamUrl = `${wsBase}/ws/media-stream`;
  console.log(`[webhooks] /voice/language sid=${callSid} digit=${digit} lang=${lang.code} -> stream=${streamUrl}`);

  const connect = twiml.connect();
  const stream = connect.stream({ url: streamUrl });
  stream.parameter({ name: "callSid", value: callSid });
  stream.parameter({ name: "lang", value: lang.code });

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
