import type { Metadata } from "next";
import { InvoicesView } from "@/components/users/invoices-view";
import { requireUser } from "@/server/auth/user-session";
import { getOrders } from "@/server/queries/account";

export const metadata: Metadata = { title: "فاکتورها" };

export default async function UserInvoicesPage() {
  const user = await requireUser("/users/invoices");
  return <InvoicesView orders={await getOrders(user.id)} />;
}
