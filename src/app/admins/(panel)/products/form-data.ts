import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { loadAttributeDefs } from "@/server/services/attributes";
import { toMediaItem } from "@/server/services/media";
import type { AttributeDraft } from "@/components/admin/attribute-field";
import type { CategoryOption, ProductFormValues } from "./product-form";

export async function productFormOptions() {
  const [categories, brands, attributes] = await Promise.all([
    db.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: { types: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }, attributes: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { attributeId: true } } },
    }),
    db.brand.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    loadAttributeDefs(),
  ]);
  return {
    categories: categories.map((c): CategoryOption => ({
      id: Number(c.id),
      name: c.name,
      types: c.types.map((t) => ({ id: Number(t.id), name: t.name })),
      attributeIds: c.attributes.map((a) => Number(a.attributeId)),
    })),
    brands: brands.map((b) => ({ id: Number(b.id), name: b.name })),
    attributes,
  };
}

const str = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value));

export async function productFormValues(id: bigint): Promise<ProductFormValues | null> {
  const p = await db.product.findUnique({
    where: { id },
    include: {
      options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      attributes: { include: { options: { select: { attributeOptionId: true } } } },
      images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { media: true } },
    },
  });
  if (!p) return null;
  return {
    id: Number(p.id),
    name: p.name,
    slug: p.slug,
    sku: p.sku ?? "",
    categoryId: String(p.categoryId),
    productTypeId: p.productTypeId ? String(p.productTypeId) : "",
    brandId: p.brandId ? String(p.brandId) : "",
    summary: p.summary ?? "",
    description: p.description ?? "",
    optionLabel: p.optionLabel ?? "",
    options: p.options.map((o) => ({ key: String(o.id), id: Number(o.id), label: o.label, price: String(o.price), comparePrice: str(o.comparePrice), sku: o.sku ?? "" })),
    stock: String(p.stock),
    isFlash: p.isFlash,
    flashEndsAt: p.flashEndsAt?.toISOString() ?? null,
    bulkMin: str(p.bulkMin),
    bulkPercent: str(p.bulkPercent),
    features: Array.isArray(p.features) ? p.features.filter((f): f is string => typeof f === "string") : [],
    attributes: Object.fromEntries(
      p.attributes.map((a): [string, AttributeDraft] => [
        String(a.attributeId),
        {
          text: a.valueText ?? (a.valueNumber !== null ? String(Number(a.valueNumber)) : ""),
          optionIds: a.options.map((o) => Number(o.attributeOptionId)),
          bool: a.valueBoolean,
        },
      ]),
    ),
    images: p.images.map((i) => toMediaItem(i.media)),
    status: p.status,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    metaTitle: p.metaTitle ?? "",
    metaDescription: p.metaDescription ?? "",
  };
}

/** Defaults for a new product (built on the server: functions of a client module cannot be called here). */
export const emptyProduct = (): ProductFormValues => ({
  name: "",
  slug: "",
  sku: "",
  categoryId: "",
  productTypeId: "",
  brandId: "",
  summary: "",
  description: "",
  optionLabel: "",
  options: [{ key: randomUUID(), id: null, label: "استاندارد", price: "", comparePrice: "", sku: "" }],
  stock: "0",
  isFlash: false,
  flashEndsAt: null,
  bulkMin: "",
  bulkPercent: "",
  features: [],
  attributes: {},
  images: [],
  status: "DRAFT",
  publishedAt: null,
  metaTitle: "",
  metaDescription: "",
});
