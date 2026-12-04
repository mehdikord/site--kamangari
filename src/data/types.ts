// Storefront view models. The server maps database rows into these plain, serialisable shapes.

/** Category slugs are managed in the admin panel. */
export type CategorySlug = string;

export interface Category {
  id: number;
  slug: CategorySlug;
  name: string;
  blurb: string;
  image: string;
  /** Icon key, see components/brand/category-icon */
  icon: string;
  /** Soft background and matching icon colour. */
  tint: string;
  ink: string;
  /** True for products made of tobacco: these always show the health warning. */
  tobacco: boolean;
  types: string[];
  metaTitle?: string | null;
  metaDescription?: string | null;
}

export interface ProductOption {
  id: string;
  label: string;
  price: number;
  /** Price before discount. */
  was?: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  category: CategorySlug;
  type: string;
  brand: string;
  images: string[];
  optionLabel?: string;
  /** Always has at least one entry. */
  options: ProductOption[];
  stock: number;
  sold: number;
  /** Publish time in ms; higher means newer. */
  added: number;
  rating: number;
  reviewsCount: number;
  flash: boolean;
  /** Automatic wholesale discount from this quantity of a single option. */
  bulk: { min: number; percent: number } | null;
  /** Values of the filterable attributes, keyed by attribute slug (display text). */
  attrs: Record<string, string[]>;
  summary: string;
  /** Sanitised HTML from the admin editor. */
  description: string;
  features: string[];
  specs: [string, string][];
  metaTitle?: string | null;
  metaDescription?: string | null;
}

/** An attribute shown in the shop filters. */
export interface FilterAttribute {
  slug: string;
  name: string;
}

/** What cards, the cart and lists need; leaves out the long description. */
export type ProductCard = Omit<Product, "description" | "specs" | "features" | "metaTitle" | "metaDescription">;

export interface Review {
  id: string;
  author: string;
  city: string;
  rating: number;
  date: string;
  body: string;
  reply?: string | null;
}
