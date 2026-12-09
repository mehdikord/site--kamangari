import { cookies } from "next/headers";
import { USER_COOKIE } from "@/server/auth/cookie";
import { currentUser } from "@/server/auth/user-session";
import { getFavoriteIds } from "@/server/queries/account";

/**
 * The signed-in customer and their saved products, for the browser to sync its local state with.
 * Pages stay static: the session is looked up here instead of in the storefront layout.
 */
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  if (!(await cookies()).has(USER_COOKIE)) return Response.json({ user: null, favorites: [] }, { headers });
  const user = await currentUser();
  if (!user) return Response.json({ user: null, favorites: [] }, { headers });
  return Response.json({ user: { mobile: user.mobile, firstName: user.firstName, lastName: user.lastName }, favorites: await getFavoriteIds(user.id) }, { headers });
}
