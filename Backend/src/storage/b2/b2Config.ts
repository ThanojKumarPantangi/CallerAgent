import type { RuntimeConfig } from "../../config/runtimeConfig.js";
import type { ActiveStorageConfig } from "../s3Client.js";

export function getB2StorageConfig(cfg: RuntimeConfig): ActiveStorageConfig | null {
  if (!cfg.b2Endpoint || !cfg.b2Bucket || !cfg.b2KeyId || !cfg.b2ApplicationKey) {
    return null;
  }
  return {
    endpoint: cfg.b2Endpoint,
    region: cfg.b2Region || "us-west-004",
    bucket: cfg.b2Bucket,
    accessKeyId: cfg.b2KeyId,
    secretAccessKey: cfg.b2ApplicationKey,
    forcePathStyle: true,
  };
}
