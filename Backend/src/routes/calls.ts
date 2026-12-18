import { Router } from "express";
import twilio from "twilio";
import { z } from "zod";
import { getRuntimeConfig } from "../config/runtimeConfig.js";
import { Call } from "../db/models/Call.js";
import { Contact } from "../db/models/Contact.js";
import { summarizeCallTranscript } from "../llms/index.js";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { deleteCallRecording, getRecordingPlaybackUrl } from "../storage/index.js";
import {
  estimateCallDurationSeconds,
  getCallProviderSnapshot,
} from "../webhooks/shared/callSession.js";

const testCallSchema = z.object({
  toNumber: z.string().regex(/^\+[1-9]\d{6,14}$/, "Must be E.164 format (e.g. +919392396486)"),
});

export const callsRouter = Router();
callsRouter.use(requireAuth);

callsRouter.post("/test-call", async (req: AuthenticatedRequest, res) => {
  const parsed = testCallSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid phone number" });
    return;
  }

  const userId = req.userId!;
  const cfg = await getRuntimeConfig(userId);
  if (!cfg.publicUrl || cfg.publicUrl.includes("localhost")) {
    res.status(400).json({ error: "Set a public HTTPS URL (e.g. Render/ngrok) in Settings first." });
    return;
  }

  const baseUrl = cfg.publicUrl.replace(/\/$/, "");

  try {
    if (cfg.telephonyProvider === "plivo") {
      if (!cfg.plivoAuthId || !cfg.plivoAuthToken || !cfg.plivoPhoneNumber) {
        res
          .status(400)
          .json({ error: "Save Plivo Auth ID, Auth Token, and Phone Number in Settings first." });
        return;
      }
      const auth = Buffer.from(`${cfg.plivoAuthId}:${cfg.plivoAuthToken}`).toString("base64");
      const plivoRes = await fetch(`https://api.plivo.com/v1/Account/${cfg.plivoAuthId}/Call/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          from: cfg.plivoPhoneNumber,
          to: parsed.data.toNumber,
          answer_url: `${baseUrl}/webhooks/plivo/incoming`,
          answer_method: "POST",
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!plivoRes.ok) {
        throw new Error(`Plivo call failed: ${plivoRes.status} ${await plivoRes.text()}`);
      }
      const data = (await plivoRes.json()) as { request_uuid?: string };
      if (data.request_uuid) {
        await Call.findOneAndUpdate(
          { callSid: data.request_uuid },
          {
            userId,
            callSid: data.request_uuid,
            fromNumber: cfg.plivoPhoneNumber,
            toNumber: parsed.data.toNumber,
            status: "ringing",
            ...getCallProviderSnapshot(cfg, "/webhooks/plivo/incoming"),
            startedAt: new Date(),
          },
          { upsert: true }
        );
      }
      res.status(201).json({ callSid: data.request_uuid ?? "plivo", status: "initiated" });
      return;
    }

    if (cfg.telephonyProvider === "exotel") {
      if (
        !cfg.exotelAccountSid ||
        !cfg.exotelApiKey ||
        !cfg.exotelApiToken ||
        !cfg.exotelPhoneNumber
      ) {
        res.status(400).json({
          error: "Save Exotel Account SID, API Key, API Token, and Phone Number in Settings first.",
        });
        return;
      }
      const auth = Buffer.from(`${cfg.exotelApiKey}:${cfg.exotelApiToken}`).toString("base64");
      const subdomain = cfg.exotelSubdomain || "api.exotel.com";
      const body = new URLSearchParams({
        From: parsed.data.toNumber,
        CallerId: cfg.exotelPhoneNumber,
        Url: `http://my.exotel.com/${cfg.exotelAccountSid}/exomode/connect`,
      });
      const exoRes = await fetch(
        `https://${subdomain}/v1/Accounts/${cfg.exotelAccountSid}/Calls/connect.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body,
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (!exoRes.ok) {
        throw new Error(`Exotel call failed: ${exoRes.status} ${await exoRes.text()}`);
      }
      const data = (await exoRes.json()) as { Call?: { Sid?: string; Status?: string } };
      if (data.Call?.Sid) {
        await Call.findOneAndUpdate(
          { callSid: data.Call.Sid },
          {
            userId,
            callSid: data.Call.Sid,
            fromNumber: cfg.exotelPhoneNumber,
            toNumber: parsed.data.toNumber,
            status: "ringing",
            ...getCallProviderSnapshot(cfg, "/webhooks/exotel/incoming"),
            startedAt: new Date(),
          },
          { upsert: true }
        );
      }
      res.status(201).json({
        callSid: data.Call?.Sid ?? "exotel",
        status: data.Call?.Status ?? "initiated",
      });
      return;
    }

    if (cfg.telephonyProvider === "vobiz") {
      if (!cfg.vobizAuthId || !cfg.vobizAuthToken || !cfg.vobizPhoneNumber) {
        res
          .status(400)
          .json({ error: "Save Vobiz Auth ID, Auth Token, and Phone Number in Settings first." });
        return;
      }
      const apiBase = (cfg.vobizApiUrl || "https://api.vobiz.ai").replace(/\/$/, "");
      const auth = Buffer.from(`${cfg.vobizAuthId}:${cfg.vobizAuthToken}`).toString("base64");
      const vobizRes = await fetch(`${apiBase}/v1/Account/${cfg.vobizAuthId}/Call/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          from: cfg.vobizPhoneNumber,
          to: parsed.data.toNumber,
          answer_url: `${baseUrl}/webhooks/vobiz/incoming`,
          answer_method: "POST",
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!vobizRes.ok) {
        throw new Error(`Vobiz call failed: ${vobizRes.status} ${await vobizRes.text()}`);
      }
      const data = (await vobizRes.json()) as { request_uuid?: string };
      if (data.request_uuid) {
        await Call.findOneAndUpdate(
          { callSid: data.request_uuid },
          {
            userId,
            callSid: data.request_uuid,
            fromNumber: cfg.vobizPhoneNumber,
            toNumber: parsed.data.toNumber,
            status: "ringing",
            ...getCallProviderSnapshot(cfg, "/webhooks/vobiz/incoming"),
            startedAt: new Date(),
          },
          { upsert: true }
        );
      }
      res.status(201).json({ callSid: data.request_uuid ?? "vobiz", status: "initiated" });
      return;
    }

    // Default: Twilio
    if (!cfg.twilioAccountSid || !cfg.twilioAuthToken || !cfg.twilioPhoneNumber) {
      res.status(400).json({
        error: "Save Twilio Account SID, Auth Token, and Phone Number in Settings first.",
      });
      return;
    }
    const client = twilio(cfg.twilioAccountSid, cfg.twilioAuthToken);
    const call = await client.calls.create({
      to: parsed.data.toNumber,
      from: cfg.twilioPhoneNumber,
      url: `${baseUrl}/webhooks/voice/incoming`,
    });
    await Call.findOneAndUpdate(
      { callSid: call.sid },
      {
        userId,
        callSid: call.sid,
        fromNumber: cfg.twilioPhoneNumber,
        toNumber: parsed.data.toNumber,
        status: "ringing",
        ...getCallProviderSnapshot(cfg, "/webhooks/voice/incoming"),
        startedAt: new Date(),
      },
      { upsert: true }
    );
    res.status(201).json({ callSid: call.sid, status: call.status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Test call failed";
    res.status(502).json({ error: message });
  }
});

callsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const userId = req.userId!;
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const cfg = await getRuntimeConfig(userId);
  const staleBefore = new Date(Date.now() - (cfg.maxCallDurationSec + 60) * 1000);

  const staleCalls = await Call.find({
    userId,
    status: { $in: ["ringing", "language_selection", "active"] },
    startedAt: { $lt: staleBefore },
  });

  if (staleCalls.length > 0) {
    await Promise.all(
      staleCalls.map(async (stale) => {
        let summary = stale.summary;
        let urgency = stale.urgency;
        let isSpam = stale.isSpam;
        let durationSeconds = stale.durationSeconds;

        if (durationSeconds === 0 && stale.startedAt && stale.transcript.length > 0) {
          durationSeconds = estimateCallDurationSeconds(
            stale.startedAt,
            stale.transcript,
            cfg.maxCallDurationSec
          );
        }

        const lastTs = stale.transcript[stale.transcript.length - 1]?.timestamp;
        const endedAt = lastTs ? new Date(lastTs) : stale.startedAt ?? new Date();

        if (!summary && cfg.callSummaryEnabled) {
          if (stale.transcript.length > 0) {
            const resSummary = await summarizeCallTranscript(stale.transcript, cfg);
            summary = resSummary.summary;
            urgency = resSummary.urgency;
            isSpam = resSummary.isSpam;
          } else {
            summary = "Caller hung up without leaving a message.";
          }
        }

        await Call.updateOne(
          { _id: stale._id },
          {
            $set: {
              status: "completed",
              endedAt,
              summary,
              urgency,
              isSpam,
              durationSeconds,
              ...(stale.telephonyProvider ? {} : getCallProviderSnapshot(cfg)),
            },
          }
        );
      })
    );
  }

  const query: Record<string, unknown> = { userId };
  if (typeof req.query.urgency === "string" && req.query.urgency) {
    query.urgency = req.query.urgency;
  }
  if (typeof req.query.language === "string" && req.query.language) {
    query.language = req.query.language;
  }
  if (req.query.resolved === "true" || req.query.resolved === "false") {
    query.resolved = req.query.resolved === "true";
  }
  if (req.query.spam === "true" || req.query.spam === "false") {
    query.isSpam = req.query.spam === "true";
  }

  const calls = await Call.find(query)
    .sort({ startedAt: -1 })
    .limit(limit)
    .select("-transcript")
    .lean();

  // Repair any previously recorded stale calls whose duration exceeded maxCallDurationSec
  const inflatedCalls = calls.filter((c) => c.durationSeconds > cfg.maxCallDurationSec);
  if (inflatedCalls.length > 0) {
    const docs = await Call.find({ _id: { $in: inflatedCalls.map((c) => c._id) } });
    const fixedById = new Map<string, number>();
    await Promise.all(
      docs.map(async (doc) => {
        const fixedDuration = estimateCallDurationSeconds(
          doc.startedAt,
          doc.transcript,
          cfg.maxCallDurationSec
        );
        await Call.updateOne({ _id: doc._id }, { $set: { durationSeconds: fixedDuration } });
        fixedById.set(String(doc._id), fixedDuration);
      })
    );
    for (const call of calls) {
      const fixed = fixedById.get(String(call._id));
      if (fixed !== undefined) call.durationSeconds = fixed;
    }
  }

  // Backfill empty summaries on already-completed calls (e.g. from earlier versions)
  const missingSummaryIds = cfg.callSummaryEnabled
    ? calls
        .filter((c) => !c.summary && (c.status === "completed" || c.status === "cutoff_timeout"))
        .slice(0, 5)
        .map((c) => c._id)
    : [];

  if (missingSummaryIds.length > 0) {
    const docsToBackfill = await Call.find({ _id: { $in: missingSummaryIds } });
    const summaryById = new Map<string, { summary: string; urgency: string; isSpam: boolean }>();
    await Promise.all(
      docsToBackfill.map(async (doc) => {
        const result =
          doc.transcript.length > 0
            ? await summarizeCallTranscript(doc.transcript, cfg)
            : { summary: "Caller hung up without leaving a message.", urgency: doc.urgency, isSpam: doc.isSpam };
        await Call.updateOne(
          { _id: doc._id },
          { $set: { summary: result.summary, urgency: result.urgency, isSpam: result.isSpam } }
        );
        summaryById.set(String(doc._id), result);
      })
    );
    for (const call of calls) {
      const filled = summaryById.get(String(call._id));
      if (filled) {
        call.summary = filled.summary;
        call.urgency = filled.urgency as typeof call.urgency;
        call.isSpam = filled.isSpam;
      }
    }
  }

  const fallbackSnapshot = getCallProviderSnapshot(cfg);
  const enrichedCalls = calls.map((call) => ({
    ...call,
    telephonyProvider: call.telephonyProvider || fallbackSnapshot.telephonyProvider,
    webhookUrl: call.webhookUrl || fallbackSnapshot.webhookUrl,
    llmProvider: call.llmProvider || fallbackSnapshot.llmProvider,
    llmModel: call.llmModel || fallbackSnapshot.llmModel,
    callSummaryEnabled:
      typeof call.callSummaryEnabled === "boolean"
        ? call.callSummaryEnabled
        : fallbackSnapshot.callSummaryEnabled,
    voiceProvider: call.voiceProvider || fallbackSnapshot.voiceProvider,
    recordingEnabled:
      typeof call.recordingEnabled === "boolean"
        ? call.recordingEnabled
        : fallbackSnapshot.recordingEnabled,
    storageProvider: call.storageProvider || fallbackSnapshot.storageProvider,
    alertChannel: call.alertChannel || fallbackSnapshot.alertChannel,
    alertTargets:
      call.alertChannel !== undefined
        ? (call.alertTargets ?? [])
        : fallbackSnapshot.alertTargets,
  }));

  res.json({ calls: enrichedCalls });
});

callsRouter.patch("/:callSid/resolve", async (req: AuthenticatedRequest, res) => {
  const resolved = Boolean(req.body?.resolved);
  const call = await Call.findOneAndUpdate(
    { userId: req.userId!, callSid: req.params.callSid },
    { $set: { resolved } },
    { new: true }
  )
    .select("-transcript")
    .lean();

  if (!call) {
    res.status(404).json({ error: "Call not found" });
    return;
  }
  res.json({ call });
});

callsRouter.post("/:callSid/block", async (req: AuthenticatedRequest, res) => {
  const userId = req.userId!;
  const call = await Call.findOneAndUpdate(
    { userId, callSid: req.params.callSid },
    { $set: { isSpam: true, resolved: true } },
    { new: true }
  ).lean();

  if (!call) {
    res.status(404).json({ error: "Call not found" });
    return;
  }

  if (call.fromNumber) {
    await Contact.findOneAndUpdate(
      { userId, phoneNumber: call.fromNumber },
      {
        userId,
        phoneNumber: call.fromNumber,
        name: "Blocked Spam",
        type: "blocklist",
        notes: "Blocked from Call History",
      },
      { upsert: true }
    );
  }

  res.json({ status: "blocked", phoneNumber: call.fromNumber });
});

callsRouter.get("/:callSid", async (req: AuthenticatedRequest, res) => {
  const userId = req.userId!;
  const call = await Call.findOne({ userId, callSid: req.params.callSid }).lean();
  if (!call) {
    res.status(404).json({ error: "Call not found" });
    return;
  }

  const cfg = await getRuntimeConfig(userId);
  if (cfg.callSummaryEnabled && !call.summary && (call.status === "completed" || call.status === "cutoff_timeout")) {
    const result =
      call.transcript.length > 0
        ? await summarizeCallTranscript(call.transcript, cfg)
        : { summary: "Caller hung up without leaving a message.", urgency: call.urgency, isSpam: call.isSpam };
    await Call.updateOne(
      { _id: call._id },
      { $set: { summary: result.summary, urgency: result.urgency, isSpam: result.isSpam } }
    );
    call.summary = result.summary;
    call.urgency = result.urgency;
    call.isSpam = result.isSpam;
  }

  const fallbackSnapshot = getCallProviderSnapshot(cfg);
  res.json({
    call: {
      ...call,
      telephonyProvider: call.telephonyProvider || fallbackSnapshot.telephonyProvider,
      webhookUrl: call.webhookUrl || fallbackSnapshot.webhookUrl,
      llmProvider: call.llmProvider || fallbackSnapshot.llmProvider,
      llmModel: call.llmModel || fallbackSnapshot.llmModel,
      callSummaryEnabled:
        typeof call.callSummaryEnabled === "boolean"
          ? call.callSummaryEnabled
          : fallbackSnapshot.callSummaryEnabled,
      voiceProvider: call.voiceProvider || fallbackSnapshot.voiceProvider,
      recordingEnabled:
        typeof call.recordingEnabled === "boolean"
          ? call.recordingEnabled
          : fallbackSnapshot.recordingEnabled,
      storageProvider: call.storageProvider || fallbackSnapshot.storageProvider,
      alertChannel: call.alertChannel || fallbackSnapshot.alertChannel,
      alertTargets:
        call.alertChannel !== undefined
          ? (call.alertTargets ?? [])
          : fallbackSnapshot.alertTargets,
    },
  });
});

callsRouter.get("/:callSid/recording", async (req: AuthenticatedRequest, res) => {
  const userId = req.userId!;
  const call = await Call.findOne({ userId, callSid: req.params.callSid }).lean();
  if (!call || !call.recordingKey) {
    res.status(404).json({ error: "Recording not found" });
    return;
  }

  const cfg = await getRuntimeConfig(userId);
  const effectiveCfg = call.storageProvider
    ? { ...cfg, storageProvider: call.storageProvider }
    : cfg;
  const url = await getRecordingPlaybackUrl(call.recordingKey, effectiveCfg);
  if (!url) {
    res.status(503).json({ error: "Cloud storage is not configured" });
    return;
  }

  res.json({ url });
});

callsRouter.delete("/:callSid", async (req: AuthenticatedRequest, res) => {
  const userId = req.userId!;
  const deleted = await Call.findOneAndDelete({ userId, callSid: req.params.callSid }).lean();
  if (!deleted) {
    res.status(404).json({ error: "Call not found" });
    return;
  }

  if (deleted.recordingKey) {
    try {
      const cfg = await getRuntimeConfig(userId);
      const effectiveCfg = deleted.storageProvider
        ? { ...cfg, storageProvider: deleted.storageProvider }
        : cfg;
      await deleteCallRecording(deleted.recordingKey, effectiveCfg);
    } catch (err) {
      console.error("[calls] Failed to delete cloud recording:", err);
    }
  }

  res.status(204).send();
});
