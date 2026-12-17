import type { NextFunction, Request, Response } from "express";
import twilio from "twilio";
import { getRuntimeConfig } from "../config/runtimeConfig.js";

export async function validateTwilioSignature(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const cfg = await getRuntimeConfig();
  if (!cfg.validateTwilioSignature || !cfg.twilioAuthToken) {
    next();
    return;
  }

  const signature = req.header("x-twilio-signature") ?? "";
  const params = (req.body ?? {}) as Record<string, string>;

  const candidateUrls = new Set<string>();
  if (cfg.publicUrl) {
    candidateUrls.add(`${cfg.publicUrl.replace(/\/$/, "")}${req.originalUrl}`);
  }
  const host = req.get("x-forwarded-host") ?? req.get("host");
  const proto = req.get("x-forwarded-proto") ?? req.protocol;
  if (host) {
    candidateUrls.add(`${proto}://${host}${req.originalUrl}`);
  }

  const isValid = [...candidateUrls].some((url) =>
    twilio.validateRequest(cfg.twilioAuthToken, signature, url, params)
  );

  if (!isValid) {
    console.warn("[twilio] Invalid signature for URLs:", [...candidateUrls]);
    res.status(403).type("text/plain").send("Invalid Twilio signature");
    return;
  }

  next();
}
