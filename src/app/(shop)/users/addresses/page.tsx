import type { Metadata } from "next";
import { AddressesView } from "@/components/users/addresses-view";
import { requireUser } from "@/server/auth/user-session";
import { getAddresses, getLocations } from "@/server/queries/account";

export const metadata: Metadata = { title: "نشانی‌ها" };

export default async function UserAddressesPage({ searchParams }: PageProps<"/users/addresses">) {
  const user = await requireUser("/users/addresses");
  const [addresses, locations, params] = await Promise.all([getAddresses(user.id), getLocations(), searchParams]);
  const self = { firstName: user.firstName ?? "", lastName: user.lastName ?? "", mobile: user.mobile };
  return <AddressesView addresses={addresses} locations={locations} self={self} openNew={params.new === "1"} />;
}
