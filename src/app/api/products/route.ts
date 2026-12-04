import { getCardsByIds, getProducts } from "@/server/queries/catalog";

/**
 * Published products by id: `/api/products?ids=1,2,3` (at most 60), as cards for the cart and lists.
 * `&specs=1` adds the spec table, for the compare page.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const ids = [...new Set((params.get("ids") ?? "").split(",").filter((v) => /^\d{1,12}$/.test(v)).map(Number))].slice(0, 60);
  if (!ids.length) return Response.json([]);
  if (params.get("specs") === "1") {
    const byId = new Map((await getProducts()).map((p) => [p.id, p]));
    const items = ids.flatMap((id) => {
      const product = byId.get(id);
      if (!product) return [];
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { description, metaTitle, metaDescription, ...rest } = product;
      return [rest];
    });
    return Response.json(items, { headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(await getCardsByIds(ids), { headers: { "Cache-Control": "no-store" } });
}
