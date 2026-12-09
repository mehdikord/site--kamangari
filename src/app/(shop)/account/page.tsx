import { redirect } from "next/navigation";

/** The old account page; the customer panel now lives under /users. */
export default function AccountPage() {
  redirect("/users");
}
