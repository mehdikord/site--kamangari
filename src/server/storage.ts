import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import {
  CopyObjectCommand,
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { env } from "./env";

/*
 * Object storage behind one small interface.
 * "s3" (default) is ArvanCloud Object Storage; "local" keeps files under storage/media for
 * development without network access. Media rows remember their disk, so both can coexist.
 */

export type Disk = "s3" | "local";

export interface StoredObject {
  body: ReadableStream<Uint8Array>;
  size?: number;
  contentType?: string;
  etag?: string;
  lastModified?: Date;
  contentRange?: string;
}

const LOCAL_ROOT = path.join(process.cwd(), "storage", "media");

export const defaultDisk = (): Disk => (env().STORAGE_DRIVER === "local" ? "local" : "s3");

let client: S3Client | undefined;

function s3() {
  if (client) return client;
  const config = env();
  client = new S3Client({
    endpoint: config.S3_ENDPOINT,
    region: config.S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY },
  });
  return client;
}

const bucket = () => env().S3_BUCKET;

/** Resolves a key inside the local root and refuses anything that escapes it. */
function localPath(key: string) {
  const resolved = path.resolve(LOCAL_ROOT, key);
  if (!resolved.startsWith(LOCAL_ROOT + path.sep)) throw new Error("Invalid storage key");
  return resolved;
}

export async function putObject(disk: Disk, key: string, body: Buffer, contentType: string) {
  if (disk === "local") {
    const target = localPath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body);
    return;
  }
  const upload = new Upload({
    client: s3(),
    params: {
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
      ACL: "private",
    },
    queueSize: 4,
    partSize: 8 * 1024 * 1024,
  });
  await upload.done();
}

export async function getObject(disk: Disk, key: string, range?: string): Promise<StoredObject | null> {
  if (disk === "local") {
    const file = localPath(key);
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return null;
    const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
    if (match && (match[1] || match[2])) {
      const start = match[1] ? Number(match[1]) : Math.max(0, info.size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
      if (start > end || start >= info.size) return null;
      return {
        body: Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream<Uint8Array>,
        size: end - start + 1,
        contentRange: `bytes ${start}-${end}/${info.size}`,
        lastModified: info.mtime,
        etag: `"${info.size.toString(16)}-${info.mtimeMs.toString(16)}"`,
      };
    }
    return {
      body: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>,
      size: info.size,
      lastModified: info.mtime,
      etag: `"${info.size.toString(16)}-${info.mtimeMs.toString(16)}"`,
    };
  }

  try {
    const result = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key, Range: range }));
    if (!result.Body) return null;
    return {
      body: result.Body.transformToWebStream() as ReadableStream<Uint8Array>,
      size: result.ContentLength,
      contentType: result.ContentType,
      etag: result.ETag,
      lastModified: result.LastModified,
      contentRange: result.ContentRange,
    };
  } catch (error) {
    if (error instanceof S3ServiceException && [404, 416].includes(error.$metadata.httpStatusCode ?? 0)) return null;
    throw error;
  }
}

export async function deleteObject(disk: Disk, key: string) {
  if (disk === "local") {
    await rm(localPath(key), { force: true });
    return;
  }
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

export async function moveObject(disk: Disk, from: string, to: string) {
  if (from === to) return;
  if (disk === "local") {
    const target = localPath(to);
    await mkdir(path.dirname(target), { recursive: true });
    await rename(localPath(from), target);
    return;
  }
  await s3().send(
    new CopyObjectCommand({
      Bucket: bucket(),
      Key: to,
      CopySource: `${bucket()}/${from.split("/").map(encodeURIComponent).join("/")}`,
      ACL: "private",
      MetadataDirective: "COPY",
    }),
  );
  await deleteObject(disk, from);
}

/** Creates the bucket as private when it is missing. Used by the setup script. */
export async function ensureBucket() {
  try {
    await s3().send(new HeadBucketCommand({ Bucket: bucket() }));
    return "exists" as const;
  } catch (error) {
    const status = error instanceof S3ServiceException ? error.$metadata.httpStatusCode : undefined;
    if (status !== 404) throw error;
  }
  await s3().send(new CreateBucketCommand({ Bucket: bucket(), ACL: "private" }));
  return "created" as const;
}
