import { Router } from "express";
import twilio from "twilio";
import { z } from "zod";
import { getRuntimeConfig } from "../config/runtimeConfig.js";
import { Call } from "../db/models/Call.js";
import { requireApiKey } from "../middleware/auth.js";
import { deleteCallRecording, getRecordingPlaybackUrl } from "../storage/b2Recorder.js";

const testCallSchema = z.object({
  toNumber: z.string().regex(/^\+[1-9]\d{6,14}$/, "Must be E.164 format (e.g. +919392396486)"),
});

export const callsRouter = Router();
callsRouter.use(requireApiKey);

callsRouter.post("/test-call", async (req, res) => {
  const parsed = testCallSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid phone number" });
    return;
  }

  const cfg = await getRuntimeConfig();
  if (!cfg.twilioAccountSid || !cfg.twilioAuthToken || !cfg.twilioPhoneNumber) {
    res.status(400).json({ error: "Save Twilio Account SID, Auth Token, and Phone Number in Settings first." });
    return;
  }
  if (!cfg.publicUrl || cfg.publicUrl.includes("localhost")) {
    res.status(400).json({ error: "Set a public HTTPS URL (e.g. ngrok) in Settings first." });
    return;
  }

  const baseUrl = cfg.publicUrl.replace(/\/$/, "");
  const client = twilio(cfg.twilioAccountSid, cfg.twilioAuthToken);

  try {
    const call = await client.calls.create({
      to: parsed.data.toNumber,
      from: cfg.twilioPhoneNumber,
      url: `${baseUrl}/webhooks/voice/incoming`,
    });
    res.status(201).json({ callSid: call.sid, status: call.status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Twilio call failed";
    res.status(502).json({ error: message });
  }
});

callsRouter.get("/", async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const cfg = await getRuntimeConfig();
  const staleBefore = new Date(Date.now() - (cfg.maxCallDurationSec + 60) * 1000);

  // Auto-close stale active calls when caller hung up mid-Gather without a status callback
  await Call.updateMany(
    {
      status: { $in: ["ringing", "language_selection", "active"] },
      startedAt: { $lt: staleBefore },
    },
    { $set: { status: "completed", endedAt: new Date() } }
  );

  const calls = await Call.find()
    .sort({ startedAt: -1 })
    .limit(limit)
    .select("-transcript")
    .lean();
  res.json({ calls });
});

callsRouter.get("/:callSid", async (req, res) => {
  const call = await Call.findOne({ callSid: req.params.callSid }).lean();
  if (!call) {
    res.status(404).json({ error: "Call not found" });
    return;
  }
  res.json({ call });
});

callsRouter.get("/:callSid/recording", async (req, res) => {
  const call = await Call.findOne({ callSid: req.params.callSid }).lean();
  if (!call || !call.recordingKey) {
    res.status(404).json({ error: "Recording not found" });
    return;
  }

  const cfg = await getRuntimeConfig();
  const url = await getRecordingPlaybackUrl(call.recordingKey, cfg);
  if (!url) {
    res.status(503).json({ error: "Backblaze B2 is not configured" });
    return;
  }

  res.json({ url });
});

callsRouter.delete("/:callSid", async (req, res) => {
  const deleted = await Call.findOneAndDelete({ callSid: req.params.callSid }).lean();
  if (!deleted) {
    res.status(404).json({ error: "Call not found" });
    return;
  }

  if (deleted.recordingKey) {
    try {
      const cfg = await getRuntimeConfig();
      await deleteCallRecording(deleted.recordingKey, cfg);
    } catch (err) {
      console.error("[calls] Failed to delete B2 recording:", err);
    }
  }

  res.status(204).send();
});
