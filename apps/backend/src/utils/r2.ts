import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { db } from './db';
import { decryptSecret } from './crypto';

export interface R2Config {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl?: string | null;
}

export function getDefaultR2Config(): R2Config {
  const endpoint = process.env.R2_ENDPOINT?.trim() || '';
  const bucket = process.env.R2_BUCKET?.trim() || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const publicBaseUrl =
    process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/$/, '') ||
    process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, '') ||
    '';

  return {
    endpoint,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
  };
}

export async function resolveUserR2Config(
  userId: string,
): Promise<{ config: R2Config; isCustom: boolean }> {
  const custom = await db.userR2Config.findUnique({
    where: { userId },
  });

  if (custom && custom.enabled) {
    return {
      isCustom: true,
      config: {
        endpoint: custom.endpoint.trim().replace(/\/$/, ''),
        bucket: custom.bucket.trim(),
        accessKeyId: decryptSecret(custom.accessKeyId),
        secretAccessKey: decryptSecret(custom.secretAccessKey),
        publicBaseUrl: custom.publicBaseUrl?.trim().replace(/\/$/, '') || '',
      },
    };
  }

  return {
    isCustom: false,
    config: getDefaultR2Config(),
  };
}

export function getR2Client(config?: R2Config): S3Client {
  const resolved = config ?? getDefaultR2Config();
  const endpoint = resolved.endpoint.trim();
  const accessKeyId = resolved.accessKeyId.trim();
  const secretAccessKey = resolved.secretAccessKey.trim();

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY are required',
    );
  }

  return new S3Client({
    region: 'auto',
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });
}

export async function verifyR2Connection(config: R2Config): Promise<void> {
  const client = getR2Client(config);
  const bucket = config.bucket.trim();
  if (!bucket) {
    throw new Error('R2 bucket name is required');
  }
  await client.send(new HeadBucketCommand({ Bucket: bucket }));
}

function publicBase(config?: R2Config): string {
  if (config) {
    return config.publicBaseUrl?.trim().replace(/\/$/, '') || '';
  }
  return (
    process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/$/, '') ||
    process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, '') ||
    ''
  );
}

function resolveBucket(config?: R2Config): string {
  const bucket = config ? config.bucket.trim() : process.env.R2_BUCKET?.trim();
  if (!bucket) throw new Error('R2_BUCKET is required');
  return bucket;
}

export function sanitizeFileName(name: string): string {
  const base = name.replace(/^.*[/\\]/, '').replace(/\0/g, '');
  const cleaned = base.replace(/[^\w.\-()+ ]+/g, '_').slice(0, 200);
  return cleaned || 'file';
}

export function buildObjectKey(
  userId: string,
  folderId: string | number,
  fileName: string,
): string {
  const safe = sanitizeFileName(fileName);
  return `${userId}/${folderId}/${randomUUID()}-${safe}`;
}

export async function presignPut(
  objectKey: string,
  contentType: string,
  config?: R2Config,
): Promise<string> {
  const bucket = resolveBucket(config);
  const client = getR2Client(config);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    ContentType: contentType,
  });
  return getSignedUrl(client, command, { expiresIn: 300 });
}

/** Value stored in DB: public URL when `publicBaseUrl` is set, else object key. */
export function storageUrlForKey(objectKey: string, config?: R2Config): string {
  const base = publicBase(config);
  if (base) return `${base}/${objectKey}`;
  return objectKey;
}

/** Browser URL for a DB value (full URL or key + public base). */
export function resolvePublicFileUrl(
  stored: string,
  config?: R2Config,
): string {
  const s = stored.trim();
  if (/^https?:\/\//i.test(s)) return s;
  const base = publicBase(config);
  if (base) return `${base}/${s}`;
  return '';
}

export function objectKeyPrefix(
  userId: string,
  folderId: string | number,
): string {
  return `${userId}/${folderId}/`;
}

export function extractObjectKey(storedUrl: string, config?: R2Config): string {
  const base = publicBase(config);
  if (base && storedUrl.startsWith(base)) {
    return storedUrl.slice(base.length).replace(/^\//, '');
  }
  if (/^https?:\/\//i.test(storedUrl)) {
    try {
      const url = new URL(storedUrl);
      return decodeURIComponent(url.pathname.replace(/^\//, ''));
    } catch {
      return storedUrl;
    }
  }
  return storedUrl;
}

export async function presignGet(
  objectKey: string,
  fileName: string,
  config?: R2Config,
): Promise<string> {
  const bucket = resolveBucket(config);
  const client = getR2Client(config);
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    ResponseContentDisposition: `attachment; filename="${sanitizeFileName(fileName)}"`,
  });
  return getSignedUrl(client, command, { expiresIn: 300 });
}

export async function deleteObject(
  objectKey: string,
  config?: R2Config,
): Promise<void> {
  const bucket = resolveBucket(config);
  const client = getR2Client(config);
  const command = new DeleteObjectCommand({
    Bucket: bucket,
    Key: objectKey,
  });
  await client.send(command);
}

export async function uploadObject(
  objectKey: string,
  body: Buffer,
  contentType: string,
  config?: R2Config,
): Promise<void> {
  const bucket = resolveBucket(config);
  const client = getR2Client(config);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    Body: body,
    ContentType: contentType,
  });
  await client.send(command);
}
