import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { param } from "@/server/list";
import { toMediaItem } from "@/server/services/media";
import { CategoriesView, type CategoryAttributeOption, type CategoryRow } from "./categories-view";

export const metadata: Metadata = { title: "دسته‌بندی‌ها" };

export default async function CategoriesPage({ searchParams }: PageProps<"/admins/categories">) {
  const q = param(await searchParams, "q").trim().slice(0, 100);
  const where: Prisma.CategoryWhereInput = q ? { OR: [{ name: { contains: q } }, { slug: { contains: q } }, { types: { some: { name: { contains: q } } } }] } : {};

  // categories are few: no paging, the whole tree fits on one screen
  const [categories, attributes, valueCounts] = await Promise.all([
    db.category.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        image: true,
        types: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { _count: { select: { products: true } } } },
        attributes: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { attributeId: true } },
        _count: { select: { products: true } },
      },
    }),
    db.attribute.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, name: true, description: true, type: true, unit: true, isMultiple: true } }),
    // how many products of each category have a value for each attribute (warns before detaching)
    db.$queryRaw<{ categoryId: bigint; attributeId: bigint; total: bigint }[]>`
      SELECT p.category_id AS categoryId, pa.attribute_id AS attributeId, COUNT(*) AS total
      FROM product_attributes pa JOIN products p ON p.id = pa.product_id
      GROUP BY p.category_id, pa.attribute_id`,
  ]);
  const values = new Map(valueCounts.map((v) => [`${v.categoryId}:${v.attributeId}`, Number(v.total)]));

  const rows: CategoryRow[] = categories.map((c) => ({
    id: Number(c.id),
    name: c.name,
    slug: c.slug,
    description: c.description ?? "",
    icon: c.icon ?? "",
    tint: c.tint,
    ink: c.ink,
    isTobacco: c.isTobacco,
    isActive: c.isActive,
    sortOrder: c.sortOrder,
    metaTitle: c.metaTitle ?? "",
    metaDescription: c.metaDescription ?? "",
    image: c.image ? toMediaItem(c.image) : null,
    products: c._count.products,
    types: c.types.map((t) => ({ id: Number(t.id), name: t.name, products: t._count.products })),
    attributes: c.attributes.map((a) => ({ id: Number(a.attributeId), values: values.get(`${c.id}:${a.attributeId}`) ?? 0 })),
  }));

  const attributeOptions: CategoryAttributeOption[] = attributes.map((a) => ({ id: Number(a.id), name: a.name, description: a.description ?? "", type: a.type, unit: a.unit ?? "", isMultiple: a.isMultiple }));

  return <CategoriesView rows={rows} attributes={attributeOptions} />;
}
