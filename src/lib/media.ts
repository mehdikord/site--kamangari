// Shared by server and client: how a stored media path becomes a public URL.

/** "products/images/a b.png" → "/products/images/a%20b.png". Files are served from the site's own domain. */
export function mediaUrl(path: string | null | undefined) {
  if (!path) return "";
  return `/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export type MediaKind = "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT";

export interface MediaItem {
  id: number;
  folderId: number | null;
  type: MediaKind;
  path: string;
  url: string;
  filename: string;
  originalName: string;
  mimeType: string;
  extension: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string | null;
  title: string | null;
  createdAt: string;
}

export interface MediaFolderItem {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  path: string;
}

/** Folder slugs that would collide with the app's own routes. */
export const RESERVED_FOLDERS = ["_next", "api", "admins", "favicon.ico", "robots.txt", "sitemap.xml"];

export const ACCEPT_ATTRIBUTE = "image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,audio/mpeg,application/pdf";

export function formatBytes(bytes: number) {
  const units = ["بایت", "کیلوبایت", "مگابایت", "گیگابایت"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toLocaleString("fa-IR", { maximumFractionDigits: unit ? 1 : 0 })} ${units[unit]}`;
}
