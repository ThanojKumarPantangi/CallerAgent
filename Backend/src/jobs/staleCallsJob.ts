import { getLanguageByCode } from "../config/languages.js";
import { getRuntimeConfig, type RuntimeConfig } from "../config/runtimeConfig.js";
import { Call } from "../db/models/Call.js";
import { Contact } from "../db/models/Contact.js";
import { summarizeCallTranscript } from "../llms/index.js";
import { sendCallNotification } from "../notifications/index.js";
import {
  estimateCallDurationSeconds,
  getCallProviderSnapshot,
} from "../webhooks/shared/callSession.js";

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export async function finalizeStaleCallsForUser(
  userId: string,
  cfg: RuntimeConfig,
  sendAlerts = true
): Promise<number> {
  const staleBefore = new Date(Date.now() - (cfg.maxCallDurationSec + 60) * 1000);
  const candidates = await Call.find({
    userId,
    status: { $in: ["ringing", "language_selection", "active"] },
    startedAt: { $lt: staleBefore },
  })
    .select("_id")
    .lean();

  if (candidates.length === 0) return 0;

  let finalizedCount = 0;
  await Promise.all(
    candidates.map(async ({ _id }) => {
      // Atomically claim the call so concurrent cron/API runs cannot alert twice
      const claimed = await Call.findOneAndUpdate(
        { _id, status: { $in: ["ringing", "language_selection", "active"] } },
        { $set: { status: "completed" } },
        { new: true }
      );
      if (!claimed) return;

      finalizedCount += 1;

      let summary = claimed.summary;
      let urgency = claimed.urgency;
      let isSpam = claimed.isSpam;
      let durationSeconds = claimed.durationSeconds;

      if (durationSeconds === 0 && claimed.startedAt && claimed.transcript.length > 0) {
        durationSeconds = estimateCallDurationSeconds(
          claimed.startedAt,
          claimed.transcript,
          cfg.maxCallDurationSec
        );
      }

      const lastTs = claimed.transcript[claimed.transcript.length - 1]?.timestamp;
      const endedAt = lastTs ? new Date(lastTs) : claimed.startedAt ?? new Date();

      if (!summary && cfg.callSummaryEnabled) {
        if (claimed.transcript.length > 0) {
          const resSummary = await summarizeCallTranscript(claimed.transcript, cfg);
          summary = resSummary.summary;
          urgency = resSummary.urgency;
          isSpam = resSummary.isSpam;
        } else {
          summary = "Caller hung up without leaving a message.";
        }
      }

      await Call.updateOne(
        { _id: claimed._id },
        {
          $set: {
            endedAt,
            summary,
            urgency,
            isSpam,
            durationSeconds,
            ...(claimed.telephonyProvider ? {} : getCallProviderSnapshot(cfg)),
          },
        }
      );

      if (isSpam && cfg.autoBlockSpam && claimed.fromNumber) {
        await Contact.findOneAndUpdate(
          { userId, phoneNumber: claimed.fromNumber },
          {
            userId,
            phoneNumber: claimed.fromNumber,
            name: "Auto-Blocked Spam",
            type: "blocklist",
            notes: "Automatically flagged as spam by AI",
          },
          { upsert: true }
        );
      }

      if (sendAlerts && claimed.transcript.length > 0) {
        const lang = getLanguageByCode(claimed.language);
        void sendCallNotification({
          cfg,
          fromNumber: claimed.fromNumber,
          languageName: lang.name,
          summary: summary || "Call completed.",
          urgency,
          isSpam,
          durationSeconds,
        });
      }
    })
  );

  return finalizedCount;
}

export async function runStaleCallsSweep(): Promise<void> {
  // Find distinct users with open calls older than minimum possible cutoff (30s + 60s)
  const minCutoff = new Date(Date.now() - 90 * 1000);
  const userIds = await Call.distinct("userId", {
    status: { $in: ["ringing", "language_selection", "active"] },
    startedAt: { $lt: minCutoff },
  });

  if (userIds.length === 0) return;

  let totalFinalized = 0;
  for (const userId of userIds) {
    try {
      const cfg = await getRuntimeConfig(String(userId));
      totalFinalized += await finalizeStaleCallsForUser(String(userId), cfg, true);
    } catch (err) {
      console.error(`[jobs] Stale call sweep failed for user=${userId}:`, err);
    }
  }

  if (totalFinalized > 0) {
    console.log(`[jobs] Finalized ${totalFinalized} stale/crashed call(s)`);
  }
}

export function startStaleCallsJob(intervalMs = DEFAULT_INTERVAL_MS): () => void {
  let running = false;

  const tick = () => {
    if (running) return;
    running = true;
    void runStaleCallsSweep()
      .catch((err) => console.error("[jobs] Stale call sweep error:", err))
      .finally(() => {
        running = false;
      });
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref();
  console.log(`[jobs] Stale calls recovery job scheduled every ${Math.round(intervalMs / 1000)}s`);

  return () => clearInterval(timer);
}
