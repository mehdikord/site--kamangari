"use server";

import { z } from "zod";
import { adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { optionalText, requiredText, slugField, sortOrder } from "@/lib/validation";

const schema = z.object({
  id: idSchema.optional(),
  name: requiredText("نام دسته", 100),
  slug: slugField(),
  description: optionalText("توضیحات", 255),
  sortOrder,
});

export const savePostCategory = adminAction(schema, async ({ id, ...data }) => {
  const category = id ? await db.postCategory.update({ where: { id }, data }) : await db.postCategory.create({ data });
  expire(TAGS.blog);
  return Number(category.id);
});

export const deletePostCategory = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  // posts stay and simply lose their category (FK: SET NULL)
  await db.postCategory.delete({ where: { id } });
  expire(TAGS.blog);
  return null;
});
