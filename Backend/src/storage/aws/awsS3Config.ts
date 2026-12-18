import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import type { ActiveStorageConfig } from "../s3Client.js";

export function getAwsS3StorageConfig(cfg: RuntimeConfig): ActiveStorageConfig | null {
  if (!cfg.s3Bucket || !cfg.s3AccessKeyId || !cfg.s3SecretAccessKey) {
    return null;
  }
  return {
    region: cfg.s3Region || "us-east-1",
    bucket: cfg.s3Bucket,
    accessKeyId: cfg.s3AccessKeyId,
    secretAccessKey: cfg.s3SecretAccessKey,
    forcePathStyle: false,
  };
}
