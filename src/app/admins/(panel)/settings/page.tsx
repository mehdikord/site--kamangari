import type { Metadata } from "next";
import { readSettings } from "@/server/queries/settings";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "تنظیمات" };

export default async function SettingsPage() {
  // read straight from the database, not the storefront cache, so the editor sees the latest values
  return <SettingsView settings={await readSettings()} />;
}
