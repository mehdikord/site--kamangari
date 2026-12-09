import type { Metadata } from "next";
import { OrdersView } from "@/components/users/orders-view";
import { requireUser } from "@/server/auth/user-session";
import { getOrders } from "@/server/queries/account";

export const metadata: Metadata = { title: "سفارش‌ها" };

export default async function UserOrdersPage({ searchParams }: PageProps<"/users/orders">) {
  const user = await requireUser("/users/orders");
  const { tab } = await searchParams;
  return <OrdersView orders={await getOrders(user.id)} initialTab={typeof tab === "string" ? tab : "all"} />;
}
