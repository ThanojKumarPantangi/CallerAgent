import { Router, type Request, type Response } from "express";
import { validateExotelWebhookToken } from "../../middleware/exotelToken.js";
import {
  checkAndInitIncomingCall,
  completeCallSession,
  handleLanguageSelection,
  handleSpeechTurn,
} from "../shared/callSession.js";

export const exotelWebhooksRouter = Router();
exotelWebhooksRouter.use(validateExotelWebhookToken);

/**
 * Exotel Passthru / Incoming webhook (GET or POST).
 * Checks blocklist (returns 403 if blocked or inactive) or initializes call state.
 */
exotelWebhooksRouter.all("/incoming", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  const fromNumber = String(params.From ?? params.CallFrom ?? "");
  const toNumber = String(params.To ?? params.CallTo ?? "");

  const { blocked, inactiveProvider } = await checkAndInitIncomingCall(
    callSid,
    fromNumber,
    toNumber,
    "exotel"
  );
  if (blocked || inactiveProvider) {
    res.status(403).json({ status: blocked ? "blocked" : "inactive_provider" });
    return;
  }

  res.status(200).json({ status: "ok", callSid });
});

/**
 * Exotel Gather / Passthru language selection endpoint.
 */
exotelWebhooksRouter.all("/language", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  const digit = String(params.digits ?? params.Digits ?? "1").replace(/"/g, "");
  const { lang, greeting } = await handleLanguageSelection(callSid, digit);
  res.status(200).json({ language: lang.code, greeting });
});

/**
 * Exotel HTTP speech turn (if using Exotel Passthru/Bot).
 */
exotelWebhooksRouter.all("/speech", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  const speech = String(params.SpeechResult ?? params.transcript ?? "");
  const result = await handleSpeechTurn(callSid, speech);
  res.status(200).json({
    reply: result.reply,
    language: result.lang.code,
    shouldHangup: result.shouldHangup,
  });
});

exotelWebhooksRouter.all("/status", async (req: Request, res: Response) => {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const callSid = String(params.CallSid ?? params.call_sid ?? "");
  await completeCallSession(callSid);
  res.status(204).send();
});
