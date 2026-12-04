// Shop filtering, sorting and search over the published catalogue. Pure: the caller passes the data in.
import type { Category, CategorySlug, FilterAttribute, ProductCard } from "@/data/types";
import { digitsOnly, normalizeSearch } from "./format";
import { basePrice, byNewest, byPopular, productDiscount } from "./product";

type Product = ProductCard;

export const SORTS = {
  popular: "پرطرفدارترین",
  newest: "جدیدترین",
  cheapest: "ارزان‌ترین",
  priciest: "گران‌ترین",
  discount: "بیشترین تخفیف",
  rating: "بالاترین امتیاز",
  name: "نام، الفبایی",
} as const;

export type SortKey = keyof typeof SORTS;
export const PAGE_SIZES = [12, 24, 48];

export interface ShopQuery {
  q: string;
  cat: CategorySlug[];
  type: string[];
  brand: string[];
  /** Attribute filters: slug → chosen values */
  attrs: Record<string, string[]>;
  min: number;
  max: number;
  sale: boolean;
  flash: boolean;
  stock: boolean;
  rating: number;
  sort: SortKey;
  page: number;
  per: number;
  view: "grid" | "list";
}

export const EMPTY_QUERY: ShopQuery = {
  q: "", cat: [], type: [], brand: [], attrs: {},
  min: 0, max: 0, sale: false, flash: false, stock: false, rating: 0,
  sort: "popular", page: 1, per: 12, view: "grid",
};

type RawParams = Record<string, string | string[] | undefined>;

export function parseQuery(params: RawParams, categories: Pick<Category, "slug">[], filters: Pick<FilterAttribute, "slug">[] = []): ShopQuery {
  const all = (key: string) => {
    const value = params[key];
    return value === undefined ? [] : Array.isArray(value) ? value : [value];
  };
  const one = (key: string) => all(key)[0] ?? "";
  const int = (key: string) => Number(digitsOnly(one(key)).slice(0, 12)) || 0;
  const sort = one("sort");
  const per = int("per");
  return {
    q: one("q").slice(0, 80),
    cat: all("cat").filter((value): value is CategorySlug => categories.some((c) => c.slug === value)),
    type: all("type"),
    brand: all("brand"),
    attrs: Object.fromEntries(filters.map((f): [string, string[]] => [f.slug, all(f.slug).map((v) => v.slice(0, 100)).slice(0, 30)]).filter(([, values]) => values.length)),
    min: int("min"),
    max: int("max"),
    sale: one("sale") === "1",
    flash: one("flash") === "1",
    stock: one("stock") === "1",
    rating: Math.min(Number(one("rating")) || 0, 5),
    sort: Object.hasOwn(SORTS, sort) ? (sort as SortKey) : "popular",
    page: Math.max(1, int("page")),
    per: PAGE_SIZES.includes(per) ? per : 12,
    view: one("view") === "list" ? "list" : "grid",
  };
}

export function shopHref(query: Partial<ShopQuery>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === "attrs") {
      for (const [slug, values] of Object.entries(value as ShopQuery["attrs"])) values.forEach((v) => params.append(slug, v));
      continue;
    }
    if (value === EMPTY_QUERY[key as keyof ShopQuery]) continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else if (typeof value === "boolean") {
      if (value) params.set(key, "1");
    } else if (value !== undefined) params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `/shop?${search}` : "/shop";
}

// keyed by the product object, so a fresh catalogue after an edit is indexed again
const haystacks = new WeakMap<Product, string>();

function matchesSearch(product: Product, words: string[], categoryNames: Map<string, string>) {
  if (!words.length) return true;
  let text = haystacks.get(product);
  if (text === undefined) {
    text = normalizeSearch([product.name, product.brand, product.type, ...Object.values(product.attrs ?? {}).flat(), product.slug, categoryNames.get(product.category)].filter(Boolean).join(" "));
    haystacks.set(product, text);
  }
  return words.every((word) => text.includes(word));
}

const namesOf = (categories: Pick<Category, "slug" | "name">[]) => new Map(categories.map((c) => [c.slug, c.name]));

export function searchProducts<T extends Product>(term: string, products: T[], categories: Pick<Category, "slug" | "name">[]) {
  const words = normalizeSearch(term).split(" ").filter(Boolean);
  const names = namesOf(categories);
  return words.length ? products.filter((p) => matchesSearch(p, words, names)).sort(byPopular) : [];
}

const SORTERS: Record<SortKey, (a: Product, b: Product) => number> = {
  popular: byPopular,
  newest: byNewest,
  cheapest: (a, b) => basePrice(a) - basePrice(b),
  priciest: (a, b) => basePrice(b) - basePrice(a),
  discount: (a, b) => productDiscount(b) - productDiscount(a) || byPopular(a, b),
  rating: (a, b) => b.rating - a.rating || byPopular(a, b),
  name: (a, b) => a.name.localeCompare(b.name, "fa"),
};

export interface Facet {
  value: string;
  label: string;
  count: number;
}

export interface AttributeFacet {
  slug: string;
  name: string;
  items: Facet[];
}

export function queryProducts<T extends Product>(query: ShopQuery, products: T[], categories: Pick<Category, "slug" | "name">[], filters: FilterAttribute[] = []) {
  const words = normalizeSearch(query.q).split(" ").filter(Boolean);
  const names = namesOf(categories);
  // facet counts follow search and category, so a choice never empties its own list
  const searched = products.filter((p) => matchesSearch(p, words, names));
  const scoped = query.cat.length ? searched.filter((p) => query.cat.includes(p.category)) : searched;
  const matched = scoped.filter(
    (p) =>
      (!query.type.length || query.type.includes(p.type)) &&
      (!query.brand.length || query.brand.includes(p.brand)) &&
      Object.entries(query.attrs).every(([slug, chosen]) => !chosen.length || (p.attrs?.[slug] ?? []).some((v) => chosen.includes(v))) &&
      (!query.min || basePrice(p) >= query.min) &&
      (!query.max || basePrice(p) <= query.max) &&
      (!query.sale || productDiscount(p) > 0) &&
      (!query.flash || p.flash) &&
      (!query.stock || p.stock > 0) &&
      (!query.rating || p.rating >= query.rating),
  );
  const sorter = SORTERS[query.sort];
  matched.sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || sorter(a, b));

  const toFacets = (counts: Map<string, number>, chosen: string[]): Facet[] => {
    for (const value of chosen) if (!counts.has(value)) counts.set(value, 0);
    return [...counts].map(([value, count]) => ({ value, label: value, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fa"));
  };
  const facet = (key: "type" | "brand"): Facet[] => {
    const counts = new Map<string, number>();
    for (const p of scoped) {
      const value = p[key];
      if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return toFacets(counts, query[key]);
  };
  // an attribute shows up once some product in scope has a value for it
  const attributeFacets: AttributeFacet[] = filters.flatMap((filter) => {
    const counts = new Map<string, number>();
    for (const p of scoped) for (const value of new Set(p.attrs?.[filter.slug] ?? [])) counts.set(value, (counts.get(value) ?? 0) + 1);
    const items = toFacets(counts, query.attrs[filter.slug] ?? []);
    return items.length ? [{ slug: filter.slug, name: filter.name, items }] : [];
  });

  const pages = Math.max(1, Math.ceil(matched.length / query.per));
  const page = Math.min(query.page, pages);
  return {
    total: matched.length,
    pages,
    page,
    items: matched.slice((page - 1) * query.per, page * query.per),
    facets: {
      cat: categories.map((c): Facet => ({ value: c.slug, label: c.name, count: searched.filter((p) => p.category === c.slug).length })),
      type: facet("type"),
      brand: facet("brand"),
      attrs: attributeFacets,
    },
  };
}

export type ShopResult = ReturnType<typeof queryProducts<ProductCard>>;
