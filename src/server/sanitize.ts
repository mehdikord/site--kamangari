import "server-only";
import sanitizeHtml from "sanitize-html";

const TEXT_ALIGN = [/^(right|left|center|justify)$/];
const COLOR = [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i];
const ANCHOR_ID = /^[a-z][a-z0-9_-]{0,63}$/i;
const VIDEO_HOSTS = ["www.youtube-nocookie.com", "www.youtube.com", "www.aparat.com"];

/**
 * Allow-list sanitiser for HTML from the rich editor. Everything not listed is dropped,
 * links get safe rel values and embeds are limited to known video hosts.
 */
export function sanitizeRichText(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "mark", "span", "sub", "sup",
      "a", "ul", "ol", "li", "blockquote", "code", "pre",
      "img", "figure", "figcaption", "video", "source",
      "table", "colgroup", "col", "thead", "tbody", "tfoot", "tr", "th", "td",
      "div", "iframe",
    ],
    allowedAttributes: {
      "*": ["style"],
      h2: ["id", "style"],
      h3: ["id", "style"],
      h4: ["id", "style"],
      a: ["href", "target", "rel", "title"],
      img: ["src", "alt", "title", "width", "height", "loading", "data-media-id"],
      video: ["src", "controls", "poster", "width", "height", "preload", "playsinline"],
      source: ["src", "type"],
      th: ["colspan", "rowspan", "colwidth", "style"],
      td: ["colspan", "rowspan", "colwidth", "style"],
      col: ["span", "style"],
      ol: ["start", "type"],
      code: ["class"],
      pre: ["class"],
      div: ["data-youtube-video", "class"],
      iframe: ["src", "width", "height", "allowfullscreen", "frameborder", "allow", "title"],
    },
    allowedClasses: { code: [/^language-[\w-]+$/], pre: [/^language-[\w-]+$/], div: ["video-embed"] },
    allowedStyles: {
      "*": { "text-align": TEXT_ALIGN, color: COLOR, "background-color": COLOR },
      col: { width: [/^\d+(px|%)$/], "min-width": [/^\d+(px|%)$/] },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"], video: ["https"], source: ["https"], iframe: ["https"] },
    allowProtocolRelative: false,
    allowedIframeHostnames: VIDEO_HOSTS,
    disallowedTagsMode: "discard",
    nonTextTags: ["style", "script", "textarea", "option", "noscript"],
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const external = /^https?:\/\//i.test(href);
        const next: Record<string, string> = { href };
        if (attribs.title) next.title = attribs.title;
        if (external || attribs.target === "_blank") {
          next.target = "_blank";
          next.rel = "noopener noreferrer nofollow";
        }
        return { tagName, attribs: next };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
    },
    exclusiveFilter: (frame) => {
      // ids are for in-page anchors only; anything odd is removed rather than trusted
      if (frame.attribs.id && !ANCHOR_ID.test(frame.attribs.id)) delete frame.attribs.id;
      return false;
    },
  }).trim();
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x27": "'", nbsp: " " };

/**
 * For plain text fields that must never carry markup. Returns raw text (React escapes it on output),
 * so "Tom & Jerry" stays "Tom & Jerry" instead of being saved as "Tom &amp; Jerry".
 */
export const stripTags = (value: string) =>
  sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
    .replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (_, name: string) => ENTITIES[name])
    .trim();

/** True when the HTML has no visible text and no media. */
export function isBlankHtml(html: string | null | undefined) {
  if (!html) return true;
  if (/<(img|video|iframe|table|hr)\b/i.test(html)) return false;
  return stripTags(html).replace(/&nbsp;|\s/g, "") === "";
}
