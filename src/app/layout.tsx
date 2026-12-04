import type { Metadata, Viewport } from "next";
import { env } from "@/server/env";
import "./globals.css";

export function generateMetadata(): Metadata {
  // absolute URLs for canonical links and social images
  return { metadataBase: new URL(env().APP_URL) };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

/** Shared document shell. The storefront and the admin panel each add their own chrome. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
