import { db } from "@/server/db";
import { getObject, type Disk } from "@/server/storage";

/*
 * Public media at /<folder>/<file>, e.g. /products/images/qalyan.webp.
 * next.config.ts rewrites file-like URLs here only when no page or public file matches.
 * Only files registered in the media table are served, so the bucket can stay private
 * and nothing else in it is reachable.
 */

interface Entry {
  disk: Disk;
  mime: string;
  expires: number;
}

const lookups = new Map<string, Entry | null>();
const LOOKUP_TTL = 60_000;

async function find(path: string) {
  const hit = lookups.get(path);
  if (hit !== undefined && (hit === null || hit.expires > Date.now())) return hit;
  const media = await db.media.findUnique({ where: { path }, select: { disk: true, mimeType: true } });
  const entry = media ? { disk: media.disk as Disk, mime: media.mimeType, expires: Date.now() + LOOKUP_TTL } : null;
  if (lookups.size > 5000) lookups.clear();
  // misses are not cached long: a file may be uploaded a moment later
  lookups.set(path, entry);
  if (!entry) setTimeout(() => lookups.delete(path), 5000).unref?.();
  return entry;
}

const notFound = () => new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

async function serve(request: Request, params: Promise<{ path: string[] }>, head: boolean) {
  const segments = (await params).path;
  if (!segments?.length || segments.some((s) => s === ".." || s === "." || s.includes("\\"))) return notFound();
  const path = segments.join("/");

  const entry = await find(path);
  if (!entry) return notFound();

  const range = request.headers.get("range") ?? undefined;
  const object = await getObject(entry.disk, path, range);
  if (!object) return range ? new Response(null, { status: 416 }) : notFound();

  if (object.etag && request.headers.get("if-none-match") === object.etag) {
    await object.body.cancel();
    return new Response(null, { status: 304, headers: { ETag: object.etag, "Cache-Control": "public, max-age=2592000" } });
  }

  const headers = new Headers({
    "Content-Type": entry.mime,
    "Cache-Control": "public, max-age=2592000, stale-while-revalidate=86400",
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    // a served file can never run script or be framed as a page
    "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
    "Cross-Origin-Resource-Policy": "same-site",
  });
  if (object.size !== undefined) headers.set("Content-Length", String(object.size));
  if (object.etag) headers.set("ETag", object.etag);
  if (object.lastModified) headers.set("Last-Modified", object.lastModified.toUTCString());
  if (object.contentRange) headers.set("Content-Range", object.contentRange);

  if (head) {
    await object.body.cancel();
    return new Response(null, { status: object.contentRange ? 206 : 200, headers });
  }
  return new Response(object.body, { status: object.contentRange ? 206 : 200, headers });
}

export async function GET(request: Request, { params }: RouteContext<"/api/files/[...path]">) {
  return serve(request, params, false);
}

export async function HEAD(request: Request, { params }: RouteContext<"/api/files/[...path]">) {
  return serve(request, params, true);
}
