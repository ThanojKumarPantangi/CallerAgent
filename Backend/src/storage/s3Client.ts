import { S3Client } from "@aws-sdk/client-s3";

export interface ActiveStorageConfig {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

export function createStorageClient(storage: ActiveStorageConfig): S3Client {
  return new S3Client({
    ...(storage.endpoint ? { endpoint: storage.endpoint } : {}),
    region: storage.region,
    credentials: {
      accessKeyId: storage.accessKeyId,
      secretAccessKey: storage.secretAccessKey,
    },
    forcePathStyle: storage.forcePathStyle,
  });
}
