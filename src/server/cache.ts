import "server-only";
import { revalidateTag, updateTag } from "next/cache";

/** Cache tags for storefront data. Admin mutations expire the matching tag. */
export const TAGS = {
  settings: "settings",
  catalog: "catalog",
  content: "content",
  commerce: "commerce",
  blog: "blog",
  reviews: "reviews",
  locations: "locations",
} as const;

export type CacheTag = (typeof TAGS)[keyof typeof TAGS];

/** From a Server Action: the editor sees the change on the next request (read-your-writes). */
export function expire(...tags: CacheTag[]) {
  for (const tag of tags) updateTag(tag);
}

/** From a Route Handler, where updateTag is not available. */
export function expireFromRoute(...tags: CacheTag[]) {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}
