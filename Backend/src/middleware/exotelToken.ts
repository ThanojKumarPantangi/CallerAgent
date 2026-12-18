import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { getRuntimeConfig, resolveUserIdForCall } from "../config/runtimeConfig.js";

export async function validateExotelWebhookToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const params = { ...req.query, ...req.body } as Record<string, string>;
  const toNumber = String(params.To ?? params.CallTo ?? "");
  const callSid = String(params.CallSid ?? params.call_sid ?? "");

  const userId = await resolveUserIdForCall(toNumber, callSid);
  if (!userId) {
    next();
    return;
  }

  const cfg = await getRuntimeConfig(userId);
  if (!cfg.exotelWebhookSecret) {
    next();
    return;
  }

  const incoming = String(req.query?.token ?? req.header("x-exotel-token") ?? "");
  const expectedBuf = Buffer.from(cfg.exotelWebhookSecret);
  const incomingBuf = Buffer.from(incoming);

  const valid =
    incomingBuf.length === expectedBuf.length && timingSafeEqual(incomingBuf, expectedBuf);

  if (!valid) {
    console.warn("[exotel] Invalid webhook token");
    res.status(403).json({ error: "Invalid Exotel webhook token" });
    return;
  }

  next();
}
