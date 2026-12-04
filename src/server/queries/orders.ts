import "server-only";
import { mediaUrl } from "@/lib/media";
import type { OrderView } from "@/lib/order-view";
import { findBuyerOrder } from "../services/orders";
import { PLACEHOLDER_IMAGE } from "./catalog";

type BuyerOrder = NonNullable<Awaited<ReturnType<typeof findBuyerOrder>>>;

export function toOrderView(order: BuyerOrder): OrderView {
  const n = Number;
  return {
    code: order.code,
    key: order.accessToken,
    createdAt: order.createdAt.getTime(),
    status: order.status,
    customer: {
      firstName: order.firstName,
      lastName: order.lastName,
      mobile: order.mobile,
      province: order.province,
      city: order.city,
      address: order.address,
      postalCode: order.postalCode,
      note: order.customerNote ?? "",
    },
    shippingName: order.shippingName,
    couponCode: order.couponCode,
    reference: order.paymentReference,
    trackingCode: order.trackingCode,
    items: order.items.map((item) => ({
      key: String(item.id),
      productId: item.productId ? n(item.productId) : null,
      option: item.productOptionId ? String(item.productOptionId) : "",
      slug: item.productSlug,
      name: item.productName,
      image: item.imagePath ? mediaUrl(item.imagePath) : PLACEHOLDER_IMAGE,
      optionLabel: item.optionLabel,
      unit: item.unitPrice,
      qty: item.quantity,
      total: n(item.total),
      bulkApplied: item.bulkApplied,
    })),
    totals: {
      count: order.itemsCount,
      list: n(order.listTotal),
      productSaving: n(order.productSaving),
      bulkSaving: n(order.bulkSaving),
      subtotal: n(order.subtotal),
      couponSaving: n(order.couponSaving),
      shipping: n(order.shippingCost),
      saving: n(order.listTotal) - n(order.subtotal) + n(order.couponSaving),
      total: n(order.total),
    },
  };
}

/** Reads `?order=&key=` search params and returns the buyer's order, or null. */
export async function getBuyerOrder(params: Record<string, string | string[] | undefined>) {
  const code = typeof params.order === "string" ? params.order : "";
  const key = typeof params.key === "string" ? params.key : "";
  const order = await findBuyerOrder(code, key);
  return order ? toOrderView(order) : null;
}
