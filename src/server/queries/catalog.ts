import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { Category, FilterAttribute, Product, ProductCard } from "@/data/types";
import { formatBooleanValue, formatNumberValue } from "@/lib/attributes";
import { mediaUrl } from "@/lib/media";

/** Shown wherever a product or category has no picture yet. */
export const PLACEHOLDER_IMAGE = "/images/placeholder.webp";
import { TAGS } from "../cache";
import { db } from "../db";

async function loadCategories(): Promise<Category[]> {
  const rows = await db.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { image: { select: { path: true } }, types: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { name: true } } },
  });
  return rows.map((c) => ({
    id: Number(c.id),
    slug: c.slug,
    name: c.name,
    blurb: c.description ?? "",
    image: c.image ? mediaUrl(c.image.path) : PLACEHOLDER_IMAGE,
    icon: c.icon ?? "grid",
    tint: c.tint,
    ink: c.ink,
    tobacco: c.isTobacco,
    types: c.types.map((t) => t.name),
    metaTitle: c.metaTitle,
    metaDescription: c.metaDescription,
  }));
}

/** Attributes offered as shop filters, in panel order. */
async function loadFilterAttributes(): Promise<FilterAttribute[]> {
  const rows = await db.attribute.findMany({ where: { isFilterable: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { slug: true, name: true } });
  return rows.map((a) => ({ slug: a.slug, name: a.name }));
}

async function loadProducts(): Promise<Product[]> {
  // attributes and the order each category shows them in
  const [attributes, links] = await Promise.all([
    db.attribute.findMany({ select: { id: true, name: true, slug: true, type: true, unit: true, isFilterable: true } }),
    db.categoryAttribute.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { categoryId: true, attributeId: true } }),
  ]);
  const attributeById = new Map(attributes.map((a) => [a.id, a]));
  const attributesOf = new Map<bigint, bigint[]>();
  for (const link of links) attributesOf.set(link.categoryId, [...(attributesOf.get(link.categoryId) ?? []), link.attributeId]);

  const rows = await db.product.findMany({
    where: { status: "PUBLISHED", category: { isActive: true }, OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }] },
    orderBy: { id: "asc" },
    include: {
      category: { select: { slug: true, name: true } },
      productType: { select: { name: true } },
      brand: { select: { name: true, isActive: true } },
      options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { media: { select: { path: true } } } },
      attributes: { include: { options: { include: { option: { select: { value: true, sortOrder: true } } } } } },
    },
  });

  return rows
    .filter((p) => p.options.length > 0)
    .map((p): Product => {
      const type = p.productType?.name ?? "";
      const brand = p.brand?.name ?? "";
      const derived: [string, string][] = [["دسته‌بندی", p.category.name]];
      if (type) derived.push(["نوع", type]);
      if (brand) derived.push(["برند", brand]);
      const features = Array.isArray(p.features) ? p.features.filter((f): f is string => typeof f === "string") : [];

      // spec rows and filter values, following the category's attribute order; values of detached attributes are ignored
      const valueOf = new Map(p.attributes.map((v) => [v.attributeId, v]));
      const specs: [string, string][] = [];
      const attrs: Record<string, string[]> = {};
      for (const attributeId of attributesOf.get(p.categoryId) ?? []) {
        const attribute = attributeById.get(attributeId);
        const value = valueOf.get(attributeId);
        if (!attribute || !value) continue;
        let texts: string[] = [];
        if (attribute.type === "TEXT" && value.valueText) texts = [value.valueText];
        if (attribute.type === "NUMBER" && value.valueNumber !== null) texts = [formatNumberValue(Number(value.valueNumber), attribute.unit)];
        if (attribute.type === "CHECKBOX" && value.valueBoolean !== null) texts = [formatBooleanValue(value.valueBoolean)];
        if (attribute.type === "SELECT") texts = value.options.map((o) => o.option).sort((a, b) => a.sortOrder - b.sortOrder).map((o) => o.value);
        if (!texts.length) continue;
        specs.push([attribute.name, texts.join("، ")]);
        if (attribute.isFilterable) attrs[attribute.slug] = texts;
      }

      return {
        id: Number(p.id),
        slug: p.slug,
        name: p.name,
        category: p.category.slug,
        type,
        brand,
        images: p.images.length ? p.images.map((i) => mediaUrl(i.media.path)) : [PLACEHOLDER_IMAGE],
        optionLabel: p.optionLabel ?? undefined,
        options: p.options.map((o) => ({ id: String(o.id), label: o.label, price: o.price, was: o.comparePrice && o.comparePrice > o.price ? o.comparePrice : undefined })),
        stock: p.stock,
        sold: p.soldCount,
        added: (p.publishedAt ?? p.createdAt).getTime(),
        rating: Number(p.rating),
        reviewsCount: p.reviewsCount,
        flash: p.isFlash && (!p.flashEndsAt || p.flashEndsAt.getTime() > Date.now()),
        bulk: p.bulkMin && p.bulkPercent ? { min: p.bulkMin, percent: p.bulkPercent } : null,
        attrs,
        summary: p.summary ?? "",
        description: p.description ?? "",
        features,
        specs: [...derived, ...specs],
        metaTitle: p.metaTitle,
        metaDescription: p.metaDescription,
      };
    });
}

const cachedCategories = unstable_cache(loadCategories, ["storefront-categories"], { tags: [TAGS.catalog] });
const cachedFilterAttributes = unstable_cache(loadFilterAttributes, ["storefront-filter-attributes"], { tags: [TAGS.catalog] });
// scheduled publishing and flash-sale end times are picked up within five minutes
const cachedProducts = unstable_cache(loadProducts, ["storefront-products"], { tags: [TAGS.catalog], revalidate: 300 });

export const getCategories = cache(() => cachedCategories());
export const getProducts = cache(() => cachedProducts());
export const getFilterAttributes = cache(() => cachedFilterAttributes());

export const getCategoryMap = cache(async () => new Map((await getCategories()).map((c) => [c.slug, c])));

export async function getProductBySlug(slug: string) {
  return (await getProducts()).find((p) => p.slug === slug);
}

export function toCard(product: Product): ProductCard {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { description, specs, features, metaTitle, metaDescription, ...card } = product;
  return card;
}

/** Cards for the given ids, in the same order; unknown or unpublished ids are skipped. */
export async function getCardsByIds(ids: number[]) {
  const byId = new Map((await getProducts()).map((p) => [p.id, p]));
  return ids.flatMap((id) => {
    const product = byId.get(id);
    return product ? [toCard(product)] : [];
  });
}
