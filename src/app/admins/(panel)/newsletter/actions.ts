"use server";

import { z } from "zod";
import { adminAction, idSchema } from "@/server/action";
import { db } from "@/server/db";

const ids = z.array(idSchema).min(1).max(200);

export const setSubscribersActive = adminAction(z.object({ ids, isActive: z.boolean() }), async ({ ids, isActive }) => {
  await db.newsletterSubscriber.updateMany({ where: { id: { in: ids } }, data: { isActive } });
  return null;
});

export const deleteSubscribers = adminAction(z.object({ ids }), async ({ ids }) => {
  await db.newsletterSubscriber.deleteMany({ where: { id: { in: ids } } });
  return null;
});
