import type { MetadataRoute } from "next";
import { getSettings } from "@/server/queries/settings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { seo } = await getSettings();
  if (seo.noIndex) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admins", "/api/", "/cart", "/checkout", "/payment", "/invoice", "/account", "/users", "/login"] } };
}
