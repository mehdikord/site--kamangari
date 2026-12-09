import type { Metadata } from "next";
import { ReviewsView } from "@/components/users/reviews-view";
import { requireUser } from "@/server/auth/user-session";
import { getAwaitingReviews, getReviews } from "@/server/queries/account";

export const metadata: Metadata = { title: "دیدگاه‌های من" };

export default async function UserReviewsPage() {
  const user = await requireUser("/users/reviews");
  const [reviews, awaiting] = await Promise.all([getReviews(user.id), getAwaitingReviews(user.id)]);
  return <ReviewsView reviews={reviews} awaiting={awaiting} />;
}
