import crypto from 'node:crypto';
import { Storage } from '@google-cloud/storage';
import type { AppEnv } from '../config/env.js';
import { AppError } from '../utils/http.js';

export type BucketKind = 'public_media' | 'private_docs' | 'ephemeral_reports';

export interface SignedUploadResponse {
  bucket: string;
  objectPath: string;
  uploadUrl: string;
  publicUrl: string | null;
  expiresInSeconds: number;
}

export interface StorageService {
  createSignedUploadUrl(params: {
    bucketKind: BucketKind;
    folder: string;
    fileName: string;
    contentType: string;
    maxBytes?: number;
  }): Promise<SignedUploadResponse>;
  createSignedDownloadUrl(bucketKind: BucketKind, objectPath: string, ttlSeconds?: number): Promise<string>;
  deleteObject(bucketKind: BucketKind, objectPath: string): Promise<void>;
}

const ALLOWED_MIME_BY_BUCKET: Record<BucketKind, Set<string>> = {
  public_media: new Set(['image/jpeg', 'image/png', 'image/webp']),
  private_docs: new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ephemeral_reports: new Set(['application/pdf']),
};

export function createGcsStorageService(env: AppEnv): StorageService {
  const storage = new Storage();

  const resolveBucketName = (kind: BucketKind): string => {
    if (kind === 'public_media') return env.GCS_PUBLIC_MEDIA_BUCKET;
    if (kind === 'private_docs') return env.GCS_PRIVATE_DOCS_BUCKET;
    return env.GCS_EPHEMERAL_REPORTS_BUCKET;
  };

  return {
    async createSignedUploadUrl({ bucketKind, folder, fileName, contentType }) {
      const allowed = ALLOWED_MIME_BY_BUCKET[bucketKind];
      if (!allowed.has(contentType)) {
        throw new AppError(400, 'UNSUPPORTED_MEDIA_TYPE', `Content-Type ${contentType} is not allowed for ${bucketKind}`);
      }
      if (/\.(html?|js|mjs|cjs|svg|php|exe|sh)$/i.test(fileName)) {
        throw new AppError(400, 'FORBIDDEN_FILE_EXTENSION', 'Executable or script file extensions are blocked.');
      }

      const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '');
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
      const uniquePrefix = crypto.randomUUID();
      const objectPath = `${safeFolder}/${uniquePrefix}_${safeName}`;
      const bucketName = resolveBucketName(bucketKind);
      const expiresInSeconds = 600;

      const [uploadUrl] = await storage
        .bucket(bucketName)
        .file(objectPath)
        .getSignedUrl({
          version: 'v4',
          action: 'write',
          expires: Date.now() + expiresInSeconds * 1000,
          contentType,
        });

      const publicUrl =
        bucketKind === 'public_media'
          ? `https://storage.googleapis.com/${bucketName}/${objectPath}`
          : null;

      return { bucket: bucketName, objectPath, uploadUrl, publicUrl, expiresInSeconds };
    },

    async createSignedDownloadUrl(bucketKind: BucketKind, objectPath: string, ttlSeconds = 300) {
      const bucketName = resolveBucketName(bucketKind);
      const [downloadUrl] = await storage
        .bucket(bucketName)
        .file(objectPath)
        .getSignedUrl({
          version: 'v4',
          action: 'read',
          expires: Date.now() + ttlSeconds * 1000,
        });
      return downloadUrl;
    },

    async deleteObject(bucketKind: BucketKind, objectPath: string) {
      const bucketName = resolveBucketName(bucketKind);
      await storage.bucket(bucketName).file(objectPath).delete({ ignoreNotFound: true });
    },
  };
}
