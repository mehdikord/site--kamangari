// Shared by the session code and proxy.ts, so it must stay free of server-only imports.

/** In production the __Host- prefix pins the cookie to this exact host, over HTTPS, on path "/". */
export const ADMIN_COOKIE = process.env.NODE_ENV === "production" ? "__Host-kmg_admin" : "kmg_admin";

export const ADMIN_LOGIN_PATH = "/admins/login";
export const ADMIN_HOME_PATH = "/admins";

/** Customer session cookie: same rules as the admin one, different name. */
export const USER_COOKIE = process.env.NODE_ENV === "production" ? "__Host-kmg_user" : "kmg_user";

export const USER_LOGIN_PATH = "/login";
export const USER_HOME_PATH = "/users";
