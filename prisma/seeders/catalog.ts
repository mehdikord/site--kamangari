import { db } from "@/server/db";
import { toSlug } from "@/lib/validation";
import { products } from "../seed-data/catalog";
import { categories } from "../seed-data/categories";
import { importPublicFile } from "./media";

/** Rows the storefront derives itself (category, type, brand) and that are not stored as attributes. */
const DERIVED_SPECS = 3;

/** Spec labels that become filterable select attributes; the rest are text, or yes/no when every value is. */
const SELECT_LABELS = ["طعم", "جنس"];
const YES = ["بله", "دارد", "آری"];
const NO = ["خیر", "ندارد"];

interface AttributeSeed {
  productId: bigint;
  categoryId: bigint;
  label: string;
  value: string;
  position: number;
}

/** Same rules as the migration that introduced attributes: one attribute per label, attached to the categories that use it. */
async function seedAttributes(rows: AttributeSeed[]) {
  const labels = new Map<string, { position: number; count: number; values: string[] }>();
  for (const row of rows) {
    const entry = labels.get(row.label) ?? { position: row.position, count: 0, values: [] };
    entry.position = Math.min(entry.position, row.position);
    entry.count += 1;
    entry.values.push(row.value);
    labels.set(row.label, entry);
  }
  const ordered = [...labels].sort(([a, x], [b, y]) => x.position - y.position || y.count - x.count || a.localeCompare(b, "fa"));

  const attributes = new Map<string, { id: bigint; type: "TEXT" | "SELECT" | "CHECKBOX"; options: Map<string, bigint> }>();
  for (const [index, [label, info]] of ordered.entries()) {
    const type = SELECT_LABELS.includes(label) ? "SELECT" : info.values.every((v) => YES.includes(v) || NO.includes(v)) ? "CHECKBOX" : "TEXT";
    const counts = new Map<string, number>();
    for (const value of info.values) counts.set(value, (counts.get(value) ?? 0) + 1);
    const optionValues = type === "SELECT" ? [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b, "fa")).map(([value]) => value) : [];
    const row = await db.attribute.create({
      data: {
        name: label,
        slug: toSlug(label) || `attribute-${index + 1}`,
        type,
        isFilterable: type === "SELECT",
        sortOrder: index + 1,
        options: { create: optionValues.map((value, i) => ({ value, sortOrder: i + 1 })) },
      },
      include: { options: true },
    });
    attributes.set(label, { id: row.id, type, options: new Map(row.options.map((o) => [o.value, o.id])) });
  }

  const links = new Map<string, { categoryId: bigint; attributeId: bigint; sortOrder: number }>();
  for (const row of rows) {
    const attribute = attributes.get(row.label)!;
    links.set(`${row.categoryId}:${attribute.id}`, { categoryId: row.categoryId, attributeId: attribute.id, sortOrder: ordered.findIndex(([label]) => label === row.label) + 1 });
  }
  await db.categoryAttribute.createMany({ data: [...links.values()] });

  const seen = new Set<string>();
  for (const row of rows) {
    const attribute = attributes.get(row.label)!;
    const key = `${row.productId}:${attribute.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    await db.productAttribute.create({
      data: {
        productId: row.productId,
        attributeId: attribute.id,
        valueText: attribute.type === "TEXT" ? row.value : null,
        valueBoolean: attribute.type === "CHECKBOX" ? YES.includes(row.value) : null,
        options: attribute.type === "SELECT" ? { create: [{ attributeOptionId: attribute.options.get(row.value)! }] } : undefined,
      },
    });
  }
  console.log(`  • ${attributes.size} product attributes, ${links.size} category links, ${seen.size} values`);
}

const ICONS: Record<string, string> = {
  hookah: "hookah",
  tobacco: "leaf",
  "hookah-accessories": "puzzle",
  cigarette: "cigarette",
  lighter: "flame",
  "smoking-accessories": "briefcase",
  "rolling-tobacco": "sprout",
};

const slugify = (value: string) => value.trim().replace(/\s+/g, "-").replace(/[^\p{L}\p{N}-]/gu, "").toLowerCase();

/** Imports the original catalogue once. Skipped when products exist, so panel edits are never overwritten. */
export async function seedCatalog() {
  if ((await db.product.count()) > 0) {
    console.log("  • products already exist, catalogue import skipped");
    return;
  }

  // categories and their product types
  const categoryIds = new Map<string, bigint>();
  const typeIds = new Map<string, bigint>();
  for (const [index, category] of categories.entries()) {
    const image = await importPublicFile(category.image, "products/images");
    const row = await db.category.upsert({
      where: { slug: category.slug },
      create: {
        slug: category.slug,
        name: category.name,
        description: category.blurb,
        icon: ICONS[category.slug] ?? null,
        tint: category.tint,
        ink: category.ink,
        isTobacco: category.tobacco,
        sortOrder: index,
        imageId: image.id,
        types: { create: category.types.map((name, i) => ({ name, sortOrder: i })) },
      },
      update: {},
      include: { types: true },
    });
    categoryIds.set(category.slug, row.id);
    for (const type of row.types) typeIds.set(`${category.slug}:${type.name}`, type.id);
  }
  console.log(`  • ${categories.length} categories`);

  // brands
  const brandIds = new Map<string, bigint>();
  const brandNames = [...new Set(products.map((p) => p.brand))];
  for (const [index, name] of brandNames.entries()) {
    const row = await db.brand.upsert({
      where: { name },
      create: { name, slug: slugify(name) || `brand-${index + 1}`, sortOrder: index },
      update: {},
    });
    brandIds.set(name, row.id);
  }
  console.log(`  • ${brandNames.length} brands`);

  // products, oldest first so "newest" keeps the original merchandising order
  const ordered = [...products].sort((a, b) => a.added - b.added);
  const start = Date.now() - ordered.length * 60_000;
  let images = 0;
  const attributeRows: AttributeSeed[] = [];
  for (const [index, product] of ordered.entries()) {
    const media = [];
    for (const src of product.images) {
      media.push(await importPublicFile(src, "products/images", product.name));
      images += 1;
    }
    const createdAt = new Date(start + index * 60_000);
    const created = await db.product.create({
      data: {
        name: product.name,
        slug: product.slug,
        sku: `KM-${product.id}`,
        categoryId: categoryIds.get(product.category)!,
        productTypeId: typeIds.get(`${product.category}:${product.type}`) ?? null,
        brandId: brandIds.get(product.brand) ?? null,
        summary: product.summary,
        description: product.description.map((paragraph) => `<p>${paragraph}</p>`).join(""),
        optionLabel: product.optionLabel ?? null,
        stock: product.stock,
        isFlash: product.flash,
        bulkMin: product.bulk.min,
        bulkPercent: product.bulk.percent,
        features: product.features,
        status: "PUBLISHED",
        publishedAt: createdAt,
        createdAt,
        options: {
          create: product.options.map((option, i) => ({ label: option.label, price: option.price, comparePrice: option.was ?? null, sortOrder: i })),
        },
        images: { create: media.map((m, i) => ({ mediaId: m.id, sortOrder: i })) },
      },
    });

    // specs, flavor and material become attribute values; the dedicated fields win over a spec with the same label
    const categoryId = created.categoryId;
    const own: [string, string | undefined, number][] = [["طعم", product.flavor, -2], ["جنس", product.material, -1]];
    const fixed = own.filter(([, value]) => value?.trim());
    const specs = product.specs.slice(DERIVED_SPECS).filter(([label, value]) => label.trim() && value.trim() && !fixed.some(([l]) => l === label.trim()));
    for (const [label, value, position] of fixed) attributeRows.push({ productId: created.id, categoryId, label, value: value!.trim(), position });
    specs.forEach(([label, value], i) => attributeRows.push({ productId: created.id, categoryId, label: label.trim(), value: value.trim(), position: i }));
  }
  console.log(`  • ${ordered.length} products, ${images} images`);
  await seedAttributes(attributeRows);
}
