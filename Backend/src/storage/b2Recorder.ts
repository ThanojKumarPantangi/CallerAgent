import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { RuntimeConfig } from "../config/runtimeConfig.js";
import { mulawToPcm, pcmToWav } from "../voice/audioConverter.js";

export function isB2Configured(cfg: RuntimeConfig): boolean {
  return (
    (cfg.storageProvider || "b2") === "b2" &&
    Boolean(cfg.b2Endpoint && cfg.b2Bucket && cfg.b2KeyId && cfg.b2ApplicationKey)
  );
}

function createB2Client(cfg: RuntimeConfig): S3Client {
  return new S3Client({
    endpoint: cfg.b2Endpoint,
    region: cfg.b2Region || "us-west-004",
    credentials: {
      accessKeyId: cfg.b2KeyId,
      secretAccessKey: cfg.b2ApplicationKey,
    },
    forcePathStyle: true,
  });
}

/**
 * Convert raw 8kHz mu-law chunks to WAV and upload to Backblaze B2.
 * Returns the stored object key, or null if skipped.
 */
export async function uploadCallRecording(
  callSid: string,
  mulawChunks: Buffer[],
  cfg: RuntimeConfig
): Promise<string | null> {
  if (!cfg.recordingEnabled || !isB2Configured(cfg) || mulawChunks.length === 0) {
    return null;
  }

  const combinedMulaw = Buffer.concat(mulawChunks);
  if (combinedMulaw.length === 0) return null;

  const pcm = mulawToPcm(combinedMulaw);
  const wav = pcmToWav(pcm, 8000, 1);
  const key = `recordings/${callSid}.wav`;

  const client = createB2Client(cfg);
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.b2Bucket,
      Key: key,
      Body: wav,
      ContentType: "audio/wav",
    })
  );

  return key;
}

/**
 * Generate a 15-minute presigned URL to play/download a recording from B2.
 */
export async function getRecordingPlaybackUrl(
  recordingKey: string,
  cfg: RuntimeConfig,
  expiresInSec = 900
): Promise<string | null> {
  if (!recordingKey || !isB2Configured(cfg)) return null;

  const client = createB2Client(cfg);
  const command = new GetObjectCommand({
    Bucket: cfg.b2Bucket,
    Key: recordingKey,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSec });
}

/**
 * Delete a recording object from Backblaze B2.
 */
export async function deleteCallRecording(
  recordingKey: string,
  cfg: RuntimeConfig
): Promise<void> {
  if (!recordingKey || !isB2Configured(cfg)) return;

  const client = createB2Client(cfg);
  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.b2Bucket,
      Key: recordingKey,
    })
  );
}
