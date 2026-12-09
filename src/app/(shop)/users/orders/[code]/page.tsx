import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderDetailView } from "@/components/users/order-detail-view";
import { requireUser } from "@/server/auth/user-session";
import { getOrder } from "@/server/queries/account";

export async function generateMetadata({ params }: PageProps<"/users/orders/[code]">): Promise<Metadata> {
  return { title: `سفارش ${decodeURIComponent((await params).code)}` };
}

export default async function UserOrderPage({ params }: PageProps<"/users/orders/[code]">) {
  const code = decodeURIComponent((await params).code);
  const user = await requireUser(`/users/orders/${code}`);
  const order = await getOrder(user.id, code);
  if (!order) notFound();
  return <OrderDetailView order={order} />;
}
