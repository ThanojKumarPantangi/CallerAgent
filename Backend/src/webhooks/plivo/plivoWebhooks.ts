import { Router, type Request, type Response } from "express";
import { validatePlivoSignature } from "../../middleware/plivoSignature.js";
import { validateVobizSignature } from "../../middleware/vobizSignature.js";
import {
  checkAndInitIncomingCall,
  completeCallSession,
  createTtsClipUrl,
  getNativeMenuClipUrl,
  handleLanguageSelection,
  handleSpeechTurn,
} from "../shared/callSession.js";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Shared XML builder for Plivo & Vobiz (both use GetDigits / GetInput / Play / Speak / Hangup).
 */
export function createPlivoLikeRouter(providerPrefix: "/webhooks/plivo" | "/webhooks/vobiz"): Router {
  const router = Router();
  const providerName = providerPrefix === "/webhooks/plivo" ? "plivo" : "vobiz";
  router.use(providerName === "plivo" ? validatePlivoSignature : validateVobizSignature);

  router.all("/incoming", async (req: Request, res: Response) => {
    const params = { ...req.query, ...req.body } as Record<string, string>;
    const callSid = String(params.CallUUID ?? params.CallSid ?? params.call_uuid ?? "");
    const fromNumber = String(params.From ?? params.from ?? "");
    const toNumber = String(params.To ?? params.to ?? "");

    const { blocked, inactiveProvider, cfg } = await checkAndInitIncomingCall(
      callSid,
      fromNumber,
      toNumber,
      providerName
    );
    if (blocked || inactiveProvider) {
      res.type("text/xml").send("<Response><Hangup reason=\"rejected\"/></Response>");
      return;
    }
    if (!cfg) {
      res.type("text/xml").send("<Response><Speak>Number not configured.</Speak><Hangup/></Response>");
      return;
    }

    const baseUrl = cfg.publicUrl.replace(/\/$/, "");
    const actionUrl = escapeXml(`${baseUrl}${providerPrefix}/language`);
    const fallbackUrl = escapeXml(`${baseUrl}${providerPrefix}/language?Digits=1`);
    const menuClipUrl = await getNativeMenuClipUrl(baseUrl, cfg);
    const menuNode = menuClipUrl
      ? `<Play>${escapeXml(menuClipUrl)}</Play>`
      : `<Speak>For English, press 1. For Hindi, press 2. For Telugu, press 3. For Tamil, press 4. For Kannada, press 5. For Malayalam, press 6.</Speak>`;

    const xml = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<Response>`,
      `  <GetDigits action="${actionUrl}" method="POST" numDigits="1" timeout="8">`,
      `    ${menuNode}`,
      `  </GetDigits>`,
      `  <Redirect method="POST">${fallbackUrl}</Redirect>`,
      `</Response>`,
    ].join("\n");

    res.type("text/xml").send(xml);
  });

  router.all("/language", async (req: Request, res: Response) => {
    const params = { ...req.query, ...req.body } as Record<string, string>;
    const digit = String(params.Digits ?? params.digits ?? "1");
    const callSid = String(params.CallUUID ?? params.CallSid ?? params.call_uuid ?? "");

    const { lang, cfg } = await handleLanguageSelection(
      callSid,
      digit,
      String(params.To ?? params.to ?? "")
    );
    if (!cfg) {
      res.type("text/xml").send("<Response><Speak>Assistant not configured.</Speak><Hangup/></Response>");
      return;
    }

    const wsBase = cfg.publicUrl.replace(/\/$/, "").replace(/^http/i, "ws");
    const streamPath = providerName === "vobiz" ? "/ws/vobiz-stream" : "/ws/plivo-stream";
    const streamUrl = `${wsBase}${streamPath}?callSid=${encodeURIComponent(callSid)}&lang=${encodeURIComponent(lang.code)}&provider=${providerName}`;
    const extraHeaders = `callSid=${callSid},lang=${lang.code},provider=${providerName}`;
    console.log(
      `[${providerPrefix}] /language sid=${callSid} digit=${digit} lang=${lang.code} -> stream=${streamUrl}`
    );

    const xml = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<Response>`,
      `  <Stream bidirectional="true" keepCallAlive="true" contentType="audio/x-mulaw;rate=8000" extraHeaders="${escapeXml(extraHeaders)}">${escapeXml(streamUrl)}</Stream>`,
      `</Response>`,
    ].join("\n");

    res.type("text/xml").send(xml);
  });

  router.all("/speech", async (req: Request, res: Response) => {
    const params = { ...req.query, ...req.body } as Record<string, string>;
    const callSid = String(params.CallUUID ?? params.CallSid ?? params.callSid ?? "");
    const speechResult = String(params.Speech ?? params.SpeechResult ?? "").trim();

    const { reply, lang, shouldHangup, cfg } = await handleSpeechTurn(callSid, speechResult);
    if (!cfg) {
      res.type("text/xml").send("<Response><Hangup/></Response>");
      return;
    }
    const baseUrl = cfg.publicUrl.replace(/\/$/, "");

    let replyNode = `<Speak>${escapeXml(reply)}</Speak>`;
    if (!(lang.code === "en-IN" && shouldHangup)) {
      try {
        const clipUrl = await createTtsClipUrl(baseUrl, reply, lang.code, cfg);
        replyNode = `<Play>${escapeXml(clipUrl)}</Play>`;
      } catch (err) {
        console.error(`[${providerPrefix}] TTS reply failed:`, err);
      }
    }

    if (shouldHangup) {
      res.type("text/xml").send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  ${replyNode}\n  <Hangup/>\n</Response>`
      );
      return;
    }

    const speechAction = escapeXml(
      `${baseUrl}${providerPrefix}/speech?callSid=${encodeURIComponent(callSid)}`
    );
    const completeUrl = escapeXml(
      `${baseUrl}${providerPrefix}/complete?callSid=${encodeURIComponent(callSid)}`
    );

    const xml = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<Response>`,
      `  <GetInput inputType="speech" language="${lang.code}" executionTimeout="15" action="${speechAction}" method="POST">`,
      `    ${replyNode}`,
      `  </GetInput>`,
      `  <Redirect method="POST">${completeUrl}</Redirect>`,
      `</Response>`,
    ].join("\n");

    res.type("text/xml").send(xml);
  });

  router.all("/complete", async (req: Request, res: Response) => {
    const params = { ...req.query, ...req.body } as Record<string, string>;
    const callSid = String(params.CallUUID ?? params.CallSid ?? params.callSid ?? "");
    await completeCallSession(callSid);
    res.type("text/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<Response><Speak>Thank you for calling. Goodbye.</Speak><Hangup/></Response>`
    );
  });

  router.all("/status", async (req: Request, res: Response) => {
    const params = { ...req.query, ...req.body } as Record<string, string>;
    const callSid = String(params.CallUUID ?? params.CallSid ?? "");
    const status = String(params.CallStatus ?? params.Status ?? "").toLowerCase();
    if (callSid && ["completed", "busy", "no-answer", "canceled", "failed"].includes(status)) {
      await completeCallSession(callSid);
    }
    res.status(204).send();
  });

  return router;
}

export const plivoWebhooksRouter = createPlivoLikeRouter("/webhooks/plivo");
