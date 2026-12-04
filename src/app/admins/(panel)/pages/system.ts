/**
 * Pages the storefront links to by slug. Their slug is locked so links in the header, footer
 * and checkout keep working; every other page is served under /pages/{slug}.
 */
export const SYSTEM_PAGES: Record<string, { path: string; label: string }> = {
  terms: { path: "/terms", label: "قوانین و مقررات (لینک در فوتر و تسویه حساب)" },
};

export const isSystemPage = (slug: string) => Object.prototype.hasOwnProperty.call(SYSTEM_PAGES, slug);

export const pagePath = (slug: string) => isSystemPage(slug) ? SYSTEM_PAGES[slug].path : `/pages/${slug}`;
