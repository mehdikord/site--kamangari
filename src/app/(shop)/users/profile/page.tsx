import type { Metadata } from "next";
import { ProfilePage } from "@/components/users/profile-view";
import { requireUser } from "@/server/auth/user-session";
import { getProfile } from "@/server/queries/account";

export const metadata: Metadata = { title: "اطلاعات حساب" };

export default async function UserProfilePage() {
  const user = await requireUser("/users/profile");
  return <ProfilePage profile={await getProfile(user.id)} />;
}
