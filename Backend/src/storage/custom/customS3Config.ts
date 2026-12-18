import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import type { ActiveStorageConfig } from "../s3Client.js";

export function getCustomS3StorageConfig(cfg: RuntimeConfig): ActiveStorageConfig | null {
  if (
    !cfg.customS3Endpoint ||
    !cfg.customS3Bucket ||
    !cfg.customS3AccessKeyId ||
    !cfg.customS3SecretAccessKey
  ) {
    return null;
  }
  return {
    endpoint: cfg.customS3Endpoint,
    region: cfg.customS3Region || "us-east-1",
    bucket: cfg.customS3Bucket,
    accessKeyId: cfg.customS3AccessKeyId,
    secretAccessKey: cfg.customS3SecretAccessKey,
    forcePathStyle: true,
  };
}
