"use server";

import { z } from "zod";
import { adminAction, idSchema } from "@/server/action";
import { db } from "@/server/db";

const ids = z.array(idSchema).min(1).max(200);

export const markInquiries = adminAction(z.object({ ids, read: z.boolean() }), async ({ ids, read }) => {
  await db.inquiry.updateMany({
    // only touch rows whose state actually changes, so the first read time is kept
    where: { id: { in: ids }, readAt: read ? null : { not: null } },
    data: { readAt: read ? new Date() : null },
  });
  return null;
});

export const archiveInquiries = adminAction(z.object({ ids, archived: z.boolean() }), async ({ ids, archived }) => {
  // archiving also counts as handling the message
  await db.inquiry.updateMany({ where: { id: { in: ids } }, data: { archived } });
  if (archived) await db.inquiry.updateMany({ where: { id: { in: ids }, readAt: null }, data: { readAt: new Date() } });
  return null;
});

export const deleteInquiries = adminAction(z.object({ ids }), async ({ ids }) => {
  await db.inquiry.deleteMany({ where: { id: { in: ids } } });
  return null;
});
