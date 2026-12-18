import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import type { ActiveStorageConfig } from "../s3Client.js";

export function getR2StorageConfig(cfg: RuntimeConfig): ActiveStorageConfig | null {
  if (!cfg.r2Endpoint || !cfg.r2Bucket || !cfg.r2AccessKeyId || !cfg.r2SecretAccessKey) {
    return null;
  }
  return {
    endpoint: cfg.r2Endpoint,
    region: "auto",
    bucket: cfg.r2Bucket,
    accessKeyId: cfg.r2AccessKeyId,
    secretAccessKey: cfg.r2SecretAccessKey,
    forcePathStyle: true,
  };
}
