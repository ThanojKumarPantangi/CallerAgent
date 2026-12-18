import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { RuntimeConfig } from "../config/runtimeConfig.js";
import { mulawToPcm, pcmToWav } from "../streams/shared/audioConverter.js";
import { getAwsS3StorageConfig } from "./aws/awsS3Config.js";
import { getB2StorageConfig } from "./b2/b2Config.js";
import { getCustomS3StorageConfig } from "./custom/customS3Config.js";
import { getR2StorageConfig } from "./r2/r2Config.js";
import { createStorageClient, type ActiveStorageConfig } from "./s3Client.js";

export function getActiveStorageConfig(cfg: RuntimeConfig): ActiveStorageConfig | null {
  const provider = cfg.storageProvider || "b2";
  if (provider === "r2") return getR2StorageConfig(cfg);
  if (provider === "s3") return getAwsS3StorageConfig(cfg);
  if (provider === "custom_s3") return getCustomS3StorageConfig(cfg);
  return getB2StorageConfig(cfg);
}

export function isStorageConfigured(cfg: RuntimeConfig): boolean {
  return getActiveStorageConfig(cfg) !== null;
}

/**
 * Convert raw 8kHz mu-law chunks to WAV and upload to the active S3-compatible storage provider.
 * Returns the stored object key, or null if skipped.
 */
export async function uploadCallRecording(
  callSid: string,
  mulawChunks: Buffer[],
  cfg: RuntimeConfig
): Promise<string | null> {
  const storage = getActiveStorageConfig(cfg);
  if (!cfg.recordingEnabled || !storage || mulawChunks.length === 0) {
    return null;
  }

  const combinedMulaw = Buffer.concat(mulawChunks);
  if (combinedMulaw.length === 0) return null;

  const pcm = mulawToPcm(combinedMulaw);
  const wav = pcmToWav(pcm, 8000, 1);
  const key = `recordings/${callSid}.wav`;

  const client = createStorageClient(storage);
  await client.send(
    new PutObjectCommand({
      Bucket: storage.bucket,
      Key: key,
      Body: wav,
      ContentType: "audio/wav",
    })
  );

  return key;
}

/**
 * Generate a 15-minute presigned URL to play/download a recording from cloud storage.
 */
export async function getRecordingPlaybackUrl(
  recordingKey: string,
  cfg: RuntimeConfig,
  expiresInSec = 900
): Promise<string | null> {
  const storage = getActiveStorageConfig(cfg);
  if (!recordingKey || !storage) return null;

  const client = createStorageClient(storage);
  const command = new GetObjectCommand({
    Bucket: storage.bucket,
    Key: recordingKey,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSec });
}

/**
 * Delete a recording object from cloud storage.
 */
export async function deleteCallRecording(
  recordingKey: string,
  cfg: RuntimeConfig
): Promise<void> {
  const storage = getActiveStorageConfig(cfg);
  if (!recordingKey || !storage) return;

  const client = createStorageClient(storage);
  await client.send(
    new DeleteObjectCommand({
      Bucket: storage.bucket,
      Key: recordingKey,
    })
  );
}
