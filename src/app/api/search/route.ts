import { searchProducts } from "@/lib/shop-query";
import { getCategories, getProducts } from "@/server/queries/catalog";

/** Instant search for the header dialog: the six best matches and the total count. */
export async function GET(request: Request) {
  const term = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 80);
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const results = searchProducts(term, products, categories);
  const items = results.slice(0, 6).map((p) => ({ id: p.id, slug: p.slug, name: p.name, type: p.type, image: p.images[0] ?? "", price: p.options[0].price }));
  return Response.json({ total: results.length, items }, { headers: { "Cache-Control": "public, max-age=30" } });
}
