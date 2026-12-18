import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { getRuntimeConfig, resolveUserIdForCall } from "../config/runtimeConfig.js";

function safeCompareBase64(incomingHeader: string, computedBase64: string): boolean {
  const candidates = incomingHeader
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return candidates.some((sig) => {
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(computedBase64);
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  });
}

function validateV2(
  authToken: string,
  nonce: string,
  requestUrl: string,
  incomingSignature: string
): boolean {
  const computed = createHmac("sha256", authToken).update(`${requestUrl}${nonce}`).digest("base64");
  return safeCompareBase64(incomingSignature, computed);
}

function validateV3(
  method: string,
  urlWithoutQuery: string,
  params: Record<string, string>,
  nonce: string,
  authToken: string,
  incomingSignature: string
): boolean {
  let payload = urlWithoutQuery;
  if (method.toUpperCase() === "POST" && params && typeof params === "object") {
    const sortedKeys = Object.keys(params).sort();
    payload += sortedKeys.map((k) => `${k}${params[k] ?? ""}`).join("");
  }
  const computed = createHmac("sha256", authToken).update(`${payload}${nonce}`).digest("base64");
  return safeCompareBase64(incomingSignature, computed);
}

export function createPlivoLikeSignatureMiddleware(provider: "plivo" | "vobiz") {
  return async function validatePlivoLikeSignature(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const params = { ...req.query, ...req.body } as Record<string, string>;
    const toNumber = String(params.To ?? params.to ?? "");
    const callSid = String(params.CallUUID ?? params.CallSid ?? params.call_uuid ?? params.callSid ?? "");

    const userId = await resolveUserIdForCall(toNumber, callSid);
    if (!userId) {
      next();
      return;
    }

    const cfg = await getRuntimeConfig(userId);
    const enabled = provider === "plivo" ? cfg.validatePlivoSignature : cfg.validateVobizSignature;
    const authToken = provider === "plivo" ? cfg.plivoAuthToken : cfg.vobizAuthToken;

    if (!enabled || !authToken) {
      next();
      return;
    }

    const sigV3 = req.header("x-plivo-signature-v3") ?? "";
    const nonceV3 = req.header("x-plivo-signature-v3-nonce") ?? "";
    const sigV2 = req.header("x-plivo-signature-v2") ?? "";
    const nonceV2 = req.header("x-plivo-signature-v2-nonce") ?? "";

    const candidateBases = new Set<string>();
    if (cfg.publicUrl) {
      candidateBases.add(`${cfg.publicUrl.replace(/\/$/, "")}${req.originalUrl}`);
    }
    const host = req.get("x-forwarded-host") ?? req.get("host");
    const proto = req.get("x-forwarded-proto") ?? req.protocol;
    if (host) {
      candidateBases.add(`${proto}://${host}${req.originalUrl}`);
    }

    let isValid = false;
    if (sigV3 && nonceV3) {
      const bodyParams = (req.body ?? {}) as Record<string, string>;
      isValid = [...candidateBases].some((fullUrl) => {
        const urlWithoutQuery = fullUrl.split("?")[0] ?? fullUrl;
        return validateV3(req.method, urlWithoutQuery, bodyParams, nonceV3, authToken, sigV3);
      });
    } else if (sigV2 && nonceV2) {
      isValid = [...candidateBases].some((fullUrl) => {
        const urlWithoutQuery = fullUrl.split("?")[0] ?? fullUrl;
        return (
          validateV2(authToken, nonceV2, fullUrl, sigV2) ||
          validateV2(authToken, nonceV2, urlWithoutQuery, sigV2)
        );
      });
    }

    if (!isValid) {
      console.warn(`[${provider}] Invalid webhook signature for URLs:`, [...candidateBases]);
      res.status(403).type("text/plain").send(`Invalid ${provider} signature`);
      return;
    }

    next();
  };
}

export const validatePlivoSignature = createPlivoLikeSignatureMiddleware("plivo");
