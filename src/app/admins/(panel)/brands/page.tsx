import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, pageCount } from "@/server/list";
import { toMediaItem } from "@/server/services/media";
import { BrandsView, type BrandRow } from "./brands-view";

export const metadata: Metadata = { title: "برندها" };

export default async function BrandsPage({ searchParams }: PageProps<"/admins/brands">) {
  const { page, per, q, skip, take } = listParams(await searchParams, 25);
  const where: Prisma.BrandWhereInput = q ? { OR: [{ name: { contains: q } }, { slug: { contains: q } }] } : {};

  const [total, brands] = await Promise.all([
    db.brand.count({ where }),
    db.brand.findMany({ where, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], skip, take, include: { logo: true, _count: { select: { products: true } } } }),
  ]);

  const rows: BrandRow[] = brands.map((b) => ({
    id: Number(b.id),
    name: b.name,
    slug: b.slug,
    description: b.description ?? "",
    isActive: b.isActive,
    sortOrder: b.sortOrder,
    logo: b.logo ? toMediaItem(b.logo) : null,
    products: b._count.products,
  }));

  return <BrandsView rows={rows} page={page} pages={pageCount(total, per)} total={total} />;
}
