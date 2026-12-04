import { db } from "@/server/db";
import { DEFAULT_SETTINGS } from "@/lib/settings";

/** Creates missing setting groups with their defaults; values edited in the panel are kept. */
export async function seedSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }
  console.log(`  • ${Object.keys(DEFAULT_SETTINGS).length} setting groups`);
}
