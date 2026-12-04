import "server-only";
import { unstable_cache } from "next/cache";
import { DEFAULT_SETTINGS, presentSettings, settingsSchemas, type SettingsKey, type SiteSettings } from "@/lib/settings";
import { TAGS } from "../cache";
import { db } from "../db";

/** Stored settings merged over the defaults; an invalid stored group falls back to its default. */
export async function readSettings(): Promise<SiteSettings> {
  const rows = await db.setting.findMany();
  const settings = structuredClone(DEFAULT_SETTINGS) as Record<SettingsKey, unknown>;
  for (const row of rows) {
    if (!(row.key in settingsSchemas)) continue;
    const key = row.key as SettingsKey;
    const parsed = settingsSchemas[key].safeParse(row.value);
    if (parsed.success) settings[key] = parsed.data;
  }
  return settings as SiteSettings;
}

const cachedSettings = unstable_cache(readSettings, ["site-settings"], { tags: [TAGS.settings] });

export const getSettings = cachedSettings;

export async function getPresentedSettings() {
  return presentSettings(await cachedSettings());
}
