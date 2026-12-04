import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, oneOf, pageCount, param } from "@/server/list";
import { mediaUrl } from "@/lib/media";
import { ProductsView, type ProductRow } from "./products-view";

export const metadata: Metadata = { title: "محصولات" };

const STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
const STOCK = ["in", "low", "out"] as const;
const SORTS = { newest: { id: "desc" }, oldest: { id: "asc" }, name: { name: "asc" }, stock: { stock: "asc" }, sold: { soldCount: "desc" } } as const satisfies Record<string, Prisma.ProductOrderByWithRelationInput>;

export default async function ProductsPage({ searchParams }: PageProps<"/admins/products">) {
  const params = await searchParams;
  const { page, per, q, skip, take } = listParams(params, 25);
  const status = oneOf(param(params, "status"), STATUSES);
  const stock = oneOf(param(params, "stock"), STOCK);
  const category = param(params, "category");
  const brand = param(params, "brand");
  const sort = oneOf(param(params, "sort"), Object.keys(SORTS) as (keyof typeof SORTS)[]) ?? "newest";

  const where: Prisma.ProductWhereInput = {
    ...(q && { OR: [{ name: { contains: q } }, { slug: { contains: q } }, { sku: { contains: q } }] }),
    ...(status && { status }),
    ...(/^\d+$/.test(category) && { categoryId: BigInt(category) }),
    ...(/^\d+$/.test(brand) && { brandId: BigInt(brand) }),
    ...(stock === "out" && { stock: 0 }),
    ...(stock === "low" && { stock: { gt: 0, lte: 5 } }),
    ...(stock === "in" && { stock: { gt: 0 } }),
  };

  const [total, products, categories, brands, counts] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: SORTS[sort],
      skip,
      take,
      include: {
        category: { select: { name: true } },
        productType: { select: { name: true } },
        brand: { select: { name: true } },
        options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1 },
        images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1, include: { media: { select: { path: true } } } },
        _count: { select: { options: true } },
      },
    }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, name: true } }),
    db.brand.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.product.groupBy({ by: ["status"], _count: true }),
  ]);

  const rows: ProductRow[] = products.map((p) => ({
    id: Number(p.id),
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    image: p.images[0] ? mediaUrl(p.images[0].media.path) : null,
    category: p.category.name,
    type: p.productType?.name ?? null,
    brand: p.brand?.name ?? null,
    price: p.options[0]?.price ?? 0,
    comparePrice: p.options[0]?.comparePrice ?? null,
    optionCount: p._count.options,
    stock: p.stock,
    sold: p.soldCount,
    status: p.status,
    isFlash: p.isFlash,
    updatedAt: p.updatedAt.toISOString(),
  }));

  const statusCounts = Object.fromEntries(counts.map((c) => [c.status, c._count])) as Partial<Record<(typeof STATUSES)[number], number>>;

  return (
    <ProductsView
      rows={rows}
      page={page}
      pages={pageCount(total, per)}
      total={total}
      categories={categories.map((c) => ({ value: String(c.id), label: c.name }))}
      brands={brands.map((b) => ({ value: String(b.id), label: b.name }))}
      statusCounts={statusCounts}
    />
  );
}
