import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, ADMIN_LOGIN_PATH } from "@/server/auth/cookie";

/**
 * Optimistic gate for the admin panel: without a session cookie there is no point rendering a
 * panel page. The real check (session lookup in the database) runs in the panel layout and in
 * every admin action and route handler.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === ADMIN_LOGIN_PATH || request.cookies.has(ADMIN_COOKIE)) return NextResponse.next();

  const login = new URL(ADMIN_LOGIN_PATH, request.url);
  if (pathname !== "/admins") login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admins", "/admins/:path*"],
};
