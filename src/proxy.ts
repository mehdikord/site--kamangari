import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, ADMIN_LOGIN_PATH, USER_COOKIE, USER_LOGIN_PATH } from "@/server/auth/cookie";

/**
 * Optimistic gates for the admin panel and the customer panel: without a session cookie there is no
 * point rendering a panel page. The real checks (session lookups in the database) run in the panel
 * layouts and in every action and route handler.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/users" || pathname.startsWith("/users/")) {
    if (request.cookies.has(USER_COOKIE)) return NextResponse.next();
    const login = new URL(USER_LOGIN_PATH, request.url);
    login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  if (pathname === ADMIN_LOGIN_PATH || request.cookies.has(ADMIN_COOKIE)) return NextResponse.next();

  const login = new URL(ADMIN_LOGIN_PATH, request.url);
  if (pathname !== "/admins") login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admins", "/admins/:path*", "/users", "/users/:path*"],
};
