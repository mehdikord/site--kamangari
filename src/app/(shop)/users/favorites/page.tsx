import type { Metadata } from "next";
import { FavoritesView } from "@/components/users/favorites-view";

export const metadata: Metadata = { title: "علاقه‌مندی‌ها" };

export default function UserFavoritesPage() {
  return <FavoritesView />;
}
