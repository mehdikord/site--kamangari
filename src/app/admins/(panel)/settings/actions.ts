"use server";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { settingsSchemas } from "@/lib/settings";
import { ActionError, adminAction } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";

const schema = z.discriminatedUnion("key", [
  z.object({ key: z.literal("general"), value: settingsSchemas.general }),
  z.object({ key: z.literal("contact"), value: settingsSchemas.contact }),
  z.object({ key: z.literal("messengers"), value: settingsSchemas.messengers }),
  z.object({ key: z.literal("commerce"), value: settingsSchemas.commerce }),
  z.object({ key: z.literal("seo"), value: settingsSchemas.seo }),
]);

export const saveSettings = adminAction(schema, async ({ key, value }) => {
  if (key === "messengers") {
    const ids = value.map((m) => m.id);
    if (new Set(ids).size !== ids.length) throw new ActionError("هر پیام‌رسان فقط یک بار می‌تواند ثبت شود.");
  }
  const json = value as Prisma.InputJsonValue;
  await db.setting.upsert({ where: { key }, create: { key, value: json }, update: { value: json } });
  expire(TAGS.settings);
  return null;
});
