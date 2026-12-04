import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { ATTRIBUTE_TYPES, type AttributeType } from "@/lib/attributes";
import { db } from "@/server/db";
import { oneOf, param } from "@/server/list";
import { AttributesView, type AttributeRow } from "./attributes-view";

export const metadata: Metadata = { title: "ویژگی‌های محصول" };

export default async function AttributesPage({ searchParams }: PageProps<"/admins/attributes">) {
  const params = await searchParams;
  const q = param(params, "q").trim().slice(0, 100);
  const type = oneOf(param(params, "type"), ATTRIBUTE_TYPES);
  const where: Prisma.AttributeWhereInput = {
    ...(q && { OR: [{ name: { contains: q } }, { slug: { contains: q } }, { description: { contains: q } }, { options: { some: { value: { contains: q } } } }] }),
    ...(type && { type }),
  };

  // attributes are a short list: no paging
  const [attributes, categories, optionUsage] = await Promise.all([
    db.attribute.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
        categories: { include: { category: { select: { id: true, name: true } } }, orderBy: { category: { sortOrder: "asc" } } },
        _count: { select: { values: true } },
      },
    }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, name: true } }),
    db.productAttributeOption.groupBy({ by: ["attributeOptionId"], _count: { _all: true } }),
  ]);
  const usage = new Map(optionUsage.map((u) => [u.attributeOptionId, u._count._all]));

  const rows: AttributeRow[] = attributes.map((a) => ({
    id: Number(a.id),
    name: a.name,
    slug: a.slug,
    description: a.description ?? "",
    type: a.type as AttributeType,
    unit: a.unit ?? "",
    isMultiple: a.isMultiple,
    isRequired: a.isRequired,
    isFilterable: a.isFilterable,
    sortOrder: a.sortOrder,
    options: a.options.map((o) => ({ id: Number(o.id), value: o.value, products: usage.get(o.id) ?? 0 })),
    categories: a.categories.map((c) => ({ id: Number(c.category.id), name: c.category.name })),
    products: a._count.values,
  }));

  return <AttributesView rows={rows} categories={categories.map((c) => ({ id: Number(c.id), name: c.name }))} filtered={!!(q || type)} />;
}
